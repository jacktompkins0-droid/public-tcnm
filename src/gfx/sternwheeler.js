// gfx/sternwheeler.js — a river sternwheeler of the Yukon and Tanana, like the Nenana that stands in Pioneer Park
// in Fairbanks: a shallow wooden hull with a raked bow, three decks of white cabins with long rows of windows and
// promenades, the pilot house on top, a tall black stack, and the red paddle wheel at the stern.
//
// buildSternwheeler({ name, length }) -> { group, length, beam, height }. Front (the bow) is +z; the bottom of the
// hull is at y = 0 (stand it on cribbing, or on water at its waterline 0.9 m).
import * as THREE from 'three';
import { mergeParts } from '../util.js';

const WHITE = 0xeeeae0, CREAM = 0xd9d1bc, RED = 0x9e2a22, DARK = 0x1d1e21, HULL_BOT = 0x3b3a36, WOOD = 0x7a5a3c, GREEN = 0x2f4a30, GLASS = 0x2b3a44;
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, metalness: 0.02 });
const SMOOTH = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, seg = 20) => new THREE.CylinderGeometry(r0, r1, h, seg);

// the hull in plan: square stern, straight sides, a long raked bow coming to a rounded stem
function hullShape(L, B) {
  const s = new THREE.Shape(), h = B / 2, zb = L / 2 - L * 0.2;
  s.moveTo(-h, -L / 2); s.lineTo(h, -L / 2); s.lineTo(h, zb);
  s.bezierCurveTo(h, zb + L * 0.12, h * 0.35, L / 2, 0, L / 2);
  s.bezierCurveTo(-h * 0.35, L / 2, -h, zb + L * 0.12, -h, zb);
  s.lineTo(-h, -L / 2);
  return s;
}
function slabOf(shape, h, y) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 16 });
  g.rotateX(Math.PI / 2); g.translate(0, y + h, 0);
  return g;
}
// a deck house: a box with a band of windows down both long sides and across the ends
function house(parts, w, h, L, y, z, o = {}) {
  parts.push({ geo: box(w, h, L), color: o.color ?? WHITE, y: y + h / 2, z });
  const win = o.win ?? 1.1, n = Math.floor(L / (win + 0.55));
  for (const sx of [-1, 1]) for (let i = 0; i < n; i++) parts.push({ geo: box(0.04, h * 0.42, win * 0.8), color: GLASS, x: sx * (w / 2 + 0.01), y: y + h * 0.58, z: z - L / 2 + (L / n) * (i + 0.5) });
  for (const ez of [-1, 1]) for (let i = 0; i < Math.floor(w / 1.8); i++) parts.push({ geo: box(0.9, h * 0.42, 0.04), color: GLASS, x: -w / 2 + 1.8 * (i + 0.5) + (w % 1.8) / 2, y: y + h * 0.58, z: z + ez * (L / 2 + 0.01) });
  parts.push({ geo: box(w + 0.06, 0.12, L + 0.06), color: o.trim ?? CREAM, y: y + h - 0.06, z });
}
// a deck: a plank floor the full width with railings and posts round its edge
function deck(parts, w, L, y, z, posts = true) {
  parts.push({ geo: box(w, 0.22, L), color: WHITE, y: y - 0.11, z });
  for (const sx of [-1, 1]) {
    parts.push({ geo: box(0.05, 0.05, L), color: WHITE, x: sx * (w / 2 - 0.05), y: y + 1.0, z });
    parts.push({ geo: box(0.04, 0.04, L), color: WHITE, x: sx * (w / 2 - 0.05), y: y + 0.5, z });
    if (posts) for (let i = 0; i <= Math.round(L / 2.4); i++) parts.push({ geo: box(0.08, 1.0, 0.08), color: WHITE, x: sx * (w / 2 - 0.05), y: y + 0.5, z: z - L / 2 + L * i / Math.round(L / 2.4) });
  }
}

