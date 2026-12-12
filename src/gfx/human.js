// gfx/human.js — a smooth, properly proportioned person (replaces the box avatar).
// Rounded limbs with hips, knees, ankles, shoulders and elbows, hands, shoes, a
// shaped torso, a neck, and a head with a real face (eyes, brows, nose, mouth,
// ears) and hair. Built from merged vertex-coloured parts, so a whole character
// is about a dozen draw calls and every colour stays customisable.
//
// The body is a small skeleton (makeRig) that animateHuman() drives every frame:
// a real walk / jog / sprint cycle whose feet stay planted on the ground, plus
// jumping, landing, turning lean, breathing and idle weight-shift.
//
// Layout (y up, facing +z), feet on y = 0, about 2.75 tall:
//   hips 1.385 · waist 1.445 · shoulders 2.105 · neck 2.205 · crown ≈ 2.76
import * as THREE from 'three';
import { helmetParts } from './helmet.js';
import { mergeParts } from '../util.js';

// cloth / skin: soft and matte — no automatic "dark = metal" rule here
export const CHAR_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
CHAR_MAT.envMapIntensity = 0.7;

// The meshes below are modelled in the original "design" coordinates
// (hips 1.28, shoulders 2.0, head centre 2.42); the rig then gives the body
// longer legs and a smaller head, which is what stops it reading as a toy.
const D_HIP = 1.28, D_WAIST = 1.34, D_NECK = 2.1, D_SHOULDER = 2.0;
export const THIGH = 0.67, SHIN = 0.60, FOOT_DROP = 0.115, HEEL_Z = -0.11, TOE_Z = 0.25;
export const HIP_Y = THIGH + SHIN + FOOT_DROP;               // 1.385
const LIFT = HIP_Y - D_HIP;                                  // everything above the hips moves up by this
export const WAIST_Y = D_WAIST + LIFT, NECK_Y = D_NECK + LIFT;
export const SHOULDER_Y = D_SHOULDER + LIFT, SHOULDER_X = 0.455;
export const HEAD_SCALE = 0.86;
const HEAD_Y = 2.42;                                         // head centre in design coordinates

const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);
const sph = (r) => new THREE.SphereGeometry(r, 20, 14);
const cyl = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return c.getHex();
}

