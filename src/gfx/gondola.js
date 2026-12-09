// gfx/gondola.js — an aerial gondola (cable car) lift: the cabin, a line tower, and the cable between two points.
// Shared builder: any detachable gondola in the game (the first is COTA's, from the paddock to The Circuit clubhouse at
// Turn 1, cota-circuitclub.js). Real sizes: an 8-seat cabin is about 2.1 m wide, 2.0 m long and 2.25 m tall inside a
// round-cornered shell with glass all round its upper half; it hangs about 2.4 m under the haul rope on a bent hanger
// arm with the grip on top. Line towers are a tapered steel tube with a cross-arm and a sheave train (a row of wheels)
// under each rope at its tip.
//
// buildGondolaCabin({ body, accent, label }) -> { group, seat: { x, y, z }, hang } : origin at the GRIP (on the rope),
//   +z the way it travels, the cabin floor `hang` metres below the rope.
// gondolaTowerParts(h, gauge) -> parts (mergeParts) : a tower whose rope wheels are h above its foot, ropes ±gauge/2 in x.
// ropeGeometry(points, r) -> a thin tube through the points (the haul rope).
import * as THREE from 'three';
import { mergeParts } from '../util.js';

export const GONDOLA = { W: 2.1, L: 2.0, H: 2.25, HANG: 4.3, GAUGE: 5.6 };
const SMOOTH = new THREE.MeshLambertMaterial({ vertexColors: true });
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0xa9c9da, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });

// a rectangle with rounded corners in x (width) and y (height), centred on x = 0, from y0 up h; rb / rt the bottom and
// top corner radii
function roundRect(w, y0, h, rb, rt) {
  const s = new THREE.Shape(), x0 = -w / 2, x1 = w / 2, y1 = y0 + h;
  s.moveTo(x0 + rb, y0); s.lineTo(x1 - rb, y0); s.quadraticCurveTo(x1, y0, x1, y0 + rb);
  s.lineTo(x1, y1 - rt); s.quadraticCurveTo(x1, y1, x1 - rt, y1);
  s.lineTo(x0 + rt, y1); s.quadraticCurveTo(x0, y1, x0, y1 - rt);
  s.lineTo(x0, y0 + rb); s.quadraticCurveTo(x0, y0, x0 + rb, y0);
  return s;
}
// the shape pushed along z (length l, centred), its edges rounded a little
function slab(shape, l, bevel = 0.08) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: l - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -(l - bevel * 2) / 2);
  return g;
}

export function buildGondolaCabin({ body = 0xc8102e, accent = 0xffffff, trim = 0x1b1d22 } = {}) {
  const { W, L, H, HANG } = GONDOLA, group = new THREE.Group(), parts = [], glass = [];
  const y0 = -HANG;                                                   // the floor, under the grip
  // the lower body (rounded at the bottom), the glass band, the roof (rounded on top), an accent stripe
  parts.push({ geo: slab(roundRect(W, 0, 1.0, 0.42, 0.02), L), color: body, y: y0 - 0.12 });
  parts.push({ geo: slab(roundRect(W + 0.02, 0, 0.14, 0.02, 0.02), L + 0.02, 0.03), color: accent, y: y0 + 0.66 });
  parts.push({ geo: slab(roundRect(W, 0, 0.42, 0.02, 0.38), L), color: body, y: y0 + 1.86 });
  glass.push({ geo: slab(roundRect(W - 0.04, 0, 1.0, 0.02, 0.02), L - 0.04, 0.04), color: 0xffffff, y: y0 + 0.88 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ geo: new THREE.CylinderGeometry(0.05, 0.05, 1.0, 10), color: trim, x: sx * (W / 2 - 0.05), y: y0 + 1.38, z: sz * (L / 2 - 0.05) });
  for (const sz of [-1, 1]) parts.push({ geo: new THREE.BoxGeometry(0.05, 1.0, 0.06), color: trim, x: 0, y: y0 + 1.38, z: sz * (L / 2 + 0.005) });   // the door's middle line on each end
  // two benches facing each other, a floor
  parts.push({ geo: new THREE.BoxGeometry(W - 0.25, 0.04, L - 0.25), color: 0x3a3d42, y: y0 + 0.02 });
  for (const sz of [-1, 1]) { parts.push({ geo: new THREE.BoxGeometry(W - 0.3, 0.12, 0.45), color: 0x2b2d31, y: y0 + 0.46, z: sz * (L / 2 - 0.33) }); parts.push({ geo: new THREE.BoxGeometry(W - 0.3, 0.55, 0.08), color: 0x2b2d31, y: y0 + 0.78, z: sz * (L / 2 - 0.12) }); }
  // the hanger: up from the roof, bending over to the grip on the rope (a smooth tube), the grip and its wheels
  const arm = new THREE.CatmullRomCurve3([new THREE.Vector3(0, y0 + 2.25, 0), new THREE.Vector3(0, y0 + 2.9, 0), new THREE.Vector3(0.35, -0.85, 0), new THREE.Vector3(0.62, -0.3, 0), new THREE.Vector3(0.55, -0.05, 0)]);
  parts.push({ geo: new THREE.TubeGeometry(arm, 24, 0.07, 10, false), color: 0x9aa0a8 });
  parts.push({ geo: new THREE.BoxGeometry(0.34, 0.28, 0.8), color: 0x5a5f66, x: 0.36, y: 0.02 });
  for (const sz of [-0.3, 0.3]) parts.push({ geo: new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), color: 0x2b2d31, x: 0.56, y: 0.12, z: sz, rz: Math.PI / 2 });
  parts.push({ geo: new THREE.BoxGeometry(0.5, 0.08, 0.5), color: 0x5a5f66, y: y0 + 2.27 });
  const m = new THREE.Mesh(mergeParts(parts), SMOOTH); m.castShadow = true; group.add(m);
  const gm = new THREE.Mesh(mergeParts(glass), GLASS); gm.renderOrder = 2; group.add(gm);
  // the grip clamps the rope at x 0: move the whole cabin so the rope runs through the grip's jaw
  for (const c of group.children) c.position.x -= 0.55;
  return { group, seat: { x: -0.55, y: y0 + 0.52, z: 0.55 }, hang: HANG };
}

