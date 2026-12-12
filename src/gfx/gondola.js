// gfx/gondola.js — an aerial gondola (cable car) lift: the cabin, a line tower, and the cable between two points.
// Shared builder: any detachable gondola in the game (the first is TX Speedway's, from the paddock to The Circuit clubhouse at
// Turn 1, cota-circuitclub.js). Real sizes: an 8-seat cabin is about 2.1 m wide, 2.0 m long and 2.25 m tall inside a
// round-cornered shell with glass all round its upper half; it hangs about 2.4 m under the haul rope on a bent hanger
// arm with the grip on top. Line towers are a tapered steel tube with a cross-arm and a sheave train (a row of wheels)
// under each rope at its tip.
//
// buildGondolaCabin({ body, accent, stripe, seats, number }) -> { group, swing, seat, eye, hang, setDoors(t), setNight(on) } :
//   origin at the GRIP (on the rope), +z the way it travels, the cabin floor `hang` metres below the rope; ride on `swing`.
// gondolaTowerParts(h, gauge, { band, cap }) -> parts (mergeParts) : a tower whose rope wheels are h above its foot, ropes ±gauge/2 in x.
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
// the cabin's lower body in cross-section: a U (open at the top) w wide, h tall, the bottom corners rounded r, walls t thick
function uShape(w, h, r, t) {
  const s = new THREE.Shape(), x0 = -w / 2, x1 = w / 2, ri = Math.max(0.02, r - t);
  s.moveTo(x0, h); s.lineTo(x0, r); s.quadraticCurveTo(x0, 0, x0 + r, 0); s.lineTo(x1 - r, 0); s.quadraticCurveTo(x1, 0, x1, r); s.lineTo(x1, h);
  s.lineTo(x1 - t, h); s.lineTo(x1 - t, t + ri); s.quadraticCurveTo(x1 - t, t, x1 - t - ri, t); s.lineTo(x0 + t + ri, t); s.quadraticCurveTo(x0 + t, t, x0 + t, t + ri); s.lineTo(x0 + t, h);
  s.lineTo(x0, h);
  return s;
}
// a band round the outside of the cabin (a rectangle with a rectangular hole, h tall, t thick), from y 0 up
function ringBand(w, l, h, t) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, -l / 2); sh.lineTo(w / 2, -l / 2); sh.lineTo(w / 2, l / 2); sh.lineTo(-w / 2, l / 2); sh.lineTo(-w / 2, -l / 2);
  const hole = new THREE.Path(); hole.moveTo(-w / 2 + t, -l / 2 + t); hole.lineTo(-w / 2 + t, l / 2 - t); hole.lineTo(w / 2 - t, l / 2 - t); hole.lineTo(w / 2 - t, -l / 2 + t); hole.lineTo(-w / 2 + t, -l / 2 + t); sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g;
}
// the shape pushed along z (length l, centred), its edges rounded a little
function slab(shape, l, bevel = 0.08) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: l - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -(l - bevel * 2) / 2);
  return g;
}

// cabin numbers: a small plate drawn once per number (cached)
const plateCache = new Map();
function plateTex(n, bg, fg) {
  const key = n + bg + fg; if (plateCache.has(key)) return plateCache.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 128, 96); g.fillStyle = fg; g.font = 'bold 66px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n).padStart(2, '0'), 64, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; plateCache.set(key, t); return t;
}
const LAMP = new THREE.MeshBasicMaterial({ color: 0xfff2d6, toneMapped: false });