// util.mergeParts, but the corners stay shared between triangles (an indexed geometry). A person is all capsules and
// spheres, where each corner is used by about six triangles: the same corners, normals and colours, so the very same
// picture, in about a quarter of the memory (a person was 2.3 MB of triangles; there are about a hundred in the world).
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
function mergeShared(parts) {
  let nv = 0, ni = 0;
  for (const part of parts) { const g = part.geo; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), norm = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let ov = 0, oi = 0;
  for (const part of parts) {
    const g = part.geo.clone();
    _e.set(part.rx || 0, part.ry || 0, part.rz || 0);
    _q.setFromEuler(_e);
    _p.set(part.x || 0, part.y || 0, part.z || 0);
    _s.set(part.sx || 1, part.sy || 1, part.sz || 1);
    g.applyMatrix4(_m.compose(_p, _q, _s));
    _c.set(part.color);
    const n = g.attributes.position.count, o = ov * 3;
    pos.set(g.attributes.position.array, o); norm.set(g.attributes.normal.array, o);
    const r = _c.r, gr = _c.g, bl = _c.b;
    for (let i = o, e = o + n * 3; i < e; i += 3) { col[i] = r; col[i + 1] = gr; col[i + 2] = bl; }
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[oi + i] = a[i] + ov; oi += a.length; }
    else { for (let i = 0; i < n; i++) idx[oi + i] = ov + i; oi += n; }
    ov += n;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

function mesh(parts) {
  const m = new THREE.Mesh(mergeShared(parts), CHAR_MAT);
  m.castShadow = true;
  m.userData.part = true;
  return m;
}

// ---- pelvis, chest and head (three meshes so the body can twist and the head can turn) ----
function pelvisMesh({ shirt, pants, dress }) {
  const p = [];
  if (dress) {
    p.push({ geo: cyl(0.22, 0.36, 0.34), color: shirt, y: 1.38, sz: 0.74 });            // waist → hips
    p.push({ geo: cyl(0.36, 0.62, 0.72), color: shirt, y: 0.86, sz: 0.82 });            // flared skirt
  } else {
    p.push({ geo: cyl(0.27, 0.27, 0.08), color: 0x2a2018, y: 1.3, sz: 0.67 });          // belt
    p.push({ geo: box(0.09, 0.07, 0.03), color: 0xc9a23f, y: 1.3, z: 0.185 });          // buckle
    p.push({ geo: cyl(0.27, 0.25, 0.18), color: pants, y: 1.19, sz: 0.68 });            // hips
    p.push({ geo: sph(0.25), color: pants, y: 1.11, sy: 0.5, sz: 0.66 });               // seat
  }
  return mesh(p);
}

function chestMesh({ shirt, dress }) {
  const p = [];
  if (dress) {
    p.push({ geo: cyl(0.27, 0.22, 0.5), color: shirt, y: 1.76, sz: 0.66 });             // bodice
    p.push({ geo: cyl(0.225, 0.225, 0.07), color: shade(shirt, 0.7), y: 1.53, sz: 0.68 }); // sash
  } else {
    p.push({ geo: cyl(0.3, 0.25, 0.56), color: shirt, y: 1.74, sz: 0.64 });             // chest
    p.push({ geo: cyl(0.25, 0.262, 0.22), color: shirt, y: 1.39, sz: 0.66 });           // waist
  }
  // shoulders + collar
  p.push({ geo: sph(0.3), color: shirt, y: 1.9, sx: 1.34, sy: 0.5, sz: 0.6 });         // yoke across the shoulders
  for (const s of [-1, 1]) p.push({ geo: sph(0.125), color: shirt, x: s * 0.4, y: 1.975, sy: 0.8, sz: 0.95 });
  p.push({ geo: cyl(0.2, 0.3, 0.1), color: shirt, y: 2.05, sz: 0.66 });
  p.push({ geo: cyl(0.125, 0.14, 0.05), color: shade(shirt, 0.82), y: 2.1, sz: 0.85 }); // collar
  return mesh(p);
}

function headMesh({ skin, hair }) {
  const p = [];
  // neck
  p.push({ geo: cyl(0.095, 0.11, 0.24, 14), color: shade(skin, 0.93), y: 2.13 });
  // head: skull + jaw
  p.push({ geo: sph(0.285), color: skin, y: HEAD_Y + 0.03, sx: 0.9, sy: 1.04, sz: 0.98 });
  p.push({ geo: sph(0.21), color: skin, y: HEAD_Y - 0.12, z: 0.03, sx: 0.98, sy: 0.9, sz: 0.98 });
  // ears
  for (const s of [-1, 1]) p.push({ geo: sph(0.06), color: shade(skin, 0.94), x: s * 0.258, y: HEAD_Y, z: -0.01, sx: 0.5, sy: 1.1 });
  // face
  const fz = 0.262;
  for (const s of [-1, 1]) {
    p.push({ geo: sph(0.045), color: 0xf4f1ea, x: s * 0.1, y: HEAD_Y + 0.045, z: fz - 0.02, sz: 0.5 });      // eye white
    p.push({ geo: sph(0.026), color: 0x3b2a1c, x: s * 0.1, y: HEAD_Y + 0.045, z: fz + 0.002, sz: 0.5 });     // iris
    p.push({ geo: sph(0.012), color: 0x050505, x: s * 0.1, y: HEAD_Y + 0.045, z: fz + 0.013, sz: 0.5 });     // pupil
    p.push({ geo: box(0.085, 0.018, 0.02), color: shade(hair, 0.8), x: s * 0.1, y: HEAD_Y + 0.115, z: fz - 0.01, rz: s * -0.12 }); // brow
  }
  p.push({ geo: new THREE.ConeGeometry(0.035, 0.1, 8), color: shade(skin, 0.95), y: HEAD_Y - 0.03, z: fz + 0.02, rx: -0.35 }); // nose
  p.push({ geo: box(0.1, 0.016, 0.02), color: 0x8a3f38, y: HEAD_Y - 0.125, z: fz - 0.012 });                 // mouth
  return mesh(p);
}

// ---- hair + hats ---------------------------------------------------------------------
// Every hat style from the Character menu, rebuilt with round shapes that fit the
// new head (skull centre y≈2.45, crown ≈2.75). `c` is the chosen hat/hair colour.
const HY = HEAD_Y + 0.03;
const dome = (r, frac = 0.5) => new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, Math.PI * frac);
const disc = (r, h = 0.03) => cyl(r, r, h, 26);
const HATS = {
  cap: (c) => [
    { geo: dome(0.305, 0.5), color: c, y: HY + 0.02, sx: 0.95, sy: 0.92, sz: 1.02 },                 // crown
    { geo: disc(0.21, 0.03), color: c, y: HY + 0.045, z: 0.33, sz: 1.15, rx: 0.14 },                 // curved bill
    { geo: sph(0.03), color: shade(c, 0.8), y: HY + 0.3 },                                           // top button
  ],
  cowboy: (c) => [
    { geo: disc(0.6, 0.035), color: c, y: HY + 0.15, sz: 0.9 },                                      // wide brim
    { geo: new THREE.TorusGeometry(0.56, 0.035, 8, 28), color: c, y: HY + 0.175, rx: Math.PI / 2, sy: 0.9 }, // rolled edge
    { geo: cyl(0.23, 0.285, 0.3), color: c, y: HY + 0.31, sx: 0.92 },                                // crown
    { geo: dome(0.23, 0.5), color: c, y: HY + 0.45, sx: 0.92, sy: 0.35 },
    { geo: cyl(0.292, 0.292, 0.06), color: 0x2a221a, y: HY + 0.2, sx: 0.92 },                        // band
  ],
  // the Duracell x Blue Team hat at TX Speedway's Turn 15 (owner's ask, 9 Dec 2026): a cowboy hat with a brown battery standing on top
  batterycowboy: (c) => [
    ...HATS.cowboy(c),
    { geo: cyl(0.085, 0.085, 0.2, 20), color: 0x6b3f1f, y: HY + 0.6 },                              // the battery's brown body
    { geo: cyl(0.087, 0.087, 0.06, 20), color: 0x17181b, y: HY + 0.53 },                              // its black base band
    { geo: cyl(0.087, 0.087, 0.02, 20), color: 0xc98a4a, y: HY + 0.69 },                              // the copper ring at the top
    { geo: cyl(0.03, 0.03, 0.03, 14), color: 0xc8ccd0, y: HY + 0.715 },                               // the + terminal
  ],
  // a chef's toque (the Papaya Racing Papaya Lounge kitchen, mclarenlounge.js): a pleated white band and a puffed top
  chef: (c) => [
    { geo: cyl(0.29, 0.28, 0.2, 26), color: c, y: HY + 0.2 },                                        // band
    { geo: cyl(0.33, 0.3, 0.2, 26), color: c, y: HY + 0.4 },                                         // the tall part
    { geo: sph(0.34), color: c, y: HY + 0.52, sy: 0.55 },                                            // the puff
    { geo: new THREE.TorusGeometry(0.29, 0.012, 6, 26), color: shade(c, 0.9), y: HY + 0.29, rx: Math.PI / 2 },
  ],
  hardhat: (c) => [
    { geo: dome(0.33, 0.5), color: c, y: HY + 0.03, sy: 0.9 },
    { geo: cap(0.035, 0.42), color: c, y: HY + 0.31, rx: Math.PI / 2 },                              // top ridge
    { geo: disc(0.24, 0.035), color: c, y: HY + 0.05, z: 0.27, sz: 0.9 },                            // front brim
    { geo: new THREE.TorusGeometry(0.325, 0.02, 6, 26), color: shade(c, 0.85), y: HY + 0.04, rx: Math.PI / 2 },
  ],
  pilot: (c) => [
    { geo: cyl(0.3, 0.275, 0.13), color: c, y: HY + 0.2 },                                           // band
    { geo: disc(0.335, 0.05), color: c, y: HY + 0.29, rx: -0.12 },                                   // flat top, raked
    { geo: disc(0.2, 0.025), color: 0x14161a, y: HY + 0.14, z: 0.31, sz: 0.8, rx: 0.3 },             // black peak
    { geo: sph(0.045), color: 0xf2c12e, y: HY + 0.2, z: 0.285, sz: 0.4 },                            // gold badge
  ],
  astronaut: (c) => [
    { geo: sph(0.43), color: c, y: HY, sz: 1.02 },                                                   // helmet
    { geo: sph(0.33), color: 0x1c2a3c, y: HY + 0.01, z: 0.14, sy: 0.72 },                            // dark visor
    { geo: new THREE.TorusGeometry(0.3, 0.06, 10, 26), color: 0xc9cdd4, y: HY - 0.36, rx: Math.PI / 2 }, // neck ring
  ],
  // a full-face race helmet (gfx/helmet.js: one smooth shell with the spoiler grown out of the back, the stripe and the
  // brow painted on its surface)
  racing: (c) => helmetParts({ r: 0.43, y: HY + 0.04, color: c, stripes: [0xf2f2f2], stripeW: 0.16, brow: 0xf2f2f2, detail: 'mid' }),
  tophat: (c) => [
    { geo: disc(0.42, 0.035), color: c, y: HY + 0.19 },
    { geo: cyl(0.27, 0.255, 0.56), color: c, y: HY + 0.48 },
    { geo: cyl(0.262, 0.262, 0.08), color: 0x8a1a1a, y: HY + 0.25 },
  ],
  none: () => [],
  longhair: (c) => [
    { geo: sph(0.31), color: c, y: HY - 0.02, z: -0.07, sx: 1.0, sy: 1.06, sz: 0.9 },                // volume at the back
    { geo: cap(0.2, 0.55), color: c, y: HY - 0.5, z: -0.17, sz: 0.5 },                               // down the back
    { geo: cap(0.07, 0.42), color: c, x: -0.25, y: HY - 0.3, z: 0.02 },                              // side locks
    { geo: cap(0.07, 0.42), color: c, x: 0.25, y: HY - 0.3, z: 0.02 },
  ],
  neonvisor: (c) => [
    { geo: new THREE.TorusGeometry(0.285, 0.035, 8, 26), color: 0x1a2230, y: HY + 0.06, rx: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 0.11, 22, 1, true, -1.0, 2.0), color: c, y: HY + 0.05 }, // glowing wrap strip
  ],
  cyberheadset: (c) => [
    { geo: new THREE.TorusGeometry(0.3, 0.028, 8, 24, Math.PI), color: 0x2a2e38, y: HY + 0.02 },     // band over the head
    { geo: cyl(0.1, 0.1, 0.08), color: c, x: -0.29, y: HY + 0.0, rz: Math.PI / 2 },
    { geo: cyl(0.1, 0.1, 0.08), color: c, x: 0.29, y: HY + 0.0, rz: Math.PI / 2 },
    { geo: cap(0.012, 0.2), color: 0x3de0ff, x: 0.27, y: HY - 0.1, z: 0.12, rx: 1.1 },               // mic boom
  ],
  sunhat: (c) => [
    { geo: disc(0.62, 0.03), color: c, y: HY + 0.16 },
    { geo: dome(0.29, 0.5), color: c, y: HY + 0.16, sy: 0.75 },
    { geo: cyl(0.292, 0.292, 0.05), color: 0xf2c12e, y: HY + 0.2 },
  ],
  shades: (c) => [
    { geo: sph(0.07), color: 0x111318, x: -0.1, y: HY + 0.015, z: 0.25, sz: 0.3, sy: 0.75 },
    { geo: sph(0.07), color: 0x111318, x: 0.1, y: HY + 0.015, z: 0.25, sz: 0.3, sy: 0.75 },
    { geo: box(0.07, 0.015, 0.015), color: 0x111318, y: HY + 0.03, z: 0.265 },
    { geo: box(0.012, 0.015, 0.26), color: 0x111318, x: -0.245, y: HY + 0.03, z: 0.12 },
    { geo: box(0.012, 0.015, 0.26), color: 0x111318, x: 0.245, y: HY + 0.03, z: 0.12 },
  ],
  flowercrown: (c) => {
    const p = [];
    const cols = [0xff6fb5, 0xf2c12e, 0xa855f7, 0x5eead4, 0xff8c42, 0xf4f4f6];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.push({ geo: sph(0.055), color: cols[i % cols.length], x: Math.sin(a) * 0.29, y: HY + 0.13, z: Math.cos(a) * 0.29 });
    }
    p.push({ geo: new THREE.TorusGeometry(0.29, 0.015, 6, 24), color: 0x3f7a35, y: HY + 0.12, rx: Math.PI / 2 });
    return p;
  },
  libertyhat: () => [
    { geo: disc(0.4, 0.035), color: 0xb22234, y: HY + 0.19 },
    { geo: cyl(0.27, 0.25, 0.5), color: 0x3c3b6e, y: HY + 0.45 },
    { geo: cyl(0.262, 0.262, 0.09), color: 0xf4f4f6, y: HY + 0.26 },
    { geo: sph(0.05), color: 0xf2c12e, y: HY + 0.72 },
  ],
  starcap: (c) => [
    { geo: dome(0.305, 0.5), color: c, y: HY + 0.02, sx: 0.95, sy: 0.92, sz: 1.02 },
    { geo: disc(0.21, 0.03), color: 0xb22234, y: HY + 0.045, z: 0.33, sz: 1.15, rx: 0.14 },
    { geo: sph(0.05), color: 0xf2c12e, y: HY + 0.17, z: 0.27, sz: 0.4 },
  ],
  partyhat: (c) => [
    { geo: new THREE.ConeGeometry(0.2, 0.5, 20), color: c, y: HY + 0.47 },
    { geo: sph(0.05), color: 0xf2c12e, y: HY + 0.73 },
    { geo: sph(0.03), color: 0xff6fb5, x: 0.1, y: HY + 0.4, z: 0.12 },
    { geo: sph(0.03), color: 0x3de0ff, x: -0.08, y: HY + 0.5, z: 0.1 },
  ],
};
const NO_HAIR_UNDER = new Set(['astronaut', 'racing']);