export function buildSternwheeler(o = {}) {
  const L = o.length || 60, B = o.beam || 12, flat = [], smooth = [];
  const HD = 1.7;                                          // the hull's depth: main deck at y = 1.7
  // the hull: black-brown bottom strake, white topsides, a red rubbing strake
  flat.push({ geo: slabOf(hullShape(L, B), 0.8, 0), color: HULL_BOT });
  flat.push({ geo: slabOf(hullShape(L, B), HD - 0.8, 0.8), color: WHITE });
  flat.push({ geo: slabOf(hullShape(L + 0.3, B + 0.3), 0.18, HD - 0.18), color: RED });
  flat.push({ geo: slabOf(hullShape(L - 0.2, B - 0.2), 0.05, HD - 0.02), color: 0xb9a888 });          // the deck planking
  // the main deck: freight deck open at the sides under the boiler deck, the boiler forward, the engines aft
  const y1 = HD, h1 = 2.9, Lh = L * 0.72, zh = -L * 0.08;
  house(flat, B - 3.2, h1, Lh, y1, zh, { color: CREAM, win: 1.6 });
  for (let i = 0; i <= 12; i++) for (const sx of [-1, 1]) flat.push({ geo: box(0.16, h1, 0.16), color: WHITE, x: sx * (B / 2 - 0.25), y: y1 + h1 / 2, z: zh - Lh / 2 + Lh * i / 12 });
  // the boiler deck (cabins for the passengers, a promenade round them) and the texas deck above it
  const y2 = y1 + h1 + 0.2, h2 = 2.6;
  deck(flat, B, Lh + 2, y2, zh);
  house(flat, B - 3.6, h2, Lh - 6, y2, zh);
  const y3 = y2 + h2 + 0.2, h3 = 2.3, L3 = Lh * 0.5, z3 = zh + Lh * 0.12;
  deck(flat, B - 2.4, Lh - 4, y3, zh);
  house(flat, B - 5.5, h3, L3, y3, z3, { win: 0.9 });
  // the pilot house: glass all round, on top of the texas, its name board in front
  const y4 = y3 + h3 + 0.2, z4 = z3 + L3 * 0.3;
  deck(flat, B - 6.2, L3 * 0.55, y4, z4 - 0.6, false);
  flat.push({ geo: box(3.6, 2.2, 3.6), color: WHITE, y: y4 + 1.1, z: z4 });
  for (const [x, z, w, d] of [[0, 1.81, 3.0, 0.04], [0, -1.81, 3.0, 0.04], [1.81, 0, 0.04, 3.0], [-1.81, 0, 0.04, 3.0]]) flat.push({ geo: box(w, 1.0, d), color: GLASS, x, y: y4 + 1.45, z: z4 + z });
  flat.push({ geo: new THREE.ConeGeometry(2.9, 0.9, 4, 1).rotateY(Math.PI / 4), color: GREEN, y: y4 + 2.65, z: z4 });
  flat.push({ geo: cyl(0.25, 0.25, 0.3, 8), color: 0xd9b23c, y: y4 + 3.2, z: z4 });
  // the stack: one tall black stack forward of the texas, with a flared crown; the steam pipe beside it
  const zs = zh + Lh / 2 - 7;
  smooth.push({ geo: cyl(0.75, 0.75, 12, 20), color: DARK, y: y2 + 6, z: zs });
  smooth.push({ geo: cyl(1.05, 0.75, 0.8, 20), color: DARK, y: y2 + 12.4, z: zs });
  smooth.push({ geo: cyl(0.12, 0.12, 9, 10), color: 0xc9a227, x: 1.0, y: y2 + 4.5, z: zs - 0.8 });
  // the flagstaffs at bow and stern
  for (const z of [L / 2 - 2, -L / 2 + 0.6]) smooth.push({ geo: cyl(0.06, 0.06, 6, 8), color: WHITE, y: HD + 3, z });
  // the stern wheel: two great rims, a hub, spokes, and the buckets (paddles) between the rims; the box housing over it
  const R = 3.6, wz = -L / 2 - R + 0.2, wy = R - 0.2, WW = B - 2.2;
  for (const sx of [-1, 1]) {
    const rim = new THREE.TorusGeometry(R, 0.12, 8, 32); rim.rotateY(Math.PI / 2);
    smooth.push({ geo: rim, color: RED, x: sx * WW / 2, y: wy, z: wz });
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI; flat.push({ geo: box(0.1, 2 * R, 0.14), color: RED, x: sx * WW / 2, y: wy, z: wz, rx: a }); }
  }
  smooth.push({ geo: cyl(0.35, 0.35, WW + 0.4, 16), color: DARK, y: wy, z: wz, rz: Math.PI / 2 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; flat.push({ geo: box(WW, 0.08, 0.9), color: RED, y: wy + Math.sin(a) * (R - 0.4), z: wz + Math.cos(a) * (R - 0.4), rx: -a }); }
  // the pitmans: the long arms from the engines to the cranks at the wheel, and the beams the wheel hangs from
  for (const sx of [-1, 1]) {
    flat.push({ geo: box(0.3, 0.3, 2 * R + 2), color: WOOD, x: sx * (WW / 2 + 0.4), y: HD + 0.6, z: -L / 2 - R + 0.6 });
    const len = 9, a = Math.atan2(HD + 1.4 - wy, len);
    flat.push({ geo: box(0.22, 0.22, len), color: DARK, x: sx * (WW / 2 + 0.25), y: (HD + 1.4 + wy) / 2, z: wz + len / 2 + 0.2, rx: a });
  }
  // the name on the boards at each side of the texas
  const g = new THREE.Group();
  const m1 = new THREE.Mesh(mergeParts(flat), MAT), m2 = new THREE.Mesh(mergeParts(smooth), SMOOTH);
  for (const m of [m1, m2]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
  if (o.name) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const x = c.getContext('2d'); x.fillStyle = '#f2eee4'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#1d1e21'; x.font = 'bold 64px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.name, 256, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const nm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 });
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.95), nm); p.position.set(sx * ((B - 5.5) / 2 + 0.03), y3 + h3 + 0.55, z3); p.rotation.y = sx * Math.PI / 2; g.add(p); }
  }
  return { group: g, length: L + 2 * R, beam: B, height: y4 + 3.3, wheelZ: wz };
}
