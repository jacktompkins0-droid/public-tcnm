// terminal.js — the passenger terminal built at every big airport (bigairports.js places it).
// A real-looking two-sided terminal you walk through, in the airport's own frame (metres; +X toward
// the landside curb, -X toward the apron, Z along the building):
//   landside  (SX..BX)  glass front with entrances under a canopy; check-in islands with bag-drop belts
//                       (north); the security checkpoint with four lanes (middle); baggage claim with two
//                       moving carousels (south)
//   airside   (AX..SX)  a marketplace just past security: the team store, the souvenir shop, a food court,
//                       a newsstand and toys; a grand prix show car on a stand; gate lounges with rows of
//                       seats, gate desks and doors out to the jet bridges; a glass wall onto the apron
//   outside             the curb road, a wavy white roof, six jet bridges, baggage carts, a control tower
// Everything static is merged into a few meshes. The game's own airlines and teams only.
import * as THREE from 'three';
import { buildJetBridge } from './gfx/jetbridge.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { traced } from './world.js';
import { CHAR_MAT } from './gfx/human.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildTerminalCrowd } from './terminalcrowd.js';
import { buildLounges } from './lounges.js';
import { buildWayfinding } from './wayfinding.js';
import { buildTerminalExtras } from './terminalextras.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const FLOOR = 0.3;                                    // top of the terminal floor
const WHITE = 0xf1f0ec, STEEL = 0x9aa1aa, DSTEEL = 0x4a4f57, CHROME = 0xc9ced4, BLACK = 0x17181b;
const TERRAZZO = 0xd8d4cc, CARPET = 0x51617a, WOOD = 0xb8875a, SEAT = 0x2c5f8f, SEAT2 = 0x24486b;