export function hatMesh(style, hatColor, hairColor) {
  const p = [];
  if (!NO_HAIR_UNDER.has(style)) {
    // a skull-cap of hair: top + back of the head, with sideburn tufts
    p.push({ geo: dome(0.298, 0.56), color: hairColor, y: HY + 0.015, z: -0.03, sx: 0.93, sy: 1.02, rx: -0.38 });
    for (const s of [-1, 1]) p.push({ geo: box(0.03, 0.14, 0.09), color: hairColor, x: s * 0.255, y: HY - 0.01, z: 0.06 });
  }
  for (const part of (HATS[style] || HATS.cap)(hatColor)) p.push(part);
  return mesh(p.length ? p : [{ geo: box(0.001, 0.001, 0.001), color: 0 }]);
}

// A print on the front of the shirt that follows the chest's curve (the chest is a tapered cylinder squashed front to
// back, so a flat picture stood off it at the edges). In the chest joint's own frame: add the mesh to rig.chest at 0,0,0.
// w, h: the print's size across and up; yc: its centre height on the body (design units, the chest runs 1.46 to 2.02).
export function chestDecalGeometry(w = 0.42, h = 0.26, yc = 1.8, lift = 0.012) {
  const r = (y) => 0.25 + 0.05 * (y - 1.46) / 0.56 + lift / 0.64;           // the chest's radius at a height, a little proud
  const y0 = yc - h / 2, y1 = yc + h / 2, rt = r(y1), rb = r(y0);
  const half = Math.asin(Math.min(0.98, (w / 2) / ((rt + rb) / 2)));
  const g = new THREE.CylinderGeometry(rt, rb, h, 28, 6, true, -half, half * 2);
  g.scale(1, 1, 0.64); g.translate(0, yc - D_WAIST, 0);
  return g;
}