// a line tower: concrete footing, tapered tube, cross-arm, a sheave train under each rope, a ladder and a catwalk
export function gondolaTowerParts(h, gauge = GONDOLA.GAUGE) {
  const parts = [], steel = 0x7d848c, dark = 0x3a3d42;
  parts.push({ geo: new THREE.CylinderGeometry(1.5, 1.8, 1.2, 20), color: 0xb9b6ae, y: 0.3 });
  const top = h - 1.2;
  parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.75, top, 20), color: steel, y: top / 2 });
  parts.push({ geo: new THREE.BoxGeometry(gauge + 2.2, 0.55, 0.7), color: steel, y: top + 0.1 });
  for (const sx of [-1, 1]) {
    const brace = new THREE.CatmullRomCurve3([new THREE.Vector3(0, top - 3.2, 0), new THREE.Vector3(sx * gauge * 0.32, top - 0.9, 0), new THREE.Vector3(sx * gauge * 0.48, top - 0.15, 0)]);
    parts.push({ geo: new THREE.TubeGeometry(brace, 10, 0.12, 8, false), color: steel });
    // the sheave train: a beam with six wheels under the rope
    parts.push({ geo: new THREE.BoxGeometry(0.22, 0.25, 3.6), color: dark, x: sx * gauge / 2, y: top + 0.85 });
    for (let k = 0; k < 6; k++) parts.push({ geo: new THREE.CylinderGeometry(0.26, 0.26, 0.12, 16), color: 0x2b2d31, x: sx * gauge / 2, y: top + 1.1, z: -1.5 + k * 0.6, rz: Math.PI / 2 });
    parts.push({ geo: new THREE.BoxGeometry(0.12, 0.9, 0.12), color: dark, x: sx * gauge / 2, y: top + 0.45 });
  }
  // a catwalk with a rail along the cross-arm, a ladder up the tube
  parts.push({ geo: new THREE.BoxGeometry(gauge + 1.6, 0.06, 1.1), color: 0x9aa0a8, y: top - 0.2, z: 0.8 });
  parts.push({ geo: new THREE.BoxGeometry(gauge + 1.6, 0.05, 0.05), color: 0xf2c300, y: top + 0.85, z: 1.33 });
  for (let x = -(gauge + 1.6) / 2; x <= (gauge + 1.6) / 2 + 0.01; x += (gauge + 1.6) / 4) parts.push({ geo: new THREE.BoxGeometry(0.05, 1.05, 0.05), color: 0xf2c300, x, y: top + 0.32, z: 1.33 });
  for (const sx of [-0.22, 0.22]) parts.push({ geo: new THREE.BoxGeometry(0.05, top - 1.5, 0.05), color: dark, x: sx, y: (top - 1.5) / 2 + 1.2, z: 0.82 });
  for (let y = 1.5; y < top - 0.4; y += 0.6) parts.push({ geo: new THREE.BoxGeometry(0.44, 0.04, 0.04), color: dark, y, z: 0.82 });
  // an aircraft-warning ball on top of the arm's ends
  for (const sx of [-1, 1]) parts.push({ geo: new THREE.SphereGeometry(0.18, 12, 8), color: 0xd4141e, x: sx * (gauge / 2 + 1.0), y: top + 0.5 });
  return parts;
}

// the haul rope through a list of THREE.Vector3 (straight between them: a gondola rope is nearly straight between
// towers), a thin dark tube
export function ropeGeometry(points, r = 0.03) {
  const path = new THREE.CurvePath();
  for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(points[i - 1], points[i]));
  let len = 0; for (let i = 1; i < points.length; i++) len += points[i].distanceTo(points[i - 1]);
  return new THREE.TubeGeometry(path, Math.max(8, Math.round(len / 4)), r, 5, false);
}