// ---------------------------------------------------------------- signs (cached canvas textures)
const texCache = new Map();
export function signTex(text, bg, fg, w = 1024, h = 160, font = 'bold 96px "Segoe UI", Verdana, sans-serif', sub = null) {
  const key = [text, bg, fg, w, h, font, sub].join('|');
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  let size = parseInt(font.match(/(\d+)px/)[1], 10);
  const f = (s) => font.replace(/\d+px/, s + 'px');
  g.font = f(size); while (g.measureText(text).width > w * 0.92 && size > 12) { size -= 4; g.font = f(size); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, sub ? h * 0.4 : h / 2 + size * 0.04);
  if (sub) { g.font = f(Math.round(size * 0.42)); g.globalAlpha = 0.85; g.fillText(sub, w / 2, h * 0.78); g.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
export function sign(group, text, bg, fg, w, h, x, y, z, ry, opts = {}) {
  const { lit = false, font, sub, px } = opts || {};
  if (!group || typeof group !== 'object' || !group.isObject3D) { console.warn('sign(): bad group', text, typeof group); return null; }
  if (!group.userData) group.userData = {};
  const tex = signTex(text, bg, fg, px || 1024, Math.max(64, Math.round((px || 1024) * h / w)), font, sub);
  const mat = lit ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshLambertMaterial({ map: tex });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  (group.userData.detail || group).add(m);
  return m;
}

// a shirt with a print, for the store's display mannequins (same drawing as the shirts you get)
export function shirtPrintTex(kind, text, sub) {
  const key = 'shirt|' + kind + '|' + text + '|' + sub;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  if (kind === 'team') {
    g.fillStyle = '#b8121c'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 190px "Segoe UI", Verdana, sans-serif'; g.fillText(text, 256, 150);
    g.font = 'bold 40px "Segoe UI", Verdana, sans-serif'; g.fillText(sub || 'SCUDERIA', 256, 280);
    g.fillRect(96, 244, 320, 6);
  } else {
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#1f4d7a'; g.beginPath(); g.arc(256, 104, 66, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2c12e'; g.font = '86px "Segoe UI Emoji", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✈', 256, 108);
    g.fillStyle = '#1d2738'; g.font = 'bold 66px "Segoe UI", Verdana, sans-serif'; g.fillText(text, 256, 222);
    g.fillStyle = '#c0392b'; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText(sub || 'TEXAS', 256, 282);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

// a line of boxes between two points (for struts, rails and jet-bridge tunnels)
export function between(parts, a, b, w, h, color) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
  const ry = Math.atan2(dx, dz), rx = -Math.atan2(dy, Math.hypot(dx, dz));
  const g = B(w, h, len);
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ'));
  g.applyMatrix4(m);
  parts.push({ geo: g, color, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2 });
}

// ---------------------------------------------------------------- low-poly people
const capG = (r, len) => new THREE.CapsuleGeometry(r, len, 2, 7);
const sphG = (r) => new THREE.SphereGeometry(r, 9, 6);
const cylG = (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, 9, 1, true);
function headParts(c, y, out) {
  out.push({ geo: cylG(0.05, 0.055, 0.1), color: c.skin, y: y - 0.15 });
  out.push({ geo: sphG(0.11), color: c.skin, y, sx: 0.92, sy: 1.1 });
  out.push({ geo: new THREE.SphereGeometry(0.117, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.55), color: c.hair, y: y + 0.015, z: -0.012, rx: -0.35 });
  if (c.long) out.push({ geo: capG(0.08, 0.2), color: c.hair, y: y - 0.16, z: -0.07, sz: 0.6 });
}
// one standing or seated person, feet (or seat) at y = 0
export function personParts(c, pose) {
  const p = [];
  if (pose === 'sit') {
    const sy = 0.48;
    for (const s of [-1, 1]) {
      p.push({ geo: capG(0.07, 0.34), color: c.pants, x: s * 0.1, y: sy, z: 0.2, rx: Math.PI / 2 });       // thigh
      p.push({ geo: capG(0.06, 0.34), color: c.pants, x: s * 0.1, y: sy - 0.25, z: 0.4 });                  // shin
      p.push({ geo: B(0.1, 0.07, 0.24), color: 0x2b2b30, x: s * 0.1, y: 0.035, z: 0.45 });
      p.push({ geo: capG(0.048, 0.26), color: c.shirt, x: s * 0.22, y: sy + 0.38, z: 0.04, rx: 0.25 });     // upper arm
      p.push({ geo: capG(0.042, 0.24), color: c.skin, x: s * 0.2, y: sy + 0.16, z: 0.18, rx: 1.3 });        // forearm on the lap
    }
    p.push({ geo: cylG(0.16, 0.15, 0.14), color: c.pants, y: sy + 0.04, sz: 0.7 });
    p.push({ geo: cylG(0.19, 0.15, 0.5), color: c.shirt, y: sy + 0.33, sz: 0.62 });
    for (const s of [-1, 1]) p.push({ geo: sphG(0.08), color: c.shirt, x: s * 0.2, y: sy + 0.53, sy: 0.85 });
    headParts(c, sy + 0.76, p);
  } else {
    for (const s of [-1, 1]) {
      p.push({ geo: capG(0.072, 0.7), color: c.pants, x: s * 0.1, y: 0.46 });
      p.push({ geo: B(0.1, 0.07, 0.25), color: 0x2b2b30, x: s * 0.1, y: 0.035, z: 0.04 });
      p.push({ geo: capG(0.048, 0.5), color: c.shirt, x: s * 0.245, y: 1.12 });
      p.push({ geo: sphG(0.048), color: c.skin, x: s * 0.25, y: 0.82, sy: 1.2 });
    }
    p.push({ geo: cylG(0.16, 0.15, 0.14), color: c.pants, y: 0.9, sz: 0.7 });
    p.push({ geo: cylG(0.19, 0.15, 0.5), color: c.shirt, y: 1.19, sz: 0.62 });
    for (const s of [-1, 1]) p.push({ geo: sphG(0.08), color: c.shirt, x: s * 0.2, y: 1.39, sy: 0.85 });
    headParts(c, 1.62, p);
    if (c.bag) { p.push({ geo: B(0.24, 0.5, 0.38), color: 0x2e3f5c, x: 0.42, y: 0.3, z: -0.05 }); p.push({ geo: B(0.02, 0.36, 0.02), color: 0x8a8f96, x: 0.42, y: 0.73, z: -0.05 }); }
  }
  return p;
}
// join geometries that already carry their colours
export function mergeColored(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); col.set(g.attributes.color.array, o); o += g.attributes.position.count * 3; g.dispose(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

// ---------------------------------------------------------------- the terminal
// o = { AX, SX, BX, ZL, gatesZ, city, team: { name, c, style, helmet, number }, airlines: [names], seed }
export function buildTerminal(o) {
  const { AX, SX, BX, ZL, gatesZ, city } = o;
  const group = new THREE.Group();
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;     // signs, people, belts: only drawn when you are near
  const rng = mulberry32(o.seed || 7);
  const parts = traced(), glass = [], lights = [], dark = [], ceil = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y, z, ry, rx, rz });
  const box = (w, h, d, color, x, y, z, ry = 0) => P(B(w, h, d), color, x, y, z, ry);
  const blockers = traced(), walkables = traced(), interiors = traced(), spots = { bagdrop: [], lanes: [], claim: [], gateDoors: [], amenities: [] };
  const block = (x, z, hw, hl, top = FLOOR + 3) => blockers.push({ x, z, hw, hl, top });
  const len = 2 * ZL, mid = (AX + BX) / 2;
  const GL = (gi) => (o.gateLabels ? o.gateLabels[gi] : String(gi + 1));          // a gate's name ("3", or "A3" where there are two concourses)

  // ---- floor: polished terrazzo with darker bands; carpet in the gate lounges ----
  if (o.floorHole) {                                   // an opening in the floor (the stairs down to the Lower Level, lowerlevel.js): [x0, x1, z0, z1]
    const [hx0, hx1, hz0, hz1] = o.floorHole, fx0 = AX - 0.3, fx1 = BX + 0.3, fz0 = -ZL - 0.3, fz1 = ZL + 0.3;
    box(fx1 - fx0, 0.3, hz0 - fz0, TERRAZZO, mid, 0.15, (fz0 + hz0) / 2); box(fx1 - fx0, 0.3, fz1 - hz1, TERRAZZO, mid, 0.15, (hz1 + fz1) / 2);
    box(hx0 - fx0, 0.3, hz1 - hz0, TERRAZZO, (fx0 + hx0) / 2, 0.15, (hz0 + hz1) / 2); box(fx1 - hx1, 0.3, hz1 - hz0, TERRAZZO, (hx1 + fx1) / 2, 0.15, (hz0 + hz1) / 2);
  } else box(BX - AX + 0.6, 0.3, len + 0.6, TERRAZZO, mid, 0.15, 0);
  for (let z = -ZL + 6; z < ZL; z += 12) {
    const fh = o.floorHole;
    if (fh && z > fh[2] - 0.2 && z < fh[3] + 0.2) { box(fh[0] - AX, 0.012, 0.25, 0xb7b2a8, (AX + fh[0]) / 2, FLOOR + 0.003, z); box(BX - fh[1], 0.012, 0.25, 0xb7b2a8, (fh[1] + BX) / 2, FLOOR + 0.003, z); }
    else box(BX - AX, 0.012, 0.25, 0xb7b2a8, mid, FLOOR + 0.003, z);
  }
  box(0.4, 0.012, len, 0xa9a399, SX - 6, FLOOR + 0.003, 0);
  for (const gz of gatesZ) box(18, 0.02, 30, CARPET, AX + 10.5, FLOOR + 0.008, gz);

  // ---- the roof: a long white wave, highest over the middle, reaching out over the curb ----
  const RX0 = AX - 7, RX1 = BX + 12, RH = (x) => 12.5 + 4.2 * Math.sin(Math.PI * (x - RX0) / (RX1 - RX0));
  for (let x = RX0; x < RX1 - 0.01; x += 2.5) {
    const x1 = Math.min(RX1, x + 2.5), y0 = RH(x), y1 = RH(x1), L = Math.hypot(x1 - x, y1 - y0);
    P(B(L + 0.05, 0.55, len + 10), 0xeae8e2, (x + x1) / 2, (y0 + y1) / 2 + 0.28, 0, 0, 0, Math.atan2(y1 - y0, x1 - x));
    ceil.push({ geo: B(L + 0.05, 0.04, len + 9.6), color: 0xffffff, x: (x + x1) / 2, y: (y0 + y1) / 2 - 0.02, z: 0, rz: Math.atan2(y1 - y0, x1 - x) });   // the ceiling, evenly lit
  }
  box(0.6, 0.9, len + 10, 0xc9c6bf, RX0, RH(RX0) - 0.1, 0); box(0.6, 0.9, len + 10, 0xc9c6bf, RX1, RH(RX1) - 0.1, 0);   // fascia
  // long strips of light under the roof, and round downlights over the lounges
  for (const fx of [0.18, 0.38, 0.62, 0.82]) {
    const x = AX + (BX - AX) * fx;
    lights.push({ geo: B(0.5, 0.06, len - 12), color: 0xffffff, x, y: RH(x) - 0.04 });
  }
  // tree columns: a white column that branches into four struts holding up the roof
  for (let z = -ZL + 30; z < ZL; z += 36) {
    if (Math.abs(z) < 26) continue;
    for (const x of [AX + 20, BX - 4.5]) {
      P(CYL(0.42, 0.5, 7, 16), WHITE, x, FLOOR + 3.5, z);
      P(CYL(0.62, 0.62, 0.3, 16), 0xcfccc5, x, FLOOR + 0.15, z);
      for (const [dx, dz] of [[-4, -5], [4, -5], [-4, 5], [4, 5]]) between(parts, [x, FLOOR + 6.9, z], [x + dx, RH(x + dx) - 0.05, z + dz], 0.24, 0.24, WHITE);
      block(x, z, 0.6, 0.6, FLOOR + 7);
    }
  }

  // ---- the glass walls (one transparent mesh) with their mullions ----
  const pane = (x, z0, z1, y0, y1) => glass.push({ geo: B(0.05, y1 - y0, z1 - z0), color: 0xffffff, x, y: (y0 + y1) / 2, z: (z0 + z1) / 2 });
  const facade = (x, openings, side) => {                     // a glass wall along Z at x, gaps at openings [[z0, z1, h]]
    let z = -ZL; const cuts = [...openings].sort((a, b) => a[0] - b[0]);
    for (const [c0, c1, ch] of [...cuts, [ZL, ZL, 0]]) {
      if (c0 > z) { pane(x, z, c0, FLOOR, RH(x) - 0.1); block(x, (z + c0) / 2, 0.35, (c0 - z) / 2, RH(x)); }
      if (ch) { pane(x, c0, c1, FLOOR + ch, RH(x) - 0.1); box(0.22, 0.18, c1 - c0, DSTEEL, x, FLOOR + ch, (c0 + c1) / 2); }
      z = Math.max(z, c1);
    }
    for (let zz = -ZL; zz <= ZL + 0.01; zz += 3) box(0.14, RH(x) - FLOOR, 0.1, DSTEEL, x + side * 0.03, (RH(x) + FLOOR) / 2, zz);   // mullions
    for (const y of [FLOOR + 3.3, FLOOR + 6.6, FLOOR + 9.9]) if (y < RH(x)) {
      let zz = -ZL;
      for (const [c0, c1, ch] of [...cuts, [ZL, ZL, 0]]) { if (c0 > zz) box(0.14, 0.08, c0 - zz, DSTEEL, x + side * 0.03, y, (zz + c0) / 2); if (ch && y > FLOOR + ch) box(0.14, 0.08, c1 - c0, DSTEEL, x + side * 0.03, y, (c0 + c1) / 2); zz = Math.max(zz, c1); }
    }
    box(0.3, 0.5, len, DSTEEL, x, FLOOR + 0.25, 0);
  };
  const doorZ = gatesZ.map((gz) => gz - 8);
  facade(AX, [...doorZ.map((z) => [z - 1.6, z + 1.6, 2.9]), ...(o.extraDoors || [])], -1);                                    // airside: a door to each jet bridge
  const entrances = [-150, -96, 44, 100, 156];
  facade(BX, entrances.map((z) => [z - 2.4, z + 2.4, 3.0]), 1);                                // landside: sliding-door entrances
  for (const z of entrances) for (const s of [-1, 1]) { box(0.25, 3.0, 0.12, CHROME, BX, FLOOR + 1.5, z + s * 2.4); box(0.08, 2.8, 1.15, 0x8fb5c8, BX + 0.25, FLOOR + 1.45, z + s * 1.2); }   // door frames, doors slid open
  // end walls: stone panels below, glass above
  for (const zs of [-1, 1]) {
    box(BX - AX, 4.2, 0.4, 0xbdb7ac, mid, FLOOR + 2.1, zs * ZL);
    glass.push({ geo: B(BX - AX, 9, 0.05), color: 0xffffff, x: mid, y: FLOOR + 8.7, z: zs * ZL });
    block(mid, zs * ZL, (BX - AX) / 2, 0.4, FLOOR + 12);
  }

  // ---- the security wall between landside and airside: frosted to 3.6 m, open lanes and an arrivals exit ----
  const LANES = [-9, -3, 3, 9], EXIT_Z = -80;       // (the exit was at -46, behind the food court's burger counter: nobody could get through it)
  {
    const cuts = [...LANES.map((z) => [z - 0.6, z + 0.6]), [EXIT_Z - 1.8, EXIT_Z + 1.8]].sort((a, b) => a[0] - b[0]);
    let z = -ZL;
    for (const [c0, c1] of [...cuts, [ZL, ZL]]) {
      if (c0 > z) { box(0.3, 3.6, c0 - z, 0xdfe5e9, SX, FLOOR + 1.8, (z + c0) / 2); block(SX, (z + c0) / 2, 0.3, (c0 - z) / 2, FLOOR + 3.6); }
      z = Math.max(z, c1);
    }
    box(0.34, 0.12, len, DSTEEL, SX, FLOOR + 3.66, 0);
    sign(group, 'ARRIVALS EXIT  ·  NO RE-ENTRY', '#20262e', '#ffd23b', 6.4, 0.8, SX + 0.2, FLOOR + 3.0, EXIT_Z, Math.PI / 2, { lit: true });
    sign(group, '→  BAGGAGE CLAIM  ·  EXIT', '#20262e', '#ffffff', 6.4, 0.8, SX - 0.2, FLOOR + 3.0, EXIT_Z, -Math.PI / 2, { lit: true });
    for (const s of [-1, 1]) box(0.5, 3.6, 0.5, CHROME, SX, FLOOR + 1.8, EXIT_Z + s * 2.0);
  }

  // ---- SECURITY CHECKPOINT (landside side of the wall) ----
  {
    // queue: chrome posts with blue belts, back and forth
    for (let k = 0; k < 4; k++) {
      const x = SX + 10.6 + k * 2.2;                       // (1.6 m back from the lanes, so the head of the line can spread out to them: terminalcrowd.js)
      for (let z = -12; z <= 12; z += 2.4) { P(CYL(0.05, 0.05, 1.0, 8), CHROME, x, FLOOR + 0.5, z); P(CYL(0.16, 0.16, 0.05, 12), CHROME, x, FLOOR + 0.03, z); }
      const open = k % 2 ? -12 : 12;
      for (let z = -12; z < 12; z += 2.4) if (Math.abs(z + 1.2 - open) > 1.5) box(0.03, 0.08, 2.4, 0x2a5bd7, x, FLOOR + 0.92, z + 1.2);
    }
    for (const z of LANES) {
      // X-ray belt beside the lane, bins on it, a tunnel with black curtains; the walk-through arch on the wall line
      box(9, 0.85, 0.9, 0xb9bec5, SX + 4.5, FLOOR + 0.43, z + 1.35);
      box(9, 0.04, 0.8, BLACK, SX + 4.5, FLOOR + 0.87, z + 1.35);
      box(2.4, 1.5, 1.2, 0xdfe3e7, SX + 3.2, FLOOR + 1.6, z + 1.35); box(0.04, 0.8, 0.8, BLACK, SX + 4.42, FLOOR + 1.3, z + 1.35); box(0.04, 0.8, 0.8, BLACK, SX + 1.98, FLOOR + 1.3, z + 1.35);
      for (const bx of [SX + 6.2, SX + 7.4, SX + 0.8]) box(0.55, 0.12, 0.42, 0x6b7280, bx, FLOOR + 0.95, z + 1.35);
      for (const s of [-1, 1]) box(0.16, 2.2, 0.3, 0xdcdfe3, SX, FLOOR + 1.1, z + s * 0.52);
      box(0.3, 0.25, 1.36, 0xdcdfe3, SX, FLOOR + 2.32, z);
      lights.push({ geo: B(0.32, 0.06, 0.3), color: 0x3ddc84, x: SX + 0.02, y: FLOOR + 2.48, z });
      spots.lanes.push({ x: SX, z });
      block(SX + 4.5, z + 1.35, 4.5, 0.5, FLOOR + 1.2);
    }
    sign(group, 'SECURITY CHECKPOINT', '#1d2738', '#ffffff', 9, 1.1, SX + 0.25, FLOOR + 4.8, 0, Math.PI / 2, { lit: true, sub: 'Present ticket · Gates' });
    spots.amenities.push({ x: SX + 2, z: 0, kind: 'security', label: '🛂 Press E — present ticket at security' });

  // ---- the two badge lounges: rooms off the airside hall, behind a door that opens for enough badges ----
  // (They were a coloured slab and one wall.) Frosted partitions 2.8 m high on a timber base, open to the big roof
  // like any airline lounge; a door with a card reader and a lit sign on the hall side; inside, a welcome desk,
  // two rows of armchairs facing over low tables, and a coffee counter along the back wall. The door is shut:
  // pressing E at it with enough badges lets you in (main.js moves you through it), and E inside lets you out.
  const lounge = (x0, x1, z0, z1, kind, need, carpet, leather) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0, TIMBER = 0x7a5a3c, FROST = 0xdfe5e9;
    box(W, 0.02, D, carpet, cx, FLOOR + 0.012, cz);
    const wall = (wx, wz, w, d) => {
      box(w, 2.8, d, FROST, wx, FLOOR + 1.4, wz);
      box(w + (w > d ? 0 : 0.05), 0.9, d + (w > d ? 0.05 : 0), TIMBER, wx, FLOOR + 0.45, wz);
      box(w + (w > d ? 0 : 0.03), 0.08, d + (w > d ? 0.03 : 0), DSTEEL, wx, FLOOR + 2.84, wz);
      block(wx, wz, w / 2 + 0.05, d / 2 + 0.05, FLOOR + 2.8);
    };
    wall(cx, z0, W, 0.14); wall(cx, z1, W, 0.14); wall(x1, cz, 0.14, D); wall(x0, cz, 0.14, D);
    // the door, in the wall that faces the gates
    box(0.2, 2.15, 1.0, TIMBER, x0, FLOOR + 1.08, cz);
    box(0.24, 2.25, 0.08, CHROME, x0, FLOOR + 1.12, cz - 0.54); box(0.24, 2.25, 0.08, CHROME, x0, FLOOR + 1.12, cz + 0.54); box(0.24, 0.08, 1.16, CHROME, x0, FLOOR + 2.2, cz);
    for (const sx of [-1, 1]) box(0.05, 0.3, 0.04, CHROME, x0 + sx * 0.12, FLOOR + 1.05, cz + 0.38);              // pull handles
    box(0.05, 0.14, 0.09, 0x10161c, x0 - 0.1, FLOOR + 1.25, cz - 0.78);                                           // card reader
    lights.push({ geo: B(0.02, 0.03, 0.05), color: 0x3ddc84, x: x0 - 0.13, y: FLOOR + 1.29, z: cz - 0.78 });
    sign(group, `${need}-BADGE LOUNGE`, '#1d2738', '#ffd23b', 3.4, 0.55, x0 - 0.1, FLOOR + 2.5, cz, -Math.PI / 2, { lit: true });
    // welcome desk just inside, to one side of the door
    box(0.7, 1.05, 1.8, TIMBER, x0 + 1.1, FLOOR + 0.525, cz - 2.3); box(0.8, 0.05, 1.9, 0x2b2f36, x0 + 1.1, FLOOR + 1.08, cz - 2.3);
    box(0.04, 0.3, 0.45, 0x10161c, x0 + 1.2, FLOOR + 1.27, cz - 2.3);
    block(x0 + 1.1, cz - 2.3, 0.45, 1.0, FLOOR + 1.1);
    // armchairs: two rows facing each other over low tables
    for (let x = x0 + 3.4; x < x1 - 2.2; x += 1.5) {
      for (const dir of [-1, 1]) {
        const z = cz + dir * 1.55;
        box(0.8, 0.42, 0.8, leather, x, FLOOR + 0.21, z);
        box(0.8, 0.55, 0.16, leather, x, FLOOR + 0.69, z + dir * 0.32);
        for (const sx of [-1, 1]) box(0.12, 0.22, 0.8, TIMBER, x + sx * 0.4, FLOOR + 0.53, z);
        block(x, z + dir * 0.05, 0.45, 0.48, FLOOR + 0.95);
      }
      box(0.9, 0.04, 0.55, 0x2b2f36, x, FLOOR + 0.43, cz); box(0.08, 0.41, 0.08, DSTEEL, x, FLOOR + 0.205, cz);
      box(0.08, 0.1, 0.08, 0xffffff, x - 0.2, FLOOR + 0.5, cz + 0.1);                                             // a cup
    }
    // coffee counter along the back wall
    box(0.7, 0.95, D - 2.4, 0xe8e6e1, x1 - 0.5, FLOOR + 0.475, cz); box(0.76, 0.05, D - 2.3, 0x2b2f36, x1 - 0.5, FLOOR + 0.975, cz);
    box(0.4, 0.5, 0.35, 0x2b2f36, x1 - 0.45, FLOOR + 1.25, cz - 1.2); box(0.1, 0.12, 0.1, CHROME, x1 - 0.62, FLOOR + 1.12, cz - 1.2);   // coffee machine
    for (let k = 0; k < 4; k++) box(0.08, 0.1, 0.08, 0xffffff, x1 - 0.5, FLOOR + 1.05, cz - 0.6 + k * 0.14);
    box(0.5, 0.06, 0.9, 0xc9c6bf, x1 - 0.5, FLOOR + 1.03, cz + 1.2);                                              // a tray of pastries
    for (let k = 0; k < 5; k++) box(0.12, 0.06, 0.12, 0xc98a4a, x1 - 0.5, FLOOR + 1.09, cz + 0.85 + k * 0.17);
    block(x1 - 0.5, cz, 0.42, D / 2 - 1.15, FLOOR + 1.0);
    spots.amenities.push({ x: x0 - 1.3, z: cz, kind, label: `🛋️ Press E — ${need}-Badge Lounge: hold your phone to the door`, to: { x: x0 + 1.5, z: cz } });
    spots.amenities.push({ x: x0 + 1.5, z: cz, kind: 'loungeout', label: '🚪 Press E — leave the lounge', to: { x: x0 - 1.3, z: cz } });
  };
  lounge(AX + 24, AX + 33.6, 35, 45, 'lounge10', 10, 0x2a3a5a, 0x7a4a2e);
  lounge(AX + 25, AX + 35, -44, -36, 'lounge20', 20, 0x3a2a1a, 0x23303f);
  // (A third, "special badge" lounge stood here as a dark slab and wall across the way out of the security lanes,
  // asking for the same 20 badges as the one above. Taken out.)
  }

  // ---- CHECK-IN: four islands, each with desks both sides and a bag belt down the middle ----
  const airlines = (o.airlines || [{ name: 'TCNM AIRWAYS', col: 0x1f4d7a }, { name: 'LONE STAR AIR', col: 0x14315e }, { name: 'BLUEBIRD AIR', col: 0x1f78d1 }, { name: 'SUNLINER', col: 0xf2932e }]).map((a) => a.name.toUpperCase());
  const islandCol = (o.airlines || []).length ? o.airlines.map((a) => a.col) : [0x1f4d7a, 0x14315e, 0x1f78d1, 0xf2932e];
  [62, 92, 122, 152].forEach((iz, i) => {
    const x0 = SX + 8, x1 = BX - 7, xm = (x0 + x1) / 2, L = x1 - x0;
    box(L, 0.95, 1.1, 0x5d6470, xm, FLOOR + 0.48, iz);                          // the belt housing
    box(L, 0.05, 0.8, BLACK, xm, FLOOR + 0.98, iz);                             // the belt
    for (let x = x0 + 1.2; x < x1 - 0.6; x += 2.4) for (const s of [-1, 1]) {
      box(1.7, 1.05, 0.75, 0xe8e6e1, x, FLOOR + 0.53, iz + s * 1.1);           // desk
      box(1.72, 0.05, 0.8, 0x2b2f36, x, FLOOR + 1.07, iz + s * 1.1);
      box(0.5, 0.32, 0.04, 0x10161c, x - 0.3, FLOOR + 1.3, iz + s * 1.5);      // screen
      box(0.55, 0.12, 0.55, 0x9aa1aa, x + 0.55, FLOOR + 0.06, iz + s * 1.8);   // bag scale
    }
    box(L, 1.5, 0.25, islandCol[i], xm, FLOOR + 3.4, iz);                      // backboard
    sign(group, airlines[i % airlines.length], '#' + islandCol[i].toString(16).padStart(6, '0'), '#ffffff', L * 0.7, 1.1, xm, FLOOR + 3.4, iz + 0.14, 0, { lit: true });
    sign(group, airlines[i % airlines.length], '#' + islandCol[i].toString(16).padStart(6, '0'), '#ffffff', L * 0.7, 1.1, xm, FLOOR + 3.4, iz - 0.14, Math.PI, { lit: true });
    box(0.15, 2.0, 0.15, DSTEEL, xm, FLOOR + 1.95, iz);
    sign(group, 'TICKETS · BAG DROP', '#f2c12e', '#1d2738', 2.6, 0.5, x1 + 0.4, FLOOR + 1.6, iz, Math.PI / 2);   // (tickets are sold here too)
    box(0.6, 1.4, 1.2, 0x5d6470, x1 + 0.05, FLOOR + 0.7, iz);
    spots.bagdrop.push({ x: x1 + 1.6, z: iz });
    block(xm, iz, L / 2 + 0.4, 1.6, FLOOR + 1.1);
  });
  // self check-in kiosks along the front
  for (let z = 54; z < 170; z += 8) { box(0.5, 1.2, 0.45, 0xe8e6e1, BX - 3, FLOOR + 0.6, z); box(0.06, 0.6, 0.42, 0x1f4d7a, BX - 3.27, FLOOR + 1.35, z); }
  // information desk
  box(4, 1.05, 1.6, WOOD, BX - 9, FLOOR + 0.53, 24); box(4.1, 0.06, 1.7, 0x2b2f36, BX - 9, FLOOR + 1.08, 24);
  sign(group, 'i  INFORMATION', '#1f4d7a', '#ffffff', 3.6, 0.6, BX - 9, FLOOR + 3.4, 24, Math.PI / 2, { lit: true });
  box(0.12, 2.2, 0.12, DSTEEL, BX - 9, FLOOR + 2.3, 24);
  spots.amenities.push({ x: BX - 6.8, z: 24, kind: 'info', label: 'ℹ Press E — information desk' });
  spots.departures = { x: BX - 5, y: FLOOR + 6.8, z: 40, ry: Math.PI / 2 };

  // ---- BAGGAGE CLAIM: two carousels on the landside, south ----
  const carousels = [];
  (o.claimAt || [[SX + 18, -86], [SX + 18, -132]]).forEach(([cx, cz], i) => {       // (a hub can put them elsewhere: Houston has them at the check-in end, fed from its baggage hall)
    const R = 2.6, S = 6.5;                                       // a stadium-shaped belt
    box(3.2, 0.6, 2 * S, 0x6b7280, cx, FLOOR + 0.3, cz);
    for (const s of [-1, 1]) P(CYL(1.6, 1.6, 0.6, 24), 0x6b7280, cx, FLOOR + 0.3, cz + s * S);
    box(0.14, 0.8, 2 * S, CHROME, cx + R + 0.15, FLOOR + 0.4, cz); box(0.14, 0.8, 2 * S, CHROME, cx - R - 0.15, FLOOR + 0.4, cz);
    box(1.2, 3.6, 1.2, 0x6b7280, cx, FLOOR + 2.4, cz + S + 1.2);                 // the chute the bags come out of
    sign(group, 'BAGGAGE CLAIM  ' + (i + 1), '#1d2738', '#ffd23b', 5, 0.8, cx, FLOOR + 4.8, cz, Math.PI / 2, { lit: true });
    box(0.12, 1.4, 0.12, DSTEEL, cx, FLOOR + 5.8, cz);
    carousels.push({ cx, cz, R, S });
    spots.claim.push({ x: cx, z: cz, R, S });
    block(cx, cz, R + 0.3, S + R * 0.6, FLOOR + 0.9);
  });
  // ground transport desks along the front
  for (const [z, t, c] of [[-168, 'TAXI & RIDES', '#2fd0c4'], [-176, 'RENTAL CARS', '#f2c12e']]) {
    box(1.4, 1.05, 4, 0xe8e6e1, BX - 3.5, FLOOR + 0.53, z); sign(group, t, '#1d2738', c, 3.6, 0.6, BX - 4.3, FLOOR + 2.6, z, Math.PI / 2, { lit: true });
  }

  // ---- AIRSIDE marketplace, just past security ----
  // a shop against the security wall. side -1 = airside (opens toward the gates), +1 = landside (opens into the hall)
  const shop = (z0, z1, name, col, fg, kind, label, inside, side = -1) => {
    const zc = (z0 + z1) / 2, w = z1 - z0, x0 = SX + side * 9, xc = (x0 + SX) / 2, face = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    box(9, 0.3, w, 0x8a8f96, xc, FLOOR + 4.15, zc);                             // ceiling over the shop
    ceil.push({ geo: B(8.9, 0.04, w - 0.3), color: 0xffffff, x: xc, y: FLOOR + 3.98, z: zc });
    for (const s of [-1, 1]) { box(9, 4.0, 0.25, 0xe8e6e1, xc, FLOOR + 2, zc + s * w / 2); block(xc, zc + s * w / 2, 4.5, 0.2, FLOOR + 4); }
    box(0.4, 1.1, w + 0.2, col, x0, FLOOR + 3.7, zc);                          // fascia
    sign(group, name, '#' + col.toString(16).padStart(6, '0'), fg, w * 0.86, 0.9, x0 + side * 0.21, FLOOR + 3.7, zc, face, { lit: true });
    for (const s of [-1, 1]) box(0.15, 3.2, 0.15, CHROME, x0, FLOOR + 1.6, zc + s * (w / 2 - 0.1));
    glass.push({ geo: B(0.05, 2.0, w * 0.32), color: 0xffffff, x: x0, y: FLOOR + 1.3, z: z0 + w * 0.2 });   // shop windows either side of the wide door
    glass.push({ geo: B(0.05, 2.0, w * 0.32), color: 0xffffff, x: x0, y: FLOOR + 1.3, z: z1 - w * 0.2 });
    box(9, 0.02, w - 0.3, 0xcfc6b4, xc, FLOOR + 0.012, zc);                    // shop floor
    // ins(dx) = a point dx metres in from the shop front
    if (inside) inside((dx) => x0 - side * dx, zc, w, face);
    spots.amenities.push({ x: x0 - side * 2.4, z: zc, kind, label });
  };
  const team = o.team || { name: 'SCUDERIA', c: [0xb8121c, 0xf2f2f2], style: 0, helmet: 0xf5d000, number: 16 };
  // the two shops you get free shirts from are on the landside, so you pack them in your suitcase before bag drop
  shop(14, 30, 'SCUDERIA  STORE', 0xb8121c, '#ffffff', 'scuderia', '🏁 Press E — Scuderia Store: take a free 16 or 44 shirt', (ins, zc, w, face) => {
    for (const [dz, num] of [[-3.5, '16'], [3.5, '44']]) {                     // two mannequins in the window wearing the shirts
      const z = zc + dz, mx = ins(1.4);
      box(0.5, 0.06, 0.5, 0x2b2f36, mx, FLOOR + 0.03, z); P(CYL(0.04, 0.04, 1.0, 8), CHROME, mx, FLOOR + 0.5, z);
      box(0.24, 0.62, 0.44, 0xb8121c, mx, FLOOR + 1.35, z);
      P(new THREE.SphereGeometry(0.13, 12, 8), 0xe8e6e1, mx, FLOOR + 1.85, z);
      const pr = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), new THREE.MeshLambertMaterial({ map: shirtPrintTex('team', num) }));
      pr.position.set(ins(1.4 - 0.125), FLOOR + 1.42, z); pr.rotation.y = face; detail.add(pr);
    }
    for (let k = 0; k < 4; k++) box(0.9, 1.5, 2.4, 0x3a3d42, ins(8.2), FLOOR + 0.75, zc - 4.5 + k * 3);   // racks on the back wall
    for (let k = 0; k < 12; k++) box(0.06, 0.6, 0.36, k % 2 ? 0xb8121c : 0xf2f2f2, ins(7.7), FLOOR + 1.1, zc - 5.4 + k * 0.95);
    box(1.6, 1.0, 3, 0x1d1e22, ins(5), FLOOR + 0.5, zc); box(1.62, 0.05, 3.02, 0xb8121c, ins(5), FLOOR + 1.02, zc);   // counter
    block(ins(5), zc, 0.8, 1.5, FLOOR + 1.0);
    // a big 16 and 44 on the back wall
    sign(group, '16', '#b8121c', '#ffffff', 2.2, 1.6, ins(8.85), FLOOR + 2.9, zc - 3.5, face, { lit: true, px: 256, font: 'italic 900 150px "Segoe UI", Verdana, sans-serif' });
    sign(group, '44', '#f2f2f2', '#b8121c', 2.2, 1.6, ins(8.85), FLOOR + 2.9, zc + 3.5, face, { lit: true, px: 256, font: 'italic 900 150px "Segoe UI", Verdana, sans-serif' });
  }, 1);
  shop(32, 48, `${city} SOUVENIRS`, 0x1f4d7a, '#f2c12e', 'souvenir', `🎁 Press E — souvenir shop: take a free ${city} shirt`, (ins, zc, w, face) => {
    for (let k = 0; k < 5; k++) { box(0.5, 2.0, 2.6, WOOD, ins(8.4), FLOOR + 1.0, zc - 6 + k * 3); for (const y of [0.6, 1.2, 1.8]) box(0.4, 0.2, 2.4, [0xf4f2ec, 0x2e7d46, 0xc0392b, 0x1f78d1][(k + y * 5 | 0) % 4], ins(8.2), FLOOR + y + 0.12, zc - 6 + k * 3); }
    for (const dz of [-3, 3]) { box(1.2, 0.9, 1.2, WOOD, ins(4), FLOOR + 0.45, zc + dz); block(ins(4), zc + dz, 0.6, 0.6, FLOOR + 0.9); for (let k = 0; k < 6; k++) P(CYL(0.08, 0.07, 0.18, 10), [0xffffff, 0x1f4d7a, 0xc0392b][k % 3], ins(4.35) + (k % 3) * 0.35, FLOOR + 1.0, zc + dz - 0.3 + (k > 2) * 0.6); }
    const mx = ins(1.4);
    box(0.5, 0.06, 0.5, 0x2b2f36, mx, FLOOR + 0.03, zc); P(CYL(0.04, 0.04, 1.0, 8), CHROME, mx, FLOOR + 0.5, zc);
    box(0.24, 0.62, 0.44, 0xf4f2ec, mx, FLOOR + 1.35, zc); P(new THREE.SphereGeometry(0.13, 12, 8), 0xe8e6e1, mx, FLOOR + 1.85, zc);
    const pr = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), new THREE.MeshLambertMaterial({ map: shirtPrintTex('city', city) }));
    pr.position.set(ins(1.4 - 0.125), FLOOR + 1.42, zc); pr.rotation.y = face; detail.add(pr);
  }, 1);
  shop(50, 60, 'BRICK TOYS', 0xf2c12e, '#c8102e', 'lego', '🧱 Press E — Brick Toys', (ins, zc) => {
    // high-quality shelves with 15 items
    const cols = [0xc8102e, 0x2a5bd7, 0xf2c12e, 0x2e9e4f, 0xe67e22, 0x9b59b6, 0x1abc9c, 0xf39c12, 0x3498db, 0x2ecc71, 0xe74c3c, 0xf1c40f, 0x8e44ad, 0x16a085, 0xd35400];
    for (let row = 0; row < 3; row++) box(6.5, 0.06, 0.8, 0x5a5a62, ins(8.2), FLOOR + 0.4 + row * 0.65, zc);
    for (let k = 0; k < 15; k++) {
      const row = Math.floor(k / 5);
      const col = k % 5;
      box(0.62, 0.36, 0.65, cols[k], ins(8.2) + (col - 2) * 1.15, FLOOR + 0.58 + row * 0.65, zc);
      if (k % 4 === 0) P(CYL(0.12, 0.12, 0.06, 12), 0xf2c12e, ins(8.2) + (col - 2) * 1.15, FLOOR + 0.8 + row * 0.65, zc);
    }
    // glass front
    glass.push({ geo: B(0.04, 1.9, 6.2), color: 0xffffff, x: ins(7.4), y: FLOOR + 1.2, z: zc });
  });
  // toy shop (mini trains) and gift shop (mini planes): what you take goes in your backpack
  const shelfToys = (ins, zc, cols) => {
    for (let k = 0; k < 4; k++) { box(0.5, 2.1, 2.3, WOOD, ins(8.4), FLOOR + 1.05, zc - 3.9 + k * 2.6); for (let j = 0; j < 3; j++) for (let n = 0; n < 3; n++) box(0.2, 0.16, 0.5, cols[(k + j + n) % cols.length], ins(8.05), FLOOR + 0.62 + j * 0.6, zc - 4.6 + k * 2.6 + n * 0.7); }
    box(1.4, 0.85, 2.6, 0xe8e6e1, ins(4), FLOOR + 0.43, zc); block(ins(4), zc, 0.7, 1.3, FLOOR + 0.9);
  };
  shop(62, 74, 'TOY SHOP', 0x2a5bd7, '#ffffff', 'toys', '🚂 Press E — Toy Shop: take a free mini train', (ins, zc) => {
    shelfToys(ins, zc, [0xb8121c, 0x1d3f8f, 0x1d1e22, 0xf2f2f2]);
    // a loop of toy track on the table with a little train
    P(new THREE.TorusGeometry(0.5, 0.025, 6, 28), 0x6e5236, ins(4), FLOOR + 0.88, zc - 0.5, 0, Math.PI / 2);
    P(new THREE.TorusGeometry(0.5, 0.025, 6, 28), 0x6e5236, ins(4), FLOOR + 0.88, zc + 0.6, 0, Math.PI / 2);
    box(0.14, 0.14, 0.34, 0xb8121c, ins(4.5), FLOOR + 0.98, zc - 0.5); box(0.14, 0.12, 0.3, 0x1d3f8f, ins(4.5), FLOOR + 0.97, zc - 0.12);
  });
  shop(76, 88, 'GIFT SHOP', 0x8e44ad, '#ffffff', 'gift', '🎁 Press E — Gift Shop: take a free mini plane', (ins, zc) => {
    shelfToys(ins, zc, [0xf4f4f4, 0xf2c12e, 0x1f4d7a, 0xc0392b]);
    for (const dz of [-0.7, 0.7]) { P(CYL(0.02, 0.02, 0.4, 8), CHROME, ins(4), FLOOR + 1.05, zc + dz); box(0.9, 0.03, 0.16, 0xdfe2e6, ins(4), FLOOR + 1.28, zc + dz); P(CYL(0.07, 0.07, 0.7, 12), 0xf4f4f4, ins(4), FLOOR + 1.3, zc + dz, 0, 0, Math.PI / 2); }
  });
  shop(-24, -14, 'NEWS & BOOKS', 0x2b2f36, '#ffffff', 'news', '📰 Press E — newsstand', (ins, zc) => {
    for (let k = 0; k < 3; k++) box(0.5, 2.0, 2.4, WOOD, ins(8.4), FLOOR + 1.0, zc - 3 + k * 3);
  });
  // the stores with a cart and a checkout (shop.js), along the same wall north of the old shops: o.stores, 16 m each
  // (o.buildStore is shop.js's builder, handed in because shop.js already imports this file)
  const airStores = (o.stores || []).map((def, k) => o.buildStore(def, { x0: SX - 5.7, x1: SX - 0.15, z0: 94 + k * 17, z1: 110 + k * 17 }, { group, P, box, block, lights, ceil, glass }));
  // stores in the landside hall against the glass front, o.landStores = [{ def, bay(BX), front(def, bay, host, BX) }]
  // (LE MANS 24 · CAR STORE, lemansstores.js: z -140..-116, between the south doors and the roof columns)
  const landAvoid = [], landBays = [];
  const landStores = (o.landStores || []).map(({ def, bay, front }) => {
    const b = bay(BX), st = o.buildStore(def, b, { group, P, box, block, lights, ceil, glass });
    landAvoid.push([b.x0 - 0.3, b.x1, b.z0 - 0.3, b.z1 + 0.3]); landBays.push({ ...b, name: def.name });
    if (front) front(def, b, { detail, box, block, avoid: landAvoid, spots, FLOOR }, BX);
    return st;
  });
  const stores = [...airStores, ...landStores];
  // food court: counters along the wall with lit menus, tables and chairs in front
  [['TACOS', 0xe8432f], ['PIZZA', 0x2e7d46], ['BURGERS', 0xd9811a], ['COFFEE', 0x6b4a2c]].forEach(([n, c], k) => {
    const zc = -30 - k * 7;
    box(1.4, 1.1, 6, 0xe8e6e1, SX - 3.5, FLOOR + 0.55, zc); box(1.45, 0.05, 6.05, 0x2b2f36, SX - 3.5, FLOOR + 1.12, zc);
    box(0.3, 2.6, 6.2, c, SX - 0.4, FLOOR + 1.3, zc);
    sign(group, n, '#' + c.toString(16).padStart(6, '0'), '#ffffff', 5, 1.1, SX - 0.6, FLOOR + 3.3, zc, -Math.PI / 2, { lit: true });
    block(SX - 2.5, zc, 2, 3.1, FLOOR + 1.2);
  });
  spots.amenities.push({ x: SX - 5.5, z: -40, kind: 'cafe', label: '🌮 Press E — food court' });
  const tables = [];
  for (let k = 0; k < 12; k++) {
    const tx = AX + 19.5 + (k % 3) * 3.2 + ((k / 3 | 0) % 2) * 1.4, tz = -28 - (k / 3 | 0) * 6.5;
    if (Math.hypot(tx - (AX + 20), tz + 48) < 2.6) continue;                    // keep clear of the roof column
    tables.push([tx, tz]); block(tx, tz, 0.6, 0.6, FLOOR + 0.8);
    P(CYL(0.55, 0.55, 0.05, 20), 0xf4f2ec, tx, FLOOR + 0.75, tz); P(CYL(0.05, 0.05, 0.72, 8), DSTEEL, tx, FLOOR + 0.37, tz);
    for (let a = 0; a < 4; a++) { const ca = a * Math.PI / 2, cx = tx + Math.cos(ca) * 0.85, cz = tz + Math.sin(ca) * 0.85; box(0.42, 0.05, 0.42, [0xd9811a, 0x2a5bd7][a % 2], cx, FLOOR + 0.46, cz); box(0.04, 0.45, 0.04, DSTEEL, cx, FLOOR + 0.23, cz); box(0.42, 0.4, 0.04, [0xd9811a, 0x2a5bd7][a % 2], cx + Math.cos(ca) * 0.2, FLOOR + 0.68, cz + Math.sin(ca) * 0.2, -ca + Math.PI / 2); }
  }
  // vending and an arcade corner, a kids play area
  for (let k = 0; k < 3; k++) { box(0.9, 1.9, 0.8, [0xc0392b, 0x1f78d1, 0x2e7d46][k], SX - 0.6, FLOOR + 0.95, -64 - k * 1.0); box(0.04, 1.2, 0.6, 0x9fd8f0, SX - 1.07, FLOOR + 1.1, -64 - k * 1.0); }
  spots.amenities.push({ x: SX - 2.4, z: -65, kind: 'vending', label: '🥤 Press E — vending machine' });
  // high-quality car vending machine
  box(2.3, 2.9, 1.2, 0x1a3a5c, SX - 0.5, FLOOR + 1.45, -58);
  box(2.1, 1.6, 0.07, 0x7fd4ff, SX - 1.1, FLOOR + 1.7, -58);
  box(0.8, 0.4, 0.08, 0x2a2a30, SX - 0.5, FLOOR + 0.4, -57.5);
  box(0.2, 0.1, 0.04, 0x3ddc84, SX - 0.2, FLOOR + 0.55, -57.45);
  spots.amenities.push({ x: SX - 2.2, z: -58, kind: 'carvend', label: '🚗 Press E — car vending machine' });
  // high-quality LEGO vending machine
  box(1.9, 2.7, 1.05, 0xc8102e, SX - 0.5, FLOOR + 1.35, -52);
  box(1.7, 0.1, 1.1, 0xf2c12e, SX - 0.5, FLOOR + 2.7, -52);
  box(1.5, 1.4, 0.06, 0xf2c12e, SX - 1.05, FLOOR + 1.6, -52);
  box(1.3, 1.2, 0.04, 0x7fd4ff, SX - 1.08, FLOOR + 1.6, -52);
  spots.amenities.push({ x: SX - 2.2, z: -52, kind: 'legovend', label: '🧱 Press E — LEGO vending machine' });
  for (let k = 0; k < 3; k++) { box(0.9, 1.8, 0.9, 0x2b2f36, SX - 0.6, FLOOR + 0.9, -70 - k * 1.3); lights.push({ geo: B(0.04, 0.5, 0.7), color: [0xff4fd8, 0x3de0ff, 0xffd23b][k], x: SX - 1.07, y: FLOOR + 1.3, z: -70 - k * 1.3 }); }
  spots.amenities.push({ x: SX - 2.6, z: -71.3, kind: 'arcade', label: '🕹 Press E — airport arcade' });
  box(7, 0.08, 7, 0x6fc3df, AX + 12, FLOOR + 0.04, 70); for (let k = 0; k < 6; k++) box(0.8, 0.8, 0.8, [0xff6fb5, 0xf2c12e, 0x3de0ff][k % 3], AX + 10 + (k % 3) * 1.6, FLOOR + 0.48, 68 + (k > 2) * 2.6);
  spots.amenities.push({ x: AX + 12, z: 70, kind: 'play', label: '🧸 Press E — kids play area' });

  // ---- mini F1 RC track, model railroad shop and sleep pods ----
  // (5 Dec 2026, overlap clean-up. These three stood across the gate seats and the shops: the RC shop was a sealed 16 m box
  //  over the gate 2 seating with its track and cars shut inside, the sleep pods sat on the gate seat rows, and the model
  //  railroad shop was a sealed 32 x 22 m box straddling the security wall and swallowing the souvenir shop. Their round
  //  parts were also made with CYL(radius, height, segments), which this file reads as CYL(top, bottom, HEIGHT): the
  //  "boilers" were 12 m cones sticking out of the roof. Now: an open RC pen and the pods on the free airside floor past
  //  the gates at z 164..196, the model railroad shop a real walk-in room on the free landside floor at z 176..198.)
  const RCX = AX + 22, RCZ = 164;                                             // the RC pen: x RCX..RCX+14, z RCZ..RCZ+12
  {
    const x0 = RCX, x1 = RCX + 14, z0 = RCZ, z1 = RCZ + 12, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
    box(14, 0.06, 12, 0x2a2a30, xc, FLOOR + 0.03, zc);                          // the track surface
    box(10, 0.065, 6, 0x3f7d3a, xc, FLOOR + 0.035, zc);                         // the infield
    for (const z of [z0 + 1.5, z1 - 1.5]) box(11, 0.07, 0.25, 0xf2c12e, xc, FLOOR + 0.04, z);
    for (const x of [x0 + 1.5, x1 - 1.5]) box(0.25, 0.07, 9, 0xf2c12e, x, FLOOR + 0.04, zc);
    for (let k = 0; k < 8; k++) box(0.5, 0.071, 0.5, k % 2 ? 0x111111 : 0xf4f4f4, x0 + 3 + (k % 2) * 0.5, FLOOR + 0.04, z0 + 0.75 + (k >> 1) * 0.5 - 0.75);   // start line
    // a waist-high barrier round it (red and white), open nowhere: you race from the stand at the -x side
    const rail = (cx, cz, w, d) => { box(w, 0.9, d, 0xf4f4f4, cx, FLOOR + 0.45, cz); box(w + 0.02, 0.18, d + 0.02, 0xc8102e, cx, FLOOR + 0.8, cz); block(cx, cz, w / 2, d / 2, FLOOR + 0.9); };
    rail(xc, z0, 14, 0.15); rail(xc, z1, 14, 0.15); rail(x0, zc, 0.15, 12); rail(x1, zc, 0.15, 12);
    // the drivers' stand with its sign
    box(1.2, 1.0, 3.0, 0x1a1a22, x0 - 1.0, FLOOR + 0.5, zc); box(1.25, 0.05, 3.05, 0xc8102e, x0 - 1.0, FLOOR + 1.02, zc); block(x0 - 1.0, zc, 0.6, 1.5, FLOOR + 1.0);
    for (const s2 of [-1, 1]) box(0.1, 2.9, 0.1, DSTEEL, x0 - 1.4, FLOOR + 1.45, zc + s2 * 1.9);
    sign(group, 'MINI F1 RC RACING', '#c8102e', '#ffffff', 4.2, 0.8, x0 - 1.42, FLOOR + 2.6, zc, -Math.PI / 2, { lit: true });
    // the cars on the grid (they point along +x)
    const cols = [0xb8121c, 0x1f78d1, 0xf2c12e, 0x2e7d46];
    for (let i = 0; i < 4; i++) {
      const cx = x0 + 4 + i * 1.6, cz = z0 + 1.5;
      box(1.0, 0.12, 0.42, cols[i], cx, FLOOR + 0.16, cz);                          // chassis
      box(0.35, 0.14, 0.28, 0x1a1a1d, cx - 0.05, FLOOR + 0.26, cz);                  // cockpit
      box(0.12, 0.05, 0.55, 0x1a1a1d, cx - 0.45, FLOOR + 0.36, cz);                  // rear wing and its endplates
      for (const s2 of [-1, 1]) box(0.16, 0.18, 0.03, 0x1a1a1d, cx - 0.45, FLOOR + 0.28, cz + s2 * 0.28);
      box(0.12, 0.03, 0.5, 0x1a1a1d, cx + 0.5, FLOOR + 0.12, cz);                    // front wing
      for (const wx of [-0.32, 0.32]) for (const wz of [-0.24, 0.24]) {
        P(CYL(0.11, 0.11, 0.09, 14), 0x1a1a1d, cx + wx, FLOOR + 0.17, cz + wz, 0, Math.PI / 2);
        P(CYL(0.065, 0.065, 0.1, 10), 0x8a8f96, cx + wx, FLOOR + 0.17, cz + wz, 0, Math.PI / 2);
      }
    }
    spots.amenities.push({ x: x0 - 2.2, z: zc, kind: 'minif1', label: '🏎️ Press E — race mini F1 RC cars' });
  }

  // sleep pods, in a row past the RC track (each a capsule on a plinth: lid, mattress, pillow, status light)
  for (let i = 0; i < 4; i++) {
    const px = AX + 30, pz = 181 + i * 4.5;
    box(2.4, 0.3, 1.6, 0x1a2a4a, px, FLOOR + 0.15, pz);
    box(2.2, 0.9, 1.4, 0x2a3a5a, px, FLOOR + 0.75, pz);                          // the tub
    box(1.4, 0.12, 0.9, 0xe8e6e1, px + 0.2, FLOOR + 1.26, pz);                     // mattress, showing through the open lid
    box(0.4, 0.15, 0.6, 0xf0f0f0, px - 0.65, FLOOR + 1.36, pz);                    // pillow
    box(1.9, 0.06, 1.2, 0x9fd8f0, px + 0.1, FLOOR + 1.75, pz - 0.05, 0);            // lid, held open a little
    box(0.25, 0.3, 0.06, 0x3ddc84, px - 1.0, FLOOR + 0.8, pz + 0.72);               // status light and panel on the aisle side
    box(0.4, 0.15, 0.06, 0x2a2a30, px - 0.5, FLOOR + 0.8, pz + 0.72);
    block(px, pz, 1.2, 0.8, FLOOR + 1.8);
    spots.amenities.push({ x: px, z: pz + 1.4, kind: 'sleeppod', label: '🛌 Press E — enter sleep pod' });
  }

  // ---- the model railroad shop: a walk-in room on the landside floor past the check-in islands ----
  // three 1/8-scale steam engines on plinths along the back wall, an N-scale layout table in the middle
  const MR = { x0: SX + 10, x1: SX + 34, z0: 176, z1: 198 };
  let hall = null;
  {
    const { x0, x1, z0, z1 } = MR, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0, H = 4.2, WALLC = 0x3a3d44;
    box(W, 0.02, D, 0x2c2c34, xc, FLOOR + 0.012, zc);                            // floor
    box(W + 0.3, 0.25, D + 0.3, 0x8a8f96, xc, FLOOR + H + 0.12, zc);              // roof slab over it
    ceil.push({ geo: B(W - 0.4, 0.04, D - 0.4), color: 0xffffff, x: xc, y: FLOOR + H - 0.03, z: zc });
    const wall = (cx, cz, w, d) => { box(w, H, d, WALLC, cx, FLOOR + H / 2, cz); block(cx, cz, w / 2, d / 2, FLOOR + H); };
    wall(xc, z1, W, 0.25); wall(x0, zc, 0.25, D); wall(x1, zc, 0.25, D);
    // the shop front (facing the check-in islands, -z): glass either side of a 4 m doorway, a fascia with the sign
    const dx0 = xc - 2, dx1 = xc + 2;
    for (const [a, b2] of [[x0, dx0], [dx1, x1]]) {
      box(b2 - a, 0.5, 0.25, WALLC, (a + b2) / 2, FLOOR + 0.25, z0); block((a + b2) / 2, z0, (b2 - a) / 2, 0.15, FLOOR + 2.8);
      glass.push({ geo: B(b2 - a - 0.2, 2.6, 0.05), color: 0xffffff, x: (a + b2) / 2, y: FLOOR + 1.8, z: z0 });
    }
    for (const x of [x0, dx0, dx1, x1]) box(0.15, 3.2, 0.15, CHROME, x, FLOOR + 1.6, z0);
    box(W, 1.0, 0.3, WALLC, xc, FLOOR + H - 0.5, z0);
    // at the four mainland hubs a working model railway and model airport fill the room (modelhall.js, o.modelHall)
    hall = o.modelHall ? o.modelHall(MR, { detail, block, FLOOR }) : null;
    sign(group, hall ? hall.title : 'MODEL RAILROAD SHOP', '#1e1e26', '#f2c12e', 9, 0.8, xc, FLOOR + H - 0.5, z0 - 0.17, Math.PI, { lit: true, sub: hall ? hall.sub : '1/8 STEAM  ·  N-SCALE LAYOUT' });
    if (hall) for (const sp of hall.spots) spots.amenities.push({ x: sp.x, z: sp.z, r: sp.r, kind: 'storeextra', label: sp.label, use: sp.use });
    lights.push({ geo: B(W - 2, 0.08, 0.08), color: 0xf2c12e, x: xc, y: FLOOR + H - 0.2, z: z1 - 0.3 });
    // 1/8-scale steam engines, front toward -x, each with its tender on a plinth
    const LOCO = [0xc8102e, 0x1a3a6a, 0x2e5a32];
    for (let i = 0; i < 3; i++) {
      const bx = x0 + 4 + i * 7.6, bz = z1 - 2.6, yP = FLOOR + 0.3, col = LOCO[i];
      box(7.2, 0.3, 2.2, 0x4a4a52, bx + 1.4, FLOOR + 0.15, bz); block(bx + 1.4, bz, 3.6, 1.1, FLOOR + 2.5);
      for (const s2 of [-1, 1]) box(7.0, 0.05, 0.06, 0x9aa1aa, bx + 1.4, yP + 0.03, bz + s2 * 0.47);   // rails on the plinth
      box(4.4, 0.3, 0.8, 0x1a1a1d, bx - 0.1, yP + 0.55, bz);                                           // frame
      for (const wx of [-1.1, 0, 1.1]) for (const s2 of [-1, 1]) {
        P(CYL(0.42, 0.42, 0.1, 20), 0x1a1a1d, bx + wx + 0.3, yP + 0.45, bz + s2 * 0.5, 0, Math.PI / 2);
        P(CYL(0.3, 0.3, 0.11, 16), col, bx + wx + 0.3, yP + 0.45, bz + s2 * 0.5, 0, Math.PI / 2);
      }
      for (const s2 of [-1, 1]) box(2.4, 0.06, 0.05, 0x9aa1aa, bx + 0.3, yP + 0.45, bz + s2 * 0.57);  // side rods
      P(CYL(0.24, 0.24, 0.1, 14), 0x1a1a1d, bx - 1.6, yP + 0.25, bz + 0.47, 0, Math.PI / 2); P(CYL(0.24, 0.24, 0.1, 14), 0x1a1a1d, bx - 1.6, yP + 0.25, bz - 0.47, 0, Math.PI / 2);
      P(CYL(0.55, 0.55, 3.2, 20), col, bx - 0.2, yP + 1.35, bz, 0, 0, Math.PI / 2);                    // boiler
      P(CYL(0.58, 0.58, 0.3, 20), 0x1a1a1d, bx - 1.9, yP + 1.35, bz, 0, 0, Math.PI / 2);               // smokebox front
      P(CYL(0.13, 0.13, 0.1, 12), 0xf2e8a0, bx - 2.08, yP + 1.95, bz, 0, 0, Math.PI / 2);             // headlight
      P(CYL(0.16, 0.2, 0.6, 14), 0x1a1a1d, bx - 1.4, yP + 2.15, bz);                                   // stack
      P(CYL(0.2, 0.24, 0.32, 14), 0xc9a227, bx + 0.2, yP + 2.02, bz);                                  // dome
      box(1.4, 1.7, 1.3, 0x2a2a30, bx + 2.0, yP + 1.6, bz); box(1.55, 0.08, 1.45, col, bx + 2.0, yP + 2.48, bz);   // cab and roof
      box(2.2, 1.3, 1.2, 0x2a2a30, bx + 3.9, yP + 1.05, bz);                                           // tender
      for (const wx of [3.3, 4.5]) for (const s2 of [-1, 1]) P(CYL(0.25, 0.25, 0.1, 14), 0x1a1a1d, bx + wx, yP + 0.25, bz + s2 * 0.47, 0, Math.PI / 2);
    }
    // the N-scale layout on its table (where the room has no working layouts)
    const tx = xc, tz = zc - 1.5;
    if (!hall) {
    box(12, 0.85, 7, 0x4a3a28, tx, FLOOR + 0.425, tz); block(tx, tz, 6.1, 3.6, FLOOR + 1.0);          // wood table
    box(11.6, 0.1, 6.6, 0x2e5a32, tx, FLOOR + 0.9, tz);                                                // scenery base
    for (let k = 0; k < 4; k++) {                                                                       // four running lines with ties
      const z = tz - 2.2 + k * 1.1;
      box(10.6, 0.015, 0.06, 0x6a6a6a, tx, FLOOR + 0.97, z);
      for (let t = 0; t < 24; t++) box(0.04, 0.02, 0.25, 0x5a4030, tx - 5.2 + t * 0.45, FLOOR + 0.96, z);
    }
    P(CYL(0.9, 1.6, 0.8, 16), 0x6a7a5a, tx - 3.6, FLOOR + 1.35, tz + 2.3);                              // hills
    P(CYL(0.6, 1.1, 0.6, 14), 0x5a6a4a, tx + 4.2, FLOOR + 1.25, tz + 2.5);
    for (let b2 = 0; b2 < 4; b2++) {                                                                   // little station and buildings
      box(0.8, 0.5, 0.6, 0xe8e6e1, tx - 1.5 + b2 * 1.2, FLOOR + 1.2, tz + 2.5);
      box(0.9, 0.12, 0.7, 0x8a4a32, tx - 1.5 + b2 * 1.2, FLOOR + 1.51, tz + 2.5);
    }
    box(1.6, 0.03, 6.4, 0x4a90c8, tx + 2.4, FLOOR + 0.955, tz);                                       // river (under the line on a bridge)
    }
    spots.amenities.push({ x: xc, z: z0 + 1.8, kind: 'modellayout', label: hall ? '🚂 Press E — say hello to the model shop keeper' : '🚂 Press E — model railroad shop (1/8 steam & N-scale layout)' });
  }

  // ---- the grand prix show car on a turning stand in the middle of the concourse ----
  const show = { x: AX + 16, z: 0 };
  {
    P(CYL(3.6, 3.8, 0.45, 40), 0x24272b, show.x, FLOOR + 0.22, show.z);
    P(CYL(3.62, 3.62, 0.06, 40), team.c[0], show.x, FLOOR + 0.46, show.z);
    for (let a = 0; a < 8; a++) { const ang = a * Math.PI / 4; P(CYL(0.05, 0.05, 1.0, 8), CHROME, show.x + Math.cos(ang) * 4.6, FLOOR + 0.5, show.z + Math.sin(ang) * 4.6); }
    for (let a = 0; a < 8; a++) between(parts, [show.x + Math.cos(a * Math.PI / 4) * 4.6, FLOOR + 0.92, show.z + Math.sin(a * Math.PI / 4) * 4.6], [show.x + Math.cos((a + 1) * Math.PI / 4) * 4.6, FLOOR + 0.92, show.z + Math.sin((a + 1) * Math.PI / 4) * 4.6], 0.05, 0.05, team.c[0]);
    block(show.x, show.z, 4.0, 4.0, FLOOR + 1.0);
    box(0.12, 5, 0.12, DSTEEL, show.x, FLOOR + 9.5, show.z);
    sign(group, team.name.toUpperCase(), '#' + team.c[0].toString(16).padStart(6, '0'), '#ffffff', 6, 1.0, show.x, FLOOR + 6.6, show.z, Math.PI / 2, { lit: true, sub: 'GRAND PRIX TEAM · SHOW CAR' });
    sign(group, team.name.toUpperCase(), '#' + team.c[0].toString(16).padStart(6, '0'), '#ffffff', 6, 1.0, show.x, FLOOR + 6.6, show.z, -Math.PI / 2, { lit: true, sub: 'GRAND PRIX TEAM · SHOW CAR' });
    spots.amenities.push({ x: show.x + 4.8, z: show.z, kind: 'f1', label: `🏎 Press E — look at the ${team.name} show car` });
  }
  const showCar = buildF1Car({ base: team.c[0], accent: team.c[1], style: team.style, helmet: team.helmet, number: team.number || 16, wheels: 0xe8322b });
  showCar.position.set(show.x, FLOOR + 0.5, show.z); detail.add(showCar);

  // ---- GATE LOUNGES and the doors to the jet bridges ----
  gatesZ.forEach((gz, gi) => {
    const dz = gz - 8;                                                         // the door out to the jet bridge
    for (const [z0, z1] of [[gz - 13, gz - 3.6], [gz + 2.4, gz + 13]]) for (let r = 0; r < 3; r++) {
      const x = AX + 6 + r * 3.0, n = Math.floor((z1 - z0) / 0.62);
      box(0.08, 0.06, z1 - z0, DSTEEL, x + 0.1, FLOOR + 0.25, (z0 + z1) / 2);                       // beam
      for (const zz of [z0 + 0.4, z1 - 0.4]) box(0.5, 0.25, 0.08, DSTEEL, x + 0.1, FLOOR + 0.13, zz);
      for (let k = 0; k < n; k++) {
        const z = z0 + 0.31 + k * 0.62, c = k % 7 === 3 ? SEAT2 : SEAT;
        box(0.55, 0.08, 0.5, c, x, FLOOR + 0.46, z); box(0.08, 0.5, 0.5, c, x + 0.27, FLOOR + 0.74, z, 0);   // seat, back (you sit facing the window)
        box(0.5, 0.05, 0.04, DSTEEL, x, FLOOR + 0.62, z + 0.29);                                        // arm
      }
      block(x + 0.05, (z0 + z1) / 2, 0.35, (z1 - z0) / 2, FLOOR + 1.0);
    }
    // the gate desk with its screen, and the sign over the door
    box(1.2, 1.05, 3.2, 0xe8e6e1, AX + 3.4, FLOOR + 0.53, dz + 4.2); box(1.25, 0.05, 3.25, 0x2b2f36, AX + 3.4, FLOOR + 1.08, dz + 4.2);
    box(0.1, 2.6, 0.1, DSTEEL, AX + 3.4, FLOOR + 2.4, dz + 5.6); box(0.08, 1.2, 2.0, 0x10161c, AX + 3.45, FLOOR + 3.9, dz + 5.6);
    sign(group, 'GATE ' + GL(gi), '#10161c', '#ffd23b', 1.9, 0.9, AX + 3.4, FLOOR + 4.05, dz + 5.6, Math.PI / 2, { lit: true });
    sign(group, 'GATE ' + GL(gi), '#f2c12e', '#1d2738', 3.0, 0.9, AX + 0.25, FLOOR + 3.5, dz, Math.PI / 2, { lit: true });
    block(AX + 3.4, dz + 4.2, 0.6, 1.6, FLOOR + 1.1);
    spots.gateDoors.push({ x: AX + 1.6, z: dz, gate: gi });
    // a big gate number hanging over the lounge
    sign(group, GL(gi), '#f2c12e', '#1d2738', 1.6, 1.6, AX + 16, FLOOR + 7.5, gz, Math.PI / 2, { lit: true, px: 256 });
    sign(group, GL(gi), '#f2c12e', '#1d2738', 1.6, 1.6, AX + 16, FLOOR + 7.5, gz, -Math.PI / 2, { lit: true, px: 256 });
    box(0.06, 3, 0.06, DSTEEL, AX + 16, FLOOR + 9.8, gz);
    // charging posts and planters between the lounges
    box(0.35, 1.1, 0.35, 0x2b2f36, AX + 15.5, FLOOR + 0.55, gz + 16); lights.push({ geo: B(0.36, 0.06, 0.36), color: 0x3de0ff, x: AX + 15.5, y: FLOOR + 1.12, z: gz + 16 });
    box(1.4, 0.7, 1.4, 0x8a8f96, AX + 15.5, FLOOR + 0.35, gz - 17); P(new THREE.IcosahedronGeometry(0.9, 1), 0x3f7d3a, AX + 15.5, FLOOR + 1.5, gz - 17);
  });

  // ---- outside: the curb road and sidewalk under the canopy ----
  box(8.5, 0.3, len + 30, 0xb9b6ae, BX + 4.25, 0.15, 0);
  box(0.3, 0.18, len + 30, 0x8a8780, BX + 8.6, 0.09, 0);
  box(15, 0.1, len + 60, 0x3a3c41, BX + 16, 0.05, 0);
  for (let z = -ZL - 20; z < ZL + 20; z += 6) box(0.15, 0.02, 2.4, 0xe9e9e4, BX + 16, 0.11, z);
  walkables.push({ x: BX + 4.25, z: 0, hw: 4.25, hl: ZL + 15, top: 0.3 });
  for (const z of entrances) {
    const dep = z > 0;
    sign(group, dep ? 'DEPARTURES' : 'ARRIVALS', '#1d2738', dep ? '#ffffff' : '#ffd23b', 7, 1.0, BX + 0.3, FLOOR + 4.2, z, Math.PI / 2, { lit: true, sub: dep ? 'Check-in · Security · Gates' : 'Baggage claim · Taxis' });
    for (let k = -2; k <= 2; k++) P(CYL(0.12, 0.12, 0.9, 10), 0x8a8f96, BX + 8.2, 0.75, z + k * 1.8);   // bollards
  }

  // ---- six jet bridges: a fixed tunnel from the door, a round turning drum, a telescoping tunnel to the plane ----
  const bridges = [];
  gatesZ.forEach((gz) => {
    const dz = gz - 8, rx = AX - 14, cabX = AX - 31.5, cabZ = gz - 4.0, yIn = FLOOR + 0.0, yRot = 1.6, yCab = 3.0;
    sign(group, 'GATE ' + GL(gatesZ.indexOf(gz)), '#f2c12e', '#1d2738', 2.2, 0.7, rx + 7, yRot + 3.5, dz - 1.52, Math.PI, {});
    // a walkable floor up the fixed tunnel (in short steps)
    for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6; walkables.push({ x: AX - (AX - rx - 2) * t, z: dz, hw: (AX - rx - 2) / 12 + 0.05, hl: 1.2, top: yIn + FLOOR + (yRot - yIn) * t }); }
    for (const s of [-1, 1]) block(AX - (AX - rx) / 2, dz + s * 1.5, (AX - rx) / 2, 0.15, yRot + 3.5);
    // the bridge itself: hollow, walkable, its cab rising to each aeroplane's door (gfx/jetbridge.js)
    const jb = buildJetBridge({ AX: AX, dz, rx, cabX, cabZ, yIn: 0.45, yRot }); jb.setCab(yCab + 0.1); group.add(jb.group);
    bridges.push({ gz, cab: { x: cabX, z: cabZ }, jb });
    // a baggage tug and two carts waiting by the gate, a set of chocks
    const bx = AX - 15.3, bz = (o.claimAt && gz + 18 > ZL - 2) ? gz - 22 : gz + 9;     // (clear of the head-of-stand road the working tugs drive, baggage.js; the gate beside the baggage hall has it on its other side, out of the loaders' bay)
    box(1.4, 1.0, 2.4, 0xf2c12e, bx, 0.6, bz); box(1.2, 0.6, 1.0, 0x2b2f36, bx, 1.3, bz - 0.4);
    for (const k of [1, 2]) { box(1.5, 0.15, 2.8, DSTEEL, bx, 0.6, bz + k * 3.4); box(1.5, 1.2, 0.08, 0x8a8f96, bx, 1.2, bz + k * 3.4 - 1.36); for (let n = 0; n < 4; n++) box(0.55, 0.4, 0.75, [0xc0392b, 0x2e6da4, 0x46603a, 0x6b4f2a][(n + k) % 4], bx - 0.35 + (n % 2) * 0.7, 0.88, bz + k * 3.4 - 0.6 + (n > 1) * 1.1); }
  });

  // ---- one mesh for all of it, one for the glass, one for the lights ----
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  const gm = new THREE.Mesh(mergeParts(glass), new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.28, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  gm.renderOrder = 2; gm.userData.noAO = true; group.add(gm);
  const lm = new THREE.Mesh(mergeParts(lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); group.add(lm);
  group.add(new THREE.Mesh(mergeParts(ceil), new THREE.MeshBasicMaterial({ color: 0xc9c7c0 })));
  if (dark.length) group.add(new THREE.Mesh(mergeParts(dark), new THREE.MeshBasicMaterial({ color: 0x2b2f36, side: THREE.BackSide })));

  // ---- the carousels' moving belts: slats and bags going round, as instances ----
  const SLATS = 48, slatGeo = B(0.9, 0.06, 0.62), bagGeo = B(0.55, 0.32, 0.78);
  const slatMesh = new THREE.InstancedMesh(slatGeo, new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.6, metalness: 0.4 }), SLATS * carousels.length);
  const BAGS = o.claimBags ?? 9, bagMesh = new THREE.InstancedMesh(bagGeo, new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05 }), BAGS * carousels.length);
  const bagCols = [0xc0392b, 0x2e6da4, 0x46603a, 0x6b4f2a, 0x8e44ad, 0x138d75, 0x1d1e22, 0xd9811a, 0x5b6470];
  for (let k = 0; k < BAGS * carousels.length; k++) bagMesh.setColorAt(k, new THREE.Color(bagCols[(k * 5) % bagCols.length]));
  detail.add(slatMesh, bagMesh);
  // a point on the stadium path, u in [0, 1)
  const along = (c, u, out) => {
    const straight = 2 * c.S, arc = Math.PI * c.R, L = 2 * straight + 2 * arc; let d = ((u % 1) + 1) % 1 * L;
    if (d < straight) { out.x = c.cx + c.R; out.z = c.cz - c.S + d; out.a = 0; return out; } d -= straight;
    if (d < arc) { const a = d / c.R; out.x = c.cx + Math.cos(a) * c.R; out.z = c.cz + c.S + Math.sin(a) * c.R; out.a = a; return out; } d -= arc;
    if (d < straight) { out.x = c.cx - c.R; out.z = c.cz + c.S - d; out.a = Math.PI; return out; } d -= straight;
    const a = Math.PI + d / c.R; out.x = c.cx + Math.cos(a) * c.R; out.z = c.cz - c.S + Math.sin(a) * c.R; out.a = a; return out;
  };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), pt = {};
  let beltU = 0;
  const placeBelts = () => {
    carousels.forEach((c, ci) => {
      for (let k = 0; k < SLATS; k++) { along(c, beltU + k / SLATS, pt); _e.set(0, -pt.a, 0); _q.setFromEuler(_e); _p.set(pt.x, FLOOR + 0.63, pt.z); _m.compose(_p, _q, _s); slatMesh.setMatrixAt(ci * SLATS + k, _m); }
      for (let k = 0; k < BAGS; k++) { along(c, beltU + (k + (ci * 0.37)) / BAGS, pt); _e.set(0, -pt.a + (k % 2) * 0.3, 0); _q.setFromEuler(_e); _p.set(pt.x, FLOOR + 0.82, pt.z); _m.compose(_p, _q, _s); bagMesh.setMatrixAt(ci * BAGS + k, _m); }
    });
    slatMesh.instanceMatrix.needsUpdate = true; bagMesh.instanceMatrix.needsUpdate = true;
  };
  placeBelts();
  const BELT_SPEED = 0.012;                                                    // round the whole belt about every 80 s
  // your own suitcase, when it is on a belt here
  const myBag = new THREE.Group();
  { const p2 = []; p2.push({ geo: B(0.5, 0.7, 0.28), color: 0x1f4d7a, y: 0.35 }, { geo: B(0.06, 0.06, 0.18), color: BLACK, y: 0.74 }, { geo: B(0.52, 0.06, 0.3), color: 0xf2c12e, y: 0.45 });
    for (const s of [-1, 1]) p2.push({ geo: CYL(0.04, 0.04, 0.04, 8), color: BLACK, x: s * 0.18, y: 0.02, z: -0.1, rz: Math.PI / 2 });
    const mm = new THREE.Mesh(mergeParts(p2), PART_MAT); mm.rotation.z = Math.PI / 2; mm.position.y = 0.15; myBag.add(mm); }
  myBag.visible = false; group.add(myBag);
  let myBagOn = -1, myBagU = 0;

  // ---- people: check-in agents, security officers, travellers in the lounges, a few walking ----
  // low-poly people in the same smooth style as the game's crowds, all merged into one mesh
  // (a full rig is ~15,000 triangles; these are ~900). Real size: about 1.75 m tall. Front is +z.
  const folkGeos = [];
  const LOOK = (i) => ({ shirt: [0x2563c9, 0xc0392b, 0x2e7d46, 0xf2c12e, 0x8e44ad, 0xe0e0e0, 0x1d2738, 0xff6fb5][i % 8], pants: [0x35415c, 0x2b2b30, 0x5b4632, 0x46587a][i % 4], skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][(i * 3) % 4], hair: [0x1a1a1e, 0x6b3a1e, 0xd8b36a, 0x3a2a1c][(i * 5) % 4], long: i % 3 === 1, bag: i % 4 === 2 });
  const UNIFORM = { shirt: 0x1d2738, pants: 0x1d2738, skin: 0xe0b184, hair: 0x1a1a1e };
  const person = (x, z, yaw, look, pose = 'stand') => {
    const g = mergeParts(personParts(look, pose));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, FLOOR, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1)));
    folkGeos.push(g);
  };
  // the staff who are always at their posts: security officers, the agent at each gate. Everybody else (travellers,
  // desk agents, cleaners, crew, the people at the tables) comes and goes with the hour: terminalcrowd.js
  for (const z of LANES) { person(SX - 1.2, z - 0.9, -Math.PI / 2, { ...UNIFORM, shirt: 0x2b4a6e }); person(SX + 2, z + 2.6, Math.PI / 2, { ...UNIFORM, shirt: 0x2b4a6e, skin: 0x8d5a3b }); }
  gatesZ.forEach((gz) => person(AX + 2.4, gz - 3.8, Math.PI / 2, { ...UNIFORM, shirt: 0x1f4d7a }));
  const folkMesh = new THREE.Mesh(mergeColored(folkGeos), CHAR_MAT); folkMesh.castShadow = true; detail.add(folkMesh);
  // ---- the lounge level over the concourse and the train playground (lounges.js) ----
  const lounges = buildLounges({ group, detail, AX, SX, FLOOR, city, team, sign, personParts, mergeColored, blockers, interiors, spots });
  // ---- the Ferrari Lounge (free) and the Sky Playground at the north end of the airside hall (terminalextras.js) ----
  const extras = buildTerminalExtras({ group, detail, AX, SX, ZL, FLOOR, sign, personParts, mergeColored, blockers, interiors, spots });
  // the things on the floor that have no blocker of their own, for the crowd to walk round: [x0, x1, z0, z1, soft]
  const avoid = [
    [SX - 0.35, SX + 18, -12.7, 12.7, true],                                    // the whole checkpoint (its queue and lanes are walked by rule)
    [AX + 23.8, AX + 33.8, 34.8, 45.2], [AX + 24.8, AX + 35.2, -44.2, -35.8],                              // the badge lounges
    [RCX - 1.7, RCX + 14.2, RCZ - 0.2, RCZ + 12.2], [AX + 28.7, AX + 31.3, 180, 196],      // RC track and its stand, sleep pods
    [MR.x0 - 0.2, MR.x1 + 0.2, MR.z0 - 0.2, MR.z1 + 0.2],                        // the model railroad shop (nobody in the crowd goes in)
    [AX + 9.6, AX + 13.6, 67.6, 71],                                              // the play area's blocks
    [SX - 9, SX, 50, 88], [SX - 9, SX, -24, -14], [SX, SX + 9, 14, 48],         // the open-fronted shops
    [SX - 1.7, SX, -73.2, -51.4],                                               // vending machines and the arcade
    [show.x - 4.7, show.x + 4.7, show.z - 4.7, show.z + 4.7],
    [BX - 11.1, BX - 6.9, 23.1, 24.9], [BX - 4.2, BX - 2.8, -170, -166], [BX - 4.2, BX - 2.8, -178, -174],
  ];
  avoid.push(...lounges.avoid, ...extras.avoid);
  if (airStores.length) avoid.push([SX - 5.8, SX, 94, 94 + 17 * airStores.length - 1]);
  avoid.push(...landAvoid);
  for (let z = 54; z < 170; z += 8) avoid.push([BX - 3.3, BX - 2.7, z - 0.25, z + 0.25]);
  for (const gz of gatesZ) avoid.push([AX + 14.8, AX + 16.2, gz - 17.7, gz - 16.3], [AX + 15.3, AX + 15.7, gz + 15.8, gz + 16.2], [AX + 2.1, AX + 2.7, gz - 4.1, gz - 3.5]);
  for (const z of LANES) avoid.push([SX - 1.5, SX - 0.9, z - 1.2, z - 0.6]);
  if (o.floorHole) { const [hx0, hx1, hz0, hz1] = o.floorHole; avoid.push([hx0 - 0.6, hx1 + 3.6, hz0 - 0.8, hz1 + 3.4]); }   // the stair well and lift down to the Lower Level
  if (o.claimAt) for (const iz of [62, 92, 122, 152]) avoid.push([SX + 6.6, SX + 8.4, iz - 0.9, iz + 0.9]);   // the baggage hoods on the ends of the check-in belts (baggage.js, at the hub that has the baggage system)
  const chairs = [];
  for (const [tx, tz] of tables) { avoid.push([tx - 1.3, tx + 1.3, tz - 1.3, tz + 1.3]); for (let a = 0; a < 4; a++) { const ca = a * Math.PI / 2; chairs.push({ x: tx + Math.cos(ca) * 0.85, z: tz + Math.sin(ca) * 0.85, yaw: Math.atan2(-Math.cos(ca), -Math.sin(ca)) }); } }
  // ---- airport maps, direction signs, adverts, people to talk to, the hanging planes and the grand prix car (wayfinding.js) ----
  // (after everything else is in blockers/avoid: it checks each spot against them and moves it until it is clear)
  const way = buildWayfinding({ group, detail, AX, SX, BX, ZL, FLOOR, gatesZ, GL, city, airportName: o.airportName, hubId: o.hubId, floorHole: o.floorHole, team,
    satellite: !!o.extraDoors, blockers, avoid, spots, claims: spots.claim, lounges, stores: airStores.length, landBays });
  avoid.push(...way.avoid);
  const crowd = buildTerminalCrowd({ parent: detail, floor: FLOOR, seed: (o.seed || 7) * 31 + 5, AX, SX, BX, ZL, gatesZ, blockers, avoid, lanes: LANES, exitZ: EXIT_Z, entrances,
    islands: [62, 92, 122, 152], islandX: [SX + 8, BX - 7], islandCol, claim: spots.claim, chairs, gateBase: 0 });

  // ctx: { viewer { x, z } in the airport's frame, clock (the game's time of day, 0..1), planes, hubId } (bigairports.js)
  function update(dt, near = true, ctx = null) {
    detail.visible = near;
    beltU = (beltU + dt * BELT_SPEED) % 1;
    if (near) placeBelts();
    if (myBagOn >= 0) {
      myBagU = (myBagU + dt * BELT_SPEED) % 1;
      along(carousels[myBagOn], myBagU, pt);
      myBag.position.set(pt.x, FLOOR + 0.66, pt.z); myBag.rotation.y = -pt.a;
    }
    crowd.update(dt, near, ctx);
    if (near) { lounges.update(dt); extras.update(dt); }
    if (hall) hall.update(dt, near ? (ctx && ctx.viewer) || null : { x: 1e9, z: 1e9 });
    if (near) way.update(dt, ctx && ctx.viewer);
  }
  return {
    stores,
    group, blockers, walkables, interiors, spots, bridges, show, update, crowd, lounges, extras, way, hall,
    // your suitcase onto (or off) carousel k at this airport; where it is now (local)
    putMyBag(k) { myBagOn = k; myBagU = 0.02; myBag.visible = k >= 0; },
    get myBagLocal() { return myBagOn >= 0 ? { x: myBag.position.x, z: myBag.position.z } : null; },
    tower: { x: AX + 26, z: -ZL - 34 },
  };
}