// ---- a jacket or hoodie worn over the shirt ------------------------------------------------
// spec.layer = { kind: 'jacket' | 'hoodie', body, panel, trim }: a second, slightly bigger shell over the chest and
// long sleeves down to the wrists. A jacket has a stand-up collar, a zip, shoulder and side panels in the team's second
// colour and trim bands; a hoodie has a hood lying on the back, drawstrings, a pouch pocket and ribbed cuffs and hem.
// LAYER_CHEST is the shell's shape (design units, tapered cylinder squashed front to back), shared with layerDecalGeometry.
export const LAYER_CHEST = { y0: 1.45, y1: 2.03, rb: 0.282, rt: 0.332, sz: 0.68 };
const LAYER_WAIST = { y0: 1.24, y1: 1.5, rb: 0.298, rt: 0.284, sz: 0.7 };
// a strip of a tapered, squashed cylinder's surface (a panel, a zip, a pocket), a hair proud of it
function shellStrip(L, th0, thLen, ya, yb, lift = 0.004) {
  const r = (y) => L.rb + (L.rt - L.rb) * (y - L.y0) / (L.y1 - L.y0) + lift / L.sz;
  const g = new THREE.CylinderGeometry(r(yb), r(ya), yb - ya, Math.max(2, Math.ceil(thLen / 0.12)), 1, true, th0, thLen);
  g.scale(1, 1, L.sz); g.translate(0, (ya + yb) / 2, 0);
  return g;
}
// (a hoodie may also say sleeve: the sleeves' and shoulders' colour, hoodIn: inside the hood, rib: cuffs, hem and neckline)
function layerChestParts({ kind, body, panel, trim, sleeve, hoodIn, rib: ribC }) {
  const C = LAYER_CHEST, Wt = LAYER_WAIST, hood = kind === 'hoodie', rib = ribC ?? shade(body, 0.8), sl = sleeve ?? body;
  const p = [
    { geo: cyl(C.rt, C.rb, C.y1 - C.y0, 28), color: body, y: (C.y0 + C.y1) / 2, sz: C.sz },
    { geo: cyl(Wt.rt, Wt.rb, Wt.y1 - Wt.y0, 28), color: body, y: (Wt.y0 + Wt.y1) / 2, sz: Wt.sz },
    { geo: cyl(Wt.rb + 0.004, Wt.rb + 0.004, 0.06, 28), color: hood ? rib : trim, y: Wt.y0 + 0.03, sz: Wt.sz },        // hem band
    { geo: sph(0.322), color: hood ? body : panel, y: 1.905, sx: 1.34, sy: 0.52, sz: 0.68 },                             // across the shoulders
  ];
  for (const s of [-1, 1]) p.push({ geo: sph(0.142), color: hood ? sl : body, x: s * 0.4, y: 1.975, sy: 0.82, sz: 0.98 });
  p.push({ geo: cyl(0.215, 0.322, 0.11, 28), color: hood ? body : panel, y: 2.055, sz: 0.7 });                          // up to the neck, over the shirt's
  if (hood) {
    p.push({ geo: cyl(0.16, 0.2, 0.08, 22), color: rib, y: 2.07, sz: 0.85 });                                           // neckline
    p.push({ geo: sph(0.23), color: body, y: 2.04, z: -0.19, sx: 1.15, sy: 0.62, sz: 0.62, rx: 0.3 });                  // the hood, lying on the back
    p.push({ geo: sph(0.17), color: hoodIn ?? shade(body, 0.62), y: 2.08, z: -0.15, sx: 1.05, sy: 0.4, sz: 0.5, rx: 0.3 });   // its opening
    for (const s of [-1, 1]) {                                                                                           // drawstrings
      p.push({ geo: cap(0.009, 0.2), color: trim, x: s * 0.06, y: 1.92, z: 0.234, rx: -0.06 });
      p.push({ geo: sph(0.016), color: trim, x: s * 0.06, y: 1.8, z: 0.228 });
    }
    p.push({ geo: shellStrip(Wt, -0.62, 1.24, 1.3, 1.49, 0.006), color: shade(body, 0.88) });                            // pouch pocket
    p.push({ geo: shellStrip(Wt, -0.64, 1.28, 1.485, 1.5, 0.008), color: rib });
  } else {
    p.push({ geo: cyl(0.152, 0.172, 0.12, 22), color: body, y: 2.1, sz: 0.88 });                                         // stand-up collar
    p.push({ geo: cyl(0.153, 0.153, 0.02, 22), color: trim, y: 2.16, sz: 0.89 });
    p.push({ geo: shellStrip(C, -0.022, 0.044, C.y0, 2.0, 0.006), color: shade(body, 0.45) });                           // zip
    p.push({ geo: shellStrip(Wt, -0.022, 0.044, Wt.y0, C.y0, 0.006), color: shade(body, 0.45) });
    for (const s of [-1, 1]) {                                                                                           // side panels, under the arms
      p.push({ geo: shellStrip(C, s * Math.PI / 2 - 0.2, 0.4, C.y0, 1.86), color: panel });
      p.push({ geo: shellStrip(Wt, s * Math.PI / 2 - 0.2, 0.4, Wt.y0 + 0.06, C.y0), color: panel });
      p.push({ geo: shellStrip(C, s * Math.PI / 2 + (s > 0 ? -0.27 : 0.2), 0.07, C.y0, 1.86, 0.006), color: trim });    // piping along the panel's front edge
    }
  }
  return p;
}
function layerSleeve(kind, body, panel, trim, L = {}) {
  const hood = kind === 'hoodie';
  if (hood && L.sleeve != null) body = L.sleeve;
  const upper = [{ geo: cap(0.118, 0.42), color: body, y: -0.27 }];
  if (!hood) upper.push({ geo: cyl(0.121, 0.121, 0.05, 18), color: trim, y: -0.08 }, { geo: cyl(0.121, 0.121, 0.12, 18), color: panel, y: -0.17 });
  const fore = [
    { geo: sph(0.108), color: body },                                                                                   // elbow
    { geo: cap(0.1, 0.2), color: body, y: -0.17 },
    { geo: cyl(0.094, 0.094, hood ? 0.08 : 0.05, 18), color: hood ? (L.rib ?? shade(body, 0.8)) : trim, y: hood ? -0.34 : -0.33 },  // cuff
  ];
  return { upper, fore };
}
// a picture on the front (or the back) of the layer, on its own surface: w across, h up, centred at yc (design units)
export function layerDecalGeometry(w = 0.4, h = 0.25, yc = 1.78, back = false, lift = 0.008) {
  const C = LAYER_CHEST, r = (y) => C.rb + (C.rt - C.rb) * (y - C.y0) / (C.y1 - C.y0) + lift / C.sz;
  const y0 = yc - h / 2, y1 = yc + h / 2, half = Math.asin(Math.min(0.98, (w / 2) / ((r(y0) + r(y1)) / 2)));
  const g = new THREE.CylinderGeometry(r(y1), r(y0), h, 28, 6, true, (back ? Math.PI : 0) - half, half * 2);
  g.scale(1, 1, C.sz); g.translate(0, yc - D_WAIST, 0);
  return g;
}

