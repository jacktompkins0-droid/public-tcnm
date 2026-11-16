// gfx/shed.js — a steel-framed industrial building: a factory hall, a warehouse, a hangar.
// Real construction at real sizes: a concrete plinth, a frame with a column every bay (6 m), flat cladding
// panels between the columns with girt lines, a strip of windows under the eave, a fascia and gutter with
// downpipes, roller doors with frames, slats and bollards, a glazed entrance under a canopy, raised loading docks,
// and a roof that is saw-toothed (north lights), gabled or flat, with vents and stacks.
//
//   buildShed({ w, d, eave, roof, teeth, wall, trim, doors, windows, sign, seed })
//     -> { group, lights, footprint }
//   The group's origin is the middle of the floor; the front is +z; x runs along the width w.
//   doors: [{ side: 'front' | 'back' | 'left' | 'right', at, w, h, kind: 'roller' | 'glass' | 'dock' }]  (at: metres from the middle of that wall)
//   windows: { sill, h }   a strip of windows on every wall (left out where a door is)
//   sign: { side, at, y, w, h, color, disc }   a plain coloured panel with a disc (the game's own emblem, no lettering)
//   lights: where a wall lamp or lit window is, in the group's own coordinates: { x, y, z, yaw, w, h }
// Everything is merged into two meshes (the structure and the glass).
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from '../util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CONC = 0xa9aaa6, DARK = 0x2b2f34, SHUTTER = 0x8d939a, GLASS = 0x9fd8f0, STEEL = 0x70767c, YELLOW = 0xe2b21c;
const SHED_GLASS = new THREE.MeshPhysicalMaterial({ color: 0x8fb4c8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.62 });

// a triangle standing in the x-y plane, as a thin solid (the end of a saw tooth or a gable)
function triGeo(x0, y0, x1, y1, x2, y2, t = 0.2) {
  const sh = new THREE.Shape(); sh.moveTo(x0, y0); sh.lineTo(x1, y1); sh.lineTo(x2, y2); sh.lineTo(x0, y0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2);
  return g;
}