// The cabin (an 8-seat panoramic gondola, CWA Omega style): a rounded shell, glass all round its upper half split by
// slim pillars, sliding doors on both long sides (they open in the stations: setDoors(0..1)), two benches facing each
// other, a ceiling lamp (setNight), the number on both ends, the hanger and the grip. Painted body colour with an
// accent band under the windows and a stripe colour round the skirt and the roof's edge.
// The cabin hangs from a hinge at the grip: `swing` turns about it (its rotation order is YXZ: y the way it heads, then x
// fore and aft and z side to side), so a rider mounted on `swing` turns and sways with it. Leave `group` unturned.
export function buildGondolaCabin({ body = 0xc8102e, accent = 0xffffff, stripe = 0x1b3fa0, trim = 0x1b1d22, seats = 0x1b3fa0, number = null } = {}) {
  const { W, L, HANG } = GONDOLA, group = new THREE.Group(), swing = new THREE.Group(); swing.rotation.order = 'YXZ'; group.add(swing);
  const parts = [], glass = [], lamp = [];
  const y0 = -HANG;                                                   // the floor, under the grip
  const X = -0.55;                                                    // (the cabin hangs a little to one side of the rope, under the hanger's bend)
  // the shell: the skirt (rounded underneath), the stripe, the white band, the roof and its rim
  parts.push({ geo: slab(uShape(W, 0.92, 0.46, 0.06), L, 0.02), color: body, x: X, y: y0 - 0.12 });              // (open at the top: a tub, so the floor and benches show)
  for (const sz of [-1, 1]) parts.push({ geo: slab(roundRect(W, 0, 0.92, 0.46, 0.02), 0.06, 0.02), color: body, x: X, y: y0 - 0.12, z: sz * (L / 2 - 0.03) });   // its two end walls
  parts.push({ geo: ringBand(W + 0.02, L + 0.02, 0.1, 0.08), color: stripe, x: X, y: y0 + 0.1 });
  parts.push({ geo: ringBand(W + 0.03, L + 0.03, 0.16, 0.09), color: accent, x: X, y: y0 + 0.64 });
  parts.push({ geo: slab(roundRect(W, 0, 0.44, 0.02, 0.4), L), color: body, x: X, y: y0 + 1.86 });
  parts.push({ geo: slab(roundRect(W + 0.03, 0, 0.09, 0.02, 0.02), L + 0.03, 0.03), color: stripe, x: X, y: y0 + 1.86 });
  parts.push({ geo: slab(roundRect(W + 0.035, 0, 0.05, 0.02, 0.02), L + 0.035, 0.02), color: accent, x: X, y: y0 + 1.97 });
  glass.push({ geo: slab(roundRect(W - 0.04, 0, 1.06, 0.02, 0.02), L - 0.04, 0.04), color: 0xffffff, x: X, y: y0 + 0.8 });
  // pillars: the four corners, two on each end, the doors' frames on the long sides
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ geo: new THREE.CylinderGeometry(0.055, 0.055, 1.06, 10), color: trim, x: X + sx * (W / 2 - 0.06), y: y0 + 1.33, z: sz * (L / 2 - 0.06) });
  for (const sz of [-1, 1]) for (const dx of [-0.36, 0.36]) parts.push({ geo: new THREE.BoxGeometry(0.05, 1.06, 0.05), color: trim, x: X + dx, y: y0 + 1.33, z: sz * (L / 2 + 0.005) });
  // the doors (both long sides): two panels each, red below, glass above, that slide apart along z
  const doors = new THREE.Group(); swing.add(doors);
  const dParts = [], dGlass = [], panels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pg = new THREE.Group(); pg.position.set(X + sx * (W / 2 + 0.035), 0, sz * 0.36); doors.add(pg); panels.push({ g: pg, sz });
    const pp = [{ geo: new THREE.BoxGeometry(0.04, 0.78, 0.7), color: body, y: y0 + 0.4 }, { geo: new THREE.BoxGeometry(0.045, 0.1, 0.7), color: accent, y: y0 + 0.7 }, { geo: new THREE.BoxGeometry(0.045, 0.06, 0.7), color: stripe, y: y0 + 0.16 },
      { geo: new THREE.BoxGeometry(0.05, 1.04, 0.04), color: trim, y: y0 + 1.3, z: -sz * 0.33 }, { geo: new THREE.BoxGeometry(0.05, 0.05, 0.7), color: trim, y: y0 + 1.84 }];
    const pm = new THREE.Mesh(mergeParts(pp), SMOOTH); pg.add(pm);
    const gm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.0, 0.66), GLASS); gm.position.y = y0 + 1.31; gm.renderOrder = 2; pg.add(gm);
  }
  // inside: the floor, two benches facing each other (blue cushions), a grab rail, the ceiling lamp
  parts.push({ geo: new THREE.BoxGeometry(W - 0.25, 0.04, L - 0.25), color: 0x3a3d42, x: X, y: y0 + 0.02 });
  for (const sz of [-1, 1]) {
    parts.push({ geo: new THREE.BoxGeometry(W - 0.3, 0.36, 0.42), color: 0x2b2d31, x: X, y: y0 + 0.22, z: sz * (L / 2 - 0.34) });
    parts.push({ geo: slab(roundRect(W - 0.32, 0, 0.1, 0.04, 0.04), 0.44, 0.03), color: seats, x: X, y: y0 + 0.4, z: sz * (L / 2 - 0.34) });
    parts.push({ geo: new THREE.BoxGeometry(W - 0.32, 0.52, 0.08), color: seats, x: X, y: y0 + 0.78, z: sz * (L / 2 - 0.12) });
  }
  parts.push({ geo: new THREE.CylinderGeometry(0.02, 0.02, W - 0.4, 8), color: 0xc8ccd0, x: X, y: y0 + 1.9, rz: Math.PI / 2 });
  lamp.push({ geo: new THREE.BoxGeometry(W - 0.7, 0.03, L - 0.9), color: 0xffffff, x: X, y: y0 + 1.97 });
  // the number on both ends
  const tex = number != null ? plateTex(number, '#' + stripe.toString(16).padStart(6, '0'), '#ffffff') : null;
  if (tex) for (const sz of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.32), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(X, y0 + 0.4, sz * (L / 2 + 0.08)); m.rotation.y = sz > 0 ? 0 : Math.PI; swing.add(m); }
  // the hanger: up from the roof, bending over to the grip on the rope (a smooth tube)
  const arm = new THREE.CatmullRomCurve3([new THREE.Vector3(X, y0 + 2.28, 0), new THREE.Vector3(X, y0 + 2.9, 0), new THREE.Vector3(-0.2, -0.85, 0), new THREE.Vector3(0.07, -0.3, 0), new THREE.Vector3(0, -0.05, 0)]);
  parts.push({ geo: new THREE.TubeGeometry(arm, 24, 0.07, 10, false), color: 0x9aa0a8 });
  parts.push({ geo: new THREE.BoxGeometry(0.5, 0.08, 0.5), color: 0x5a5f66, x: X, y: y0 + 2.3 });
  parts.push({ geo: new THREE.CylinderGeometry(0.09, 0.09, 0.1, 12), color: stripe, x: X, y: y0 + 2.37 });
  const m = new THREE.Mesh(mergeParts(parts), SMOOTH); m.castShadow = true; swing.add(m);
  const gm = new THREE.Mesh(mergeParts(glass), GLASS); gm.renderOrder = 2; swing.add(gm);
  const lm = new THREE.Mesh(mergeParts(lamp), LAMP); lm.visible = false; swing.add(lm);
  // the grip on the rope (fixed: the cabin swings under it), its wheels
  const grip = [{ geo: new THREE.BoxGeometry(0.34, 0.28, 0.8), color: 0x5a5f66, x: -0.19, y: 0.02 }];
  for (const sz of [-0.3, 0.3]) grip.push({ geo: new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), color: 0x2b2d31, x: 0.01, y: 0.12, z: sz, rz: Math.PI / 2 });
  swing.add(new THREE.Mesh(mergeParts(grip), SMOOTH));
  let doorT = 0;
  return {
    group, swing, hang: HANG, seat: { x: X, y: y0 + 0.46, z: -(L / 2 - 0.36) }, eye: { x: X, y: y0 + 1.25, z: -(L / 2 - 0.4) },
    setDoors(t) { if (Math.abs(t - doorT) < 0.005) return; doorT = t; for (const p of panels) p.g.position.z = p.sz * (0.36 + 0.62 * t); },
    setNight(on) { lm.visible = on; },
  };
}

// a line tower: concrete footing, tapered tube, cross-arm, a sheave train under each rope, a ladder and a catwalk
export function gondolaTowerParts(h, gauge = GONDOLA.GAUGE, { band = null, cap = null } = {}) {
  const parts = [], steel = 0x7d848c, dark = 0x3a3d42;
  parts.push({ geo: new THREE.CylinderGeometry(1.5, 1.8, 1.2, 20), color: 0xb9b6ae, y: 0.3 });
  const top = h - 1.2;
  parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.75, top, 20), color: steel, y: top / 2 });
  parts.push({ geo: new THREE.BoxGeometry(gauge + 2.2, 0.55, 0.7), color: cap ?? steel, y: top + 0.1 });
  if (band != null) for (const [y, w] of [[2.2, 0.9], [top - 2.0, 0.5]]) parts.push({ geo: new THREE.CylinderGeometry(0.42 + (0.75 - 0.42) * (1 - y / top) + 0.02, 0.42 + (0.75 - 0.42) * (1 - (y - w) / top) + 0.02, w, 20), color: band, y: y - w / 2 });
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