// ---- the skeleton ----------------------------------------------------------------------
//   root                       sway, bob, landing squash (child of the facing group)
//   ├ hips  (HIP_Y)            pelvis mesh · legL / legR → knee → ankle
//   └ chest (WAIST_Y)          chest mesh · armL / armR → elbow · head (neck pivot)
// armL/legL are the −x limbs. Joint angles are plain rotation.x values:
// negative swings a limb forward, a positive knee angle folds the shin back.
export function makeRig() {
  const g = (x, y, z, parent) => { const o = new THREE.Group(); o.position.set(x, y, z); if (parent) parent.add(o); return o; };
  const root = new THREE.Group();
  const hips = g(0, HIP_Y, 0, root);
  const chest = g(0, WAIST_Y, 0, root);
  const head = g(0, NECK_Y - WAIST_Y, 0, chest);
  head.scale.setScalar(HEAD_SCALE);
  const arm = (side) => {
    const a = g(side * SHOULDER_X, SHOULDER_Y - WAIST_Y, 0, chest);
    a.userData.elbow = g(0, -0.5, 0, a);
    return a;
  };
  const leg = (side) => {
    const l = g(side * 0.15, 0, 0, hips);
    l.userData.knee = g(0, -THIGH, 0, l);
    l.userData.ankle = g(0, -SHIN, 0, l.userData.knee);
    return l;
  };
  return {
    root, hips, chest, head,
    armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1),
    anim: { phase: 0, amp: 0, v: 0, air: 0, crouch: 0, crouchV: 0, wasAir: false, t: Math.random() * 20, lean: 0, roll: 0, look: 0 },
  };
}

function clearParts(g) {
  for (const c of [...g.children]) if (c.userData.part) { g.remove(c); c.geometry.dispose(); }
}
function put(group, m, y = 0) { m.position.y = y; group.add(m); return m; }

// (re)dress a rig: spec = { shirt, pants, skin, dress, hair, shoes, hatStyle, hatColor, shortSleeve, layer }
export function dressRig(rig, spec) {
  const { shirt, pants, skin, dress = false, hair = 0x3a2a1c, shoes = 0x2b2b30, shortSleeve = true } = spec;
  for (const g of [rig.hips, rig.chest, rig.head]) clearParts(g);
  put(rig.hips, pelvisMesh(spec), -D_HIP);
  put(rig.chest, chestMesh(spec), -D_WAIST);
  const L = spec.layer && (spec.layer.kind === 'jacket' || spec.layer.kind === 'hoodie') ? spec.layer : null;
  if (L) put(rig.chest, mesh(layerChestParts(L)), -D_WAIST);
  put(rig.head, headMesh({ skin, hair }), -D_NECK);
  put(rig.head, hatMesh(spec.hatStyle || 'none', spec.hatColor ?? hair, hair), -D_NECK);
  if (spec.hatLogo && (spec.hatStyle === 'cap' || spec.hatStyle === 'starcap')) {
    // the badge on the front of a cap: a patch of the crown's own curve, so it wraps round instead of standing flat
    const g = new THREE.SphereGeometry(0.307, 18, 8, Math.PI / 2 - 0.62, 1.24, 0.42, 0.62);
    g.scale(0.95, 0.92, 1.02); g.translate(0, HY + 0.02 - D_NECK, 0);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: spec.hatLogo, transparent: true, alphaTest: 0.3, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.userData.part = true; rig.head.add(m);
  }
  // arms: sleeve + upper arm on the shoulder, forearm + hand on the elbow
  for (const [arm, side] of [[rig.armL, -1], [rig.armR, 1]]) {
    const elbow = arm.userData.elbow;
    clearParts(arm); clearParts(elbow);
    arm.add(mesh([
      { geo: cap(0.1, 0.3), color: shirt, y: -0.2 },
      { geo: cap(0.088, 0.16), color: shortSleeve ? skin : shirt, y: -0.42 },
    ]));
    elbow.add(mesh([
      { geo: sph(0.088), color: shortSleeve ? skin : shirt },                                 // elbow
      { geo: cap(0.078, 0.3), color: skin, y: -0.2 },
      { geo: sph(0.085), color: skin, y: -0.45, sx: 0.8, sy: 1.15, sz: 1.0 },                 // hand
      { geo: cap(0.022, 0.05), color: skin, x: side * -0.07, y: -0.43, z: 0.03, rz: side * 0.5 }, // thumb
    ]));
    if (L) { const sl = layerSleeve(L.kind, L.body, L.panel, L.trim, L); arm.add(mesh(sl.upper)); elbow.add(mesh(sl.fore)); }
  }
  // legs: thigh on the hip, shin on the knee, shoe on the ankle
  const legCol = dress ? skin : pants;
  const rT = dress ? 0.1 : 0.13, rS = dress ? 0.085 : 0.108;
  for (const leg of [rig.legL, rig.legR]) {
    const knee = leg.userData.knee, ankle = leg.userData.ankle;
    clearParts(leg); clearParts(knee); clearParts(ankle);
    leg.add(mesh([{ geo: cap(rT, THIGH + 0.05 - rT * 2 + 0.02), color: legCol, y: -THIGH / 2 - 0.005, sz: 1.03 }]));
    knee.add(mesh([
      { geo: sph(rT * 0.94), color: legCol },                                                 // knee
      { geo: cap(rS, SHIN + 0.04 - rS * 2), color: legCol, y: -SHIN / 2 + 0.005 },
    ]));
    ankle.add(mesh([
      { geo: cap(0.095, 0.2), color: shoes, y: -0.04, z: 0.07, rx: Math.PI / 2, sx: 1.05 },   // shoe
      { geo: box(0.2, 0.05, 0.36), color: shade(shoes, 0.45), y: -0.09, z: 0.07 },            // sole
    ]));
  }
}