export function buildShed(o = {}) {
  const { w = 48, d = 24, eave = 9, roof = 'sawtooth', teeth = Math.max(2, Math.round(w / 9)), bay = 6, wall = 0xe6e8ea, trim = 0x4a5057, roofColor = 0xc9ced3,
    doors = [], windows = { sill: 5.2, h: 1.8 }, sign = null, seed = 1, plinth = 0.7, rise = 3.2 } = o;
  const rng = mulberry32(seed);
  const parts = [], glass = [], lights = [];
  const P = (geo, color, x, y, z, r = {}) => parts.push({ geo, color, x, y, z, ...r });
  const hw = w / 2, hd = d / 2;
  // each wall: where it is, which way it faces. u runs along the wall, n is outward.
  const WALLS = {
    front: { len: w, at: (u, n, y) => [u, y, hd + n], yaw: 0 },
    back: { len: w, at: (u, n, y) => [-u, y, -hd - n], yaw: Math.PI },
    right: { len: d, at: (u, n, y) => [hw + n, y, -u], yaw: Math.PI / 2 },
    left: { len: d, at: (u, n, y) => [-hw - n, y, u], yaw: -Math.PI / 2 },
  };
  // a box on a wall: wide along the wall, tall, thick outward
  const onWall = (W, list, color, u, y, n, bw, bh, bt) => { const [x, yy, z] = W.at(u, n, y); list.push({ geo: B(bw, bh, bt), color, x, y: yy, z, ry: W.yaw }); };

  // the hall itself, on its plinth (the plinth goes well into the ground, for sloping sites)
  P(B(w, eave, d), wall, 0, eave / 2, 0);
  P(B(w + 0.24, plinth + 2.4, d + 0.24), CONC, 0, plinth / 2 - 1.2, 0);

  for (const [side, W] of Object.entries(WALLS)) {
    const mine = doors.filter((dr) => dr.side === side), nb = Math.max(1, Math.round(W.len / bay)), step = W.len / nb;
    const blocked = (u0, u1, y0, y1) => mine.some((dr) => u1 > dr.at - dr.w / 2 - 0.5 && u0 < dr.at + dr.w / 2 + 0.5 && y0 < (dr.kind === 'dock' ? 1.2 : 0) + dr.h + 0.5 && y1 > 0);
    // columns, and a downpipe on every other one
    for (let i = 0; i <= nb; i++) {
      const u = -W.len / 2 + i * step;
      if (!blocked(u - 0.2, u + 0.2, 0, 1)) onWall(W, parts, trim, u, eave / 2, 0.06, 0.36, eave, 0.2); else onWall(W, parts, trim, u, (eave + 5.6) / 2, 0.06, 0.36, eave - 5.6, 0.2);
      if (i % 2 === 1 && i < nb) { const [x, y, z] = W.at(u + 0.4, 0.14, (eave - 0.4) / 2 + 0.2); P(new THREE.CylinderGeometry(0.07, 0.07, eave - 0.6, 8), STEEL, x, y, z); }
    }
    // girt lines, fascia and gutter
    for (const y of [plinth + 1.6, plinth + 3.2]) for (let i = 0; i < nb; i++) { const u = -W.len / 2 + (i + 0.5) * step; if (!blocked(u - step / 2, u + step / 2, y - 0.1, y + 0.1)) onWall(W, parts, 0xc4c8cc, u, y, 0.02, step - 0.36, 0.05, 0.06); }
    onWall(W, parts, trim, 0, eave - 0.3, 0.1, W.len + 0.4, 0.6, 0.24);
    onWall(W, parts, STEEL, 0, eave + 0.04, 0.26, W.len + 0.6, 0.12, 0.2);
    // the strip of windows: one pane per bay with a frame and two mullions
    if (windows) for (let i = 0; i < nb; i++) {
      const u = -W.len / 2 + (i + 0.5) * step, y = windows.sill + windows.h / 2;
      if (blocked(u - step / 2, u + step / 2, windows.sill, windows.sill + windows.h)) continue;
      if (sign && sign.side === side && Math.abs(u - sign.at) < sign.w / 2 + step / 2 - 0.4 && sign.y - sign.h / 2 < windows.sill + windows.h) continue;
      onWall(W, glass, GLASS, u, y, 0.03, step - 0.9, windows.h, 0.08);
      onWall(W, parts, DARK, u, y, 0.0, step - 0.7, windows.h + 0.2, 0.1);
      for (const k of [-1, 1]) onWall(W, parts, DARK, u + k * (step - 0.9) / 6, y, 0.05, 0.06, windows.h, 0.08);
      if (rng() < 0.45) lights.push({ ...(([x, yy, z]) => ({ x, y: yy, z }))(W.at(u, 0.12, y)), yaw: W.yaw, w: step - 1.2, h: windows.h - 0.3 });
    }
    // doors
    for (const dr of mine) {
      const u = dr.at, base = dr.kind === 'dock' ? 1.2 : 0;
      if (dr.kind === 'glass') {
        onWall(W, glass, GLASS, u, dr.h / 2 + 0.1, 0.05, dr.w, dr.h, 0.1); onWall(W, parts, DARK, u, dr.h / 2 + 0.1, 0.0, dr.w + 0.3, dr.h + 0.3, 0.12);
        for (const k of [-0.5, 0, 0.5]) onWall(W, parts, DARK, u + k * dr.w, dr.h / 2 + 0.1, 0.08, 0.08, dr.h, 0.1);
        onWall(W, parts, DARK, u, 2.25, 0.08, dr.w, 0.08, 0.1);
        onWall(W, parts, trim, u, dr.h + 0.55, 1.5, dr.w + 2.4, 0.22, 3.0);                                         // canopy
        for (const k of [-1, 1]) { const [x, y, z] = W.at(u + k * (dr.w / 2 + 0.9), 2.7, (dr.h + 0.45) / 2); P(new THREE.CylinderGeometry(0.09, 0.09, dr.h + 0.45, 10), STEEL, x, y, z); }
        onWall(W, parts, CONC, u, 0.06, 1.6, dr.w + 3, 0.12, 3.2);                                                  // the step
        lights.push({ ...(([x, yy, z]) => ({ x, y: yy, z }))(W.at(u, 0.14, dr.h / 2 + 0.2)), yaw: W.yaw, w: dr.w - 0.4, h: dr.h - 0.5 });
      } else {
        onWall(W, parts, DARK, u, base + dr.h / 2 + 0.12, 0.0, dr.w + 0.5, dr.h + 0.25, 0.16);                      // frame
        onWall(W, parts, SHUTTER, u, base + dr.h / 2, 0.06, dr.w, dr.h, 0.1);
        for (let y = base + 0.4; y < base + dr.h - 0.1; y += 0.4) onWall(W, parts, 0x7b8188, u, y, 0.115, dr.w - 0.1, 0.03, 0.02);   // slats
        onWall(W, parts, YELLOW, u, base + 0.12, 0.125, dr.w - 0.1, 0.16, 0.02);
        const [lx, ly, lz] = W.at(u, 0.3, base + dr.h + 0.7); P(B(0.3, 0.14, 0.24), 0xfff2bf, lx, ly, lz, { ry: W.yaw });           // a lamp over the door
        lights.push({ x: lx, y: ly, z: lz, yaw: W.yaw, w: 0.5, h: 0.3 });
        if (dr.kind === 'dock') {
          onWall(W, parts, CONC, u, 0.6, 0.7, dr.w + 1.6, 1.2, 1.4);                                                // the dock
          for (const k of [-1, 1]) onWall(W, parts, 0x1b1d20, u + k * (dr.w / 2 - 0.3), 0.95, 1.44, 0.3, 0.45, 0.1);   // bumpers
          onWall(W, parts, trim, u, base + dr.h + 0.5, 1.3, dr.w + 1.8, 0.16, 2.6);                                 // canopy
        } else {
          for (const k of [-1, 1]) { const [x, y, z] = W.at(u + k * (dr.w / 2 + 0.55), 0.7, 0.55); P(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 10), YELLOW, x, y, z); }   // bollards
          onWall(W, parts, CONC, u, 0.03, 2.2, dr.w + 1.2, 0.06, 4.4);                                              // apron
        }
      }
    }
    // the sign: a plain panel with a disc
    if (sign && sign.side === side) {
      onWall(W, parts, sign.color ?? 0xb3161c, sign.at, sign.y, 0.14, sign.w, sign.h, 0.16);
      onWall(W, parts, DARK, sign.at, sign.y, 0.1, sign.w + 0.3, sign.h + 0.3, 0.14);
      if (sign.disc !== false) { const [x, y, z] = W.at(sign.at, 0.24, sign.y); const c = new THREE.CylinderGeometry(sign.h * 0.36, sign.h * 0.36, 0.06, 28); c.rotateX(Math.PI / 2); P(c, 0xf4f4f1, x, y, z, { ry: W.yaw }); }
    }
  }

  // the roof
  let top = eave;
  if (roof === 'sawtooth') {
    const tw = w / teeth; top = eave + rise;
    for (let i = 0; i < teeth; i++) {
      const x0 = -hw + i * tw, x1 = x0 + tw, slope = Math.hypot(tw, rise), a = Math.atan2(rise, tw);
      P(B(slope + 0.3, 0.14, d + 0.5), roofColor, (x0 + x1) / 2, eave + rise / 2 + 0.05, 0, { rz: a });               // the sloping sheet
      for (let k = 1; k < 4; k++) P(B(slope, 0.05, 0.1), 0xaab0b6, (x0 + x1) / 2, eave + rise / 2 + 0.16, -hd + k * d / 4, { rz: a });   // ribs
      glass.push({ geo: B(0.08, rise - 0.5, d - 0.4), color: GLASS, x: x1 - 0.12, y: eave + rise / 2 + 0.1, z: 0 });     // the north light
      P(B(0.2, 0.3, d + 0.3), trim, x1 - 0.1, eave + rise + 0.02, 0); P(B(0.2, 0.34, d + 0.3), trim, x1 - 0.1, eave + 0.2, 0);
      for (let z = -hd + 3; z < hd - 1; z += 3) P(B(0.12, rise - 0.3, 0.08), DARK, x1 - 0.06, eave + rise / 2 + 0.1, z);   // glazing bars
      for (const s of [-1, 1]) P(triGeo(x0, eave, x1, eave + rise, x1, eave, 0.22), wall, 0, 0, s * (hd - 0.11));       // the ends
      P(B(0.5, 0.12, d + 0.2), STEEL, x0 + 0.3, eave + 0.08, 0);                                                       // valley gutter
      if (i % 2 === 0) { const vx = x0 + tw * 0.45, vy = eave + rise * 0.45; P(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 14), STEEL, vx, vy + 0.5, (rng() - 0.5) * d * 0.5); }   // a vent
    }
  } else if (roof === 'gable') {
    top = eave + rise;
    const slope = Math.hypot(hw, rise), a = Math.atan2(rise, hw);
    for (const s of [-1, 1]) { P(B(slope + 0.5, 0.16, d + 0.8), roofColor, s * hw / 2, eave + rise / 2 + 0.05, 0, { rz: -s * a }); P(triGeo(-hw, eave, 0, eave + rise, hw, eave, 0.22), wall, 0, 0, s * (hd - 0.11)); }
    P(B(0.5, 0.2, d + 0.9), trim, 0, eave + rise + 0.1, 0);
    for (let z = -hd + 4; z < hd - 2; z += 8) P(new THREE.CylinderGeometry(0.4, 0.4, 0.8, 14), STEEL, 0, eave + rise + 0.5, z);
  } else {
    P(B(w + 0.3, 0.3, d + 0.3), 0x5c6166, 0, eave + 0.15, 0); top = eave + 0.3;
    for (let i = 0; i < 3; i++) P(B(2.4, 1.2, 1.8), STEEL, (rng() - 0.5) * w * 0.7, eave + 0.9, (rng() - 0.5) * d * 0.6);
  }

  const group = new THREE.Group();
  const body = new THREE.Mesh(mergeParts(parts), PART_MAT); body.castShadow = true; body.receiveShadow = true; group.add(body);
  if (glass.length) group.add(new THREE.Mesh(mergeParts(glass), SHED_GLASS));
  return { group, lights, top, footprint: { halfW: hw + 0.3, halfD: hd + 0.3 } };
}