export function disposeRig(rig) {
  rig.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
}

// ---- procedural animation ----------------------------------------------------------------
// Speeds are in body units per second (world speed ÷ the character's scale).
// Keys: standing → walk → jog → sprint; everything in between is blended.
//   duty  share of the stride each foot spends on the ground (under 0.5 = both feet leave it)
//   Af/Ab how far the leg reaches forward / trails behind (radians at the hip)
//   lift  extra knee drive in the swing     kHS/kLoad/kTO  knee at strike / loading / toe-off
//   kSw   how far the knee folds in the swing             tS/tO  toe-up at strike / heel-up at toe-off
//   arm   arm swing     e0/e1 elbow bend (base / extra when forward)     lean  forward lean
//   yp/yc pelvis / chest counter-twist      sway  side-to-side shift     roll  foot roll-over length
const GAIT = [
  { v: 0.0, duty: 0.64, Af: 0.30, Ab: 0.26, lift: 0.00, kHS: 0.06, kLoad: 0.10, kTO: 0.36, kSw: 0.55, tS: 0.20, tO: 0.45, arm: 0.22, e0: 0.18, e1: 0.14, lean: 0.00, yp: 0.05, yc: 0.05, sway: 0.030, roll: 0.30 },
  { v: 2.6, duty: 0.62, Af: 0.44, Ab: 0.40, lift: 0.02, kHS: 0.06, kLoad: 0.14, kTO: 0.42, kSw: 0.62, tS: 0.28, tO: 0.60, arm: 0.42, e0: 0.22, e1: 0.22, lean: 0.03, yp: 0.08, yc: 0.07, sway: 0.035, roll: 0.30 },
  { v: 6.0, duty: 0.40, Af: 0.58, Ab: 0.52, lift: 0.30, kHS: 0.22, kLoad: 0.24, kTO: 0.30, kSw: 1.45, tS: -0.05, tO: 0.80, arm: 0.50, e0: 1.30, e1: 0.42, lean: 0.11, yp: 0.10, yc: 0.13, sway: 0.020, roll: 0.20 },
  { v: 20.0, duty: 0.27, Af: 0.66, Ab: 0.62, lift: 0.74, kHS: 0.26, kLoad: 0.22, kTO: 0.25, kSw: 2.00, tS: -0.25, tO: 1.00, arm: 0.95, e0: 1.45, e1: 0.40, lean: 0.27, yp: 0.14, yc: 0.20, sway: 0.012, roll: 0.15 },
];
const _G = {};
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = c01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function gaitAt(v) {
  let i = 0;
  while (i < GAIT.length - 2 && v > GAIT[i + 1].v) i++;
  const a = GAIT[i], b = GAIT[i + 1], t = c01((v - a.v) / (b.v - a.v));
  for (const k in a) _G[k] = a[k] + (b[k] - a[k]) * t;
  return _G;
}

// Every joint curve below is smooth right round the cycle (no corner where the
// foot lands or leaves the ground). The first version had corners at both, and
// the knee in particular snapped from nearly straight to folded in three
// frames at every push-off — the stride looked like it was being switched.
const herm = (a, b, ma, mb, u) => {
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * ma + (-2 * u3 + 3 * u2) * b + (u3 - u2) * mb;
};
const bump = (x) => { const q = Math.sin(Math.PI * c01(x)); return q * q; };   // 0 → 1 → 0, flat at both ends
const PRE = 0.72;         // the knee starts to unlock this far through the stance, ahead of push-off

// one leg at cycle position p (0 = the foot lands). o.h hip, o.k knee, o.t sole pitch (+ = toes down)
function legPose(p, G, o) {
  const d = G.duty;
  // knee: gives a little as the weight comes on, straightens through mid-stance,
  // then one long smooth fold that begins before push-off, peaks a quarter of
  // the way through the swing and is straight again as the foot comes down
  const p0 = PRE * d;
  const peak = G.kSw + 0.5 * (G.kTO + G.kHS);
  o.k = G.kHS + G.kLoad * bump(1.5 * p / d) + (p > p0 ? (peak - G.kHS) * bump((p - p0) / (1 - p0)) : 0);
  if (p < d) {                                   // stance: the foot is planted and the body rides over it
    const s = p / d;
    o.h = -G.Af + (G.Af + G.Ab) * s;             // (a steady sweep, so the planted foot does not slide)
    o.t = -G.tS * (1 - sstep(0, 0.2, s)) + G.tO * sstep(0.6, 1, s);
  } else {                                       // swing: bring the leg through
    const u = (p - d) / (1 - d);
    // the thigh carries on back for a moment after push-off, swings through, and is
    // already moving back again as the foot lands — the speed it has in the stance
    const m = (G.Af + G.Ab) * (1 - d) / d;
    o.h = herm(G.Ab, -G.Af, m, m, u) - G.lift * bump(u);
    o.t = G.tO + (-G.tS - G.tO) * sstep(0.1, 0.9, u) + 0.2 * bump(u);
  }
}

// how far below the hip the lowest point of the foot is, for a given leg pose
function legReach(o) {
  const a = o.h + o.k;
  const ay = -THIGH * Math.cos(o.h) - SHIN * Math.cos(a);
  const c = Math.cos(o.t), s = Math.sin(o.t);
  return -(ay + Math.min(-FOOT_DROP * c - HEEL_Z * s, -FOOT_DROP * c - TOE_Z * s));
}

const _L = { h: 0, k: 0, t: 0 }, _R = { h: 0, k: 0, t: 0 }, _T = { h: 0, k: 0, t: 0 };

function setLeg(leg, o) {
  leg.rotation.x = o.h;
  leg.userData.knee.rotation.x = o.k;
  leg.userData.ankle.rotation.x = o.t - o.h - o.k;
}

// Drive the whole body for this frame.
//   inp = { speed, onGround = true, vy = 0, held = false, turn = 0, accel = 0 }
// Pass dt = 0 to pose without advancing (the model lab does this).
export function animateHuman(rig, inp, dt) {
  const A = rig.anim;
  const onGround = inp.onGround !== false;
  const vy = inp.vy || 0;
  const k = (r) => Math.min(1, dt * r);
  A.t += dt;
  // smoothed drivers
  if (dt > 0) {
    A.v += (Math.max(0, inp.speed || 0) - A.v) * k(10);
    A.amp += (sstep(0.15, 1.6, A.v) - A.amp) * k(9);
    A.air += ((onGround ? 0 : 1) - A.air) * k(onGround ? 14 : 9);
    if (!onGround) A.wasAir = true;
    else if (A.wasAir) { A.wasAir = false; A.crouchV += 7 * c01(Math.max(0.25, -(inp.vyLand ?? vy) / 14)); }
    A.crouchV += (-190 * A.crouch - 24 * A.crouchV) * dt;        // spring: dips on landing, then stands back up
    A.crouch = Math.max(0, A.crouch + A.crouchV * dt);
    A.lean += (Math.max(-0.2, Math.min(0.22, (inp.accel || 0) * 0.0032)) - A.lean) * k(6);
    A.roll += (Math.max(-0.2, Math.min(0.2, -(inp.turn || 0) * A.v * 0.0045)) - A.roll) * k(6);
  }
  const G = gaitAt(A.v);
  // cadence follows speed so the planted foot does not slide: one stride covers
  // the ground the stance leg sweeps (plus the roll over the foot)
  if (dt > 0 && A.amp > 0.01) {
    const travel = HIP_Y * (Math.sin(G.Af) + Math.sin(G.Ab)) + G.roll;
    const T = Math.max(0.3, Math.min(1.25, travel / (G.duty * Math.max(A.v, 0.4))));
    A.phase = (A.phase + dt / T) % 1;
  }
  const amp = A.amp, air = A.air, cr = A.crouch;
  const pL = A.phase, pR = (A.phase + 0.5) % 1;
  legPose(pL, G, _L); legPose(pR, G, _R);
  // fade the stride in and out (standing still = legs straight), and the
  // landing dip: knees and hips fold together
  const fit = (o) => {
    o.h *= amp; o.k = mix(0.03, o.k, amp); o.t *= amp;
    if (cr > 0.001) { o.h -= 0.5 * cr; o.k += 1.05 * cr; }
  };
  fit(_L); fit(_R);
  // in the air: one knee drives up while rising, legs reach down while falling
  if (air > 0.001) {
    const rise = c01(0.5 + vy / 9);
    _L.h = mix(_L.h, mix(-0.28, -0.95, rise), air); _L.k = mix(_L.k, mix(0.5, 1.35, rise), air); _L.t = mix(_L.t, 0.45, air);
    _R.h = mix(_R.h, mix(-0.05, 0.32, rise), air); _R.k = mix(_R.k, mix(0.35, 0.85, rise), air); _R.t = mix(_R.t, 0.6, air);
  }
  setLeg(rig.legL, _L); setLeg(rig.legR, _R);

  // The body rides at whatever height keeps the SUPPORTING foot on the ground.
  // (It used to follow whichever foot was lowest. When running, both feet are
  // off the ground between strides, and holding the lower one down pulled the
  // whole body into a deep lunge twice a stride.) In the gap between strides it
  // floats from the height it left the ground at to the height it will land at.
  let reach = -Infinity;
  if (pL < G.duty) reach = legReach(_L);
  if (pR < G.duty) reach = Math.max(reach, legReach(_R));
  if (reach === -Infinity) {
    const f = c01(((A.phase % 0.5) - G.duty) / (0.5 - G.duty));
    legPose(G.duty - 1e-4, G, _T); fit(_T); const off = legReach(_T);
    legPose(0, G, _T); fit(_T); const on = legReach(_T);
    reach = mix(off, on, f * f * (3 - 2 * f)) + 0.09 * Math.sin(Math.PI * f) * amp;
  }
  // …eased, so the change of supporting foot is a soft bob and not a bump
  if (A.reach === undefined || dt <= 0) A.reach = reach;
  else A.reach += (reach - A.reach) * k(24);
  const y = A.reach - HIP_Y;
  rig.root.position.y = mix(y, 0, air);

  const cl = Math.cos(2 * Math.PI * pL), sl = Math.sin(2 * Math.PI * pL);
  const idle = 1 - amp;
  const breath = Math.sin(A.t * 1.7);
  const shift = Math.sin(A.t * 0.55);
  rig.root.position.x = -G.sway * sl * amp + 0.014 * shift * idle;
  rig.root.rotation.z = A.roll;
  rig.hips.rotation.y = G.yp * cl * amp;
  rig.hips.rotation.z = -0.035 * sl * amp + 0.014 * shift * idle;
  const lean = G.lean * amp + A.lean + 0.3 * cr + 0.12 * air;
  rig.chest.rotation.x = lean;
  rig.chest.rotation.y = -G.yc * cl * amp;
  rig.chest.rotation.z = -0.5 * rig.hips.rotation.z;
  rig.chest.scale.z = 1 + 0.02 * breath * (0.4 + 0.6 * idle);
  A.look = Math.sin(A.t * 0.23 + 1.3) * Math.sin(A.t * 0.11) * 0.22;
  rig.head.rotation.y = G.yc * cl * amp * 0.85 + A.look * idle;
  rig.head.rotation.x = -0.65 * lean + 0.015 * breath * idle;
  rig.head.rotation.z = 0;

  // arms swing against the legs; elbows fold as the pace picks up
  const arm = (a, c, side, isHeld) => {
    // (soft-clipped: the elbow eases between its forward and back bends)
    const fwd = 0.5 * (c + Math.sqrt(c * c + 0.03)), back = 0.5 * (-c + Math.sqrt(c * c + 0.03));
    let sh = (-G.arm * c + 0.05) * amp;
    let el = -mix(0.14, G.e0 + G.e1 * fwd - 0.25 * G.e0 * back, amp);
    let out = side * (0.075 + 0.02 * breath * idle + 0.1 * amp * c01((A.v - 3) / 6));
    let yaw = side * -0.3 * fwd * amp * c01((A.v - 3) / 6);     // hands cross in front a little when running
    if (isHeld) { sh = -0.42 + sh * 0.3; el = -0.95; }
    if (air > 0.001) {
      const rise = c01(0.5 + vy / 9);
      const up = side > 0 ? -1.25 : 0.55;                       // the arm opposite the lifted knee drives up
      sh = mix(sh, isHeld ? -0.9 : mix(-0.35, up, rise), air);
      el = mix(el, mix(-0.45, side > 0 ? -1.35 : -0.7, rise), air);
      out = mix(out, side * mix(0.7, 0.18, rise), air);
      yaw = mix(yaw, 0, air);
    }
    a.rotation.set(sh, yaw, out);
    a.userData.elbow.rotation.x = el;
  };
  arm(rig.armL, Math.cos(2 * Math.PI * pR), -1, false);
  arm(rig.armR, cl, 1, !!inp.held);
}

// For frames where something else posed the limbs (seated in a train, driving,
// a golf swing): fold the knees and elbows to suit and let the rest relax.
export function settleHuman(rig, dt) {
  const k = Math.min(1, dt * 12);
  const A = rig.anim;
  A.t += dt; A.v = 0; A.amp = 0; A.air = 0; A.crouch = 0; A.crouchV = 0; A.wasAir = false;
  for (const leg of [rig.legL, rig.legR]) {
    const h = leg.rotation.x, knee = leg.userData.knee, ankle = leg.userData.ankle;
    const want = Math.max(0.03, Math.min(1.5, (-h - 0.25) * 1.25));
    knee.rotation.x += (want - knee.rotation.x) * k;
    ankle.rotation.x = -(h + knee.rotation.x);
  }
  for (const arm of [rig.armL, rig.armR]) {
    const want = rig.tpose ? 0 : -0.15 - 0.45 * c01(-arm.rotation.x / 1.2);   // (rig.tpose: arms held straight out to the sides, a T)
    const e = arm.userData.elbow;
    e.rotation.x += (want - e.rotation.x) * k;
    arm.rotation.y += (0 - arm.rotation.y) * k;
    arm.rotation.z += ((arm === rig.armL ? -1 : 1) * (rig.tpose ? 1.5 : 0.075) - arm.rotation.z) * k;
  }
  const breath = Math.sin(A.t * 1.7);
  rig.root.position.x += (0 - rig.root.position.x) * k;
  rig.root.position.y += (0 - rig.root.position.y) * k;
  rig.root.rotation.z += (0 - rig.root.rotation.z) * k;
  for (const g of [rig.hips, rig.chest]) { g.rotation.x += (0 - g.rotation.x) * k; g.rotation.y += (0 - g.rotation.y) * k; g.rotation.z += (0 - g.rotation.z) * k; }
  rig.chest.scale.z = 1 + 0.02 * breath;
  rig.head.rotation.x += (0.015 * breath - rig.head.rotation.x) * k;
  rig.head.rotation.y += (0 - rig.head.rotation.y) * k;
}

// ---- small station people (people.js): same smooth style, one merged body + one arm ----
// ~1.5 tall; front is +z. c = { shirt, pants, skin, cap, outfit, hair, prop }
export function npcBodyGeo(c) {
  const p = [];
  const dress = c.outfit === 'dress';
  const HY = 1.29;                                   // head centre
  if (dress) {
    for (const s of [-1, 1]) {
      p.push({ geo: cap(0.045, 0.2), color: c.skin, x: s * 0.085, y: 0.2 });
      p.push({ geo: cap(0.05, 0.1), color: c.pants, x: s * 0.085, y: 0.04, z: 0.035, rx: Math.PI / 2 });
    }
    p.push({ geo: cyl(0.14, 0.115, 0.3), color: c.shirt, y: 0.92, sz: 0.68 });
    p.push({ geo: cyl(0.115, 0.34, 0.52), color: c.shirt, y: 0.52, sz: 0.8 });
  } else {
    for (const s of [-1, 1]) {
      p.push({ geo: cap(0.07, 0.4), color: c.pants, x: s * 0.085, y: 0.31 });
      p.push({ geo: cap(0.055, 0.11), color: 0x2b2b30, x: s * 0.085, y: 0.045, z: 0.04, rx: Math.PI / 2 });
    }
    p.push({ geo: cyl(0.135, 0.135, 0.12), color: c.pants, y: 0.6, sz: 0.68 });
    p.push({ geo: cyl(0.16, 0.135, 0.42), color: c.shirt, y: 0.86, sz: 0.66 });
  }
  for (const s of [-1, 1]) p.push({ geo: sph(0.08), color: c.shirt, x: s * 0.2, y: 1.04, sy: 0.85 });
  p.push({ geo: cyl(0.045, 0.055, 0.1, 12), color: c.skin, y: 1.12 });                         // neck
  // left arm hanging at the side
  p.push({ geo: cap(0.05, 0.3), color: c.shirt, x: -0.245, y: 0.87, rz: -0.08 });
  p.push({ geo: sph(0.05), color: c.skin, x: -0.262, y: 0.64, sy: 1.15 });
  // head + face
  p.push({ geo: sph(0.15), color: c.skin, y: HY, sx: 0.92, sy: 1.05 });
  for (const s of [-1, 1]) {
    p.push({ geo: sph(0.022), color: 0xf4f1ea, x: s * 0.052, y: HY + 0.02, z: 0.128, sz: 0.5 });
    p.push({ geo: sph(0.012), color: 0x1c140e, x: s * 0.052, y: HY + 0.02, z: 0.138, sz: 0.5 });
  }
  p.push({ geo: box(0.05, 0.01, 0.012), color: 0x8a3f38, y: HY - 0.065, z: 0.135 });
  const hairCol = c.hair === 'long' ? c.cap : 0x3a2a1c;
  p.push({ geo: new THREE.SphereGeometry(0.158, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), color: hairCol, y: HY + 0.02, z: -0.015, rx: -0.4 });
  if (c.hair === 'long') {
    p.push({ geo: cap(0.11, 0.26), color: c.cap, y: HY - 0.2, z: -0.1, sz: 0.55 });             // hair down the back
  } else {
    p.push({ geo: new THREE.SphereGeometry(0.166, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), color: c.cap, y: HY + 0.035 }); // cap crown
    p.push({ geo: cyl(0.1, 0.1, 0.018, 16), color: c.cap, y: HY + 0.075, z: 0.15, sz: 0.9 });   // brim
  }
  if (c.prop === 'suitcase') {
    p.push({ geo: box(0.36, 0.28, 0.12), color: 0x8a5a3b, x: -0.3, y: 0.36 });
    p.push({ geo: box(0.37, 0.05, 0.13), color: 0xd8c9a8, x: -0.3, y: 0.36 });
    p.push({ geo: box(0.12, 0.06, 0.03), color: 0x2a2018, x: -0.3, y: 0.53 });
  }
  return mergeParts(p);
}

// right arm hanging from a shoulder pivot at the origin
export function npcArmGeo(c) {
  const p = [
    { geo: cap(0.05, 0.3), color: c.shirt, y: -0.17 },
    { geo: sph(0.05), color: c.skin, y: -0.4, sy: 1.15 },
  ];
  if (c.prop === 'camera') {
    p.push({ geo: box(0.2, 0.13, 0.12), color: 0x3b3b3b, y: -0.5 });
    p.push({ geo: cyl(0.04, 0.04, 0.06, 12), color: 0x9fd8f0, y: -0.5, z: 0.08, rx: Math.PI / 2 });
  }
  return mergeParts(p);
}
