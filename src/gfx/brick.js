// gfx/brick.js — things made of toy bricks, at any size: the shared builder for Brick Blocks-style models.
//
// A brick model is the one place in the game where stacked boxes ARE the right shape: a brick is a box with studs on
// top. Everything here is measured in the bricks' own units, so a model is written the way a real one is built:
//   x, z, w, d  in studs (1 stud = `unit` metres: 0.008 for a real brick, bigger for a giant park model)
//   y, h        in plates (1 plate = 0.4 stud; a brick is 3 plates tall, as a real one: 9.6 mm on an 8 mm stud)
//
//   const K = brickKit(0.008)                    a kit at real brick size
//   K.brick(x, z, y, w, d, h, color, o)          a brick or plate, min corner at (x, y, z); studs on top unless o.studs === false
//   K.tile(...)                                  the same with a smooth top (no studs)
//   K.wheel(cx, cz, cy, r, t, color, hub)        a wheel and tyre; axle along x, centre in studs / plates, r and t in studs
//   K.round(cx, cz, y, r, h, color, o)           a round brick or cone (o.top for a cone), centre in studs
//   K.slope(x, z, y, w, d, h, color, dir)        a roof slope brick: the high side toward dir ('+x', '-x', '+z', '-z')
//   K.tube(cx, cy, z0, len, r, color)            a round part lying along z (a boiler), centre cx studs / cy plates
//   K.figure(cx, cz, y, look, yaw)               a minifigure (4 bricks tall, as the real one), feet at plate y
//   K.build()                                    a THREE.Group: the bricks in one merged mesh, studs in one InstancedMesh
//
// Small gaps are left between bricks (the seams are what make it read as bricks and not as a block of plastic).
// Studs are instanced, so a giant model's thousands cost one draw call; o.maxStuds skips studs on very big faces.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';

export const PLATE = 0.4;                       // a plate's height in studs
const SEAM = 0.025;                             // gap at each side of a brick, in studs
const STUD_R = 0.3, STUD_H = 0.21;              // a stud: 4.8 mm across, 1.7 mm tall on an 8 mm pitch
const STUD_MAT = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0 });
const studGeos = new Map();
function studGeo(seg) {                         // the side and the top only (nobody sees a stud from below)
  if (!studGeos.has(seg)) {
    const side = new THREE.CylinderGeometry(STUD_R, STUD_R, STUD_H, seg, 1, true).toNonIndexed(); side.translate(0, STUD_H / 2, 0);
    const top = new THREE.CircleGeometry(STUD_R, seg).toNonIndexed(); top.rotateX(-Math.PI / 2); top.rotateY(Math.PI / 2); top.translate(0, STUD_H, 0);
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal']) { const a = side.attributes[k].array, b = top.attributes[k].array, m = new Float32Array(a.length + b.length); m.set(a); m.set(b, a.length); g.setAttribute(k, new THREE.BufferAttribute(m, 3)); }
    studGeos.set(seg, g);
  }
  return studGeos.get(seg);
}
// the classic brick colours
export const BRICK = {
  red: 0xc91a09, blue: 0x0055bf, yellow: 0xf2cd37, green: 0x237841, lime: 0xa5ca18, orange: 0xfe8a18, white: 0xf4f4f4,
  black: 0x1b2a34, lgray: 0xa0a5a9, dgray: 0x6c6e68, tan: 0xe4cd9e, brown: 0x583927, rbrown: 0x582a12, dblue: 0x0a3463,
  azure: 0x36aebf, pink: 0xe4adc8, purple: 0x81007b, sand: 0xa0bcac, dred: 0x720e0f, trans: 0xaee9ef, gold: 0xdbac34,
  dtan: 0x958a73, skin: 0xf6d7b3, dgreen: 0x184632, silver: 0xc4c9cf, magenta: 0x923978,
};

export function brickKit(unit = 0.008, o = {}) {
  const parts = [], studs = [], boxes = [];      // studs: [x, y, z, color] in metres; boxes: every brick's extent in studs / plates
  const seg = o.studSeg ?? (unit > 0.05 ? 8 : 10), maxStuds = o.maxStuds ?? 400;
  const U = unit, P = unit * PLATE;
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  function addStuds(x, z, y, w, d, color) {
    if (w * d > maxStuds) return;
    for (let i = 0; i < Math.round(w); i++) for (let k = 0; k < Math.round(d); k++) studs.push([(x + i + 0.5) * U, y * P, (z + k + 0.5) * U, color]);
  }
  const K = {
    unit, parts, studs,
    brick(x, z, y, w, d, h, color, bo = {}) {
      const gw = Math.max(0.05, w - 2 * SEAM), gd = Math.max(0.05, d - 2 * SEAM), gh = h - (bo.flush ? 0 : 0.04);
      parts.push({ geo: box(gw * U, gh * P, gd * U), color, x: (x + w / 2) * U, y: (y + gh / 2) * P, z: (z + d / 2) * U, ry: bo.ry || 0 });
      boxes.push([x, x + w, y, y + h, z, z + d]);
      if (bo.studs !== false) addStuds(x, z, y + h, w, d, bo.studColor ?? color);
      return K;
    },
    tile(x, z, y, w, d, h, color, bo = {}) { return K.brick(x, z, y, w, d, h, color, { ...bo, studs: false }); },
    // a roof slope (45°-ish: as high as its run): a wedge rising toward `dir`, with one row of studs along the high side
    slope(x, z, y, w, d, h, color, dir = '+z') {
      const along = dir[1], sgn = dir[0] === '+' ? 1 : -1, run = along === 'x' ? w : d, across = along === 'x' ? d : w;
      const sh = new THREE.Shape(); sh.moveTo(-run / 2 * U, 0); sh.lineTo(run / 2 * U, 0); sh.lineTo(run / 2 * U, h * P); sh.lineTo((run / 2 - Math.min(1, run)) * U, h * P); sh.lineTo(-run / 2 * U, 0.2 * P);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: (across - 2 * SEAM) * U, bevelEnabled: false }); geo.translate(0, 0, -(across - 2 * SEAM) * U / 2);
      // the shape's +x is the high side: turn it to face `dir`
      const ry = along === 'x' ? (sgn > 0 ? 0 : Math.PI) : (sgn > 0 ? -Math.PI / 2 : Math.PI / 2);
      parts.push({ geo, color, x: (x + w / 2) * U, y: y * P, z: (z + d / 2) * U, ry });
      // studs on the flat top strip
      if (along === 'x') addStuds(sgn > 0 ? x + w - 1 : x, z, y + h, 1, d, color); else addStuds(x, sgn > 0 ? z + d - 1 : z, y + h, w, 1, color);
      return K;
    },
    wheel(cx, cz, cy, r, t, color = BRICK.black, hub = BRICK.lgray) {
      parts.push({ geo: new THREE.CylinderGeometry(r * U, r * U, t * U, 22), color, x: cx * U, y: cy * P, z: cz * U, rz: Math.PI / 2 });
      parts.push({ geo: new THREE.CylinderGeometry(r * 0.58 * U, r * 0.58 * U, t * 1.04 * U, 16), color: hub, x: cx * U, y: cy * P, z: cz * U, rz: Math.PI / 2 });
      return K;
    },
    round(cx, cz, y, r, h, color, ro = {}) {
      parts.push({ geo: new THREE.CylinderGeometry((ro.top ?? r) * U, r * U, h * P - 0.02 * P, ro.seg ?? 18), color, x: cx * U, y: (y + h / 2) * P, z: cz * U });
      if (ro.studs !== false && (ro.top ?? r) >= 0.45) studs.push([cx * U, (y + h) * P, cz * U, color]);
      return K;
    },
    // a round part lying along z (a boiler, a tank, a log): centre cx (studs), cy (plates), from z0 for len studs
    tube(cx, cy, z0, len, r, color, seg = 24) {
      parts.push({ geo: new THREE.CylinderGeometry(r * U, r * U, len * U, seg), color, x: cx * U, y: cy * P, z: (z0 + len / 2) * U, rx: Math.PI / 2 });
      return K;
    },
    // a minifigure: legs and hips (1 brick + 1 plate), torso (1 brick, wider at the shoulders), arms with C hands,
    // a round head with a stud on top and a smiling face. look: { torso, legs, hips, head, hat, arms, hands, hair }
    figure(cx, cz, y, look = {}, yaw = 0) {
      const g = [], col = (k, d) => look[k] ?? d;
      const add = (geo, color, x, yy, z, rot = {}) => { if (rot.rz) geo.rotateZ(rot.rz); if (rot.rx) geo.rotateX(rot.rx); g.push({ geo, color, x, y: yy, z }); };
      // (in studs and plates, centred on the figure; then turned and placed)
      for (const s of [-1, 1]) { add(box(0.9 * U, 3.0 * P, 1.0 * U), col('legs', BRICK.blue), s * 0.48 * U, 1.5 * P, 0); add(box(0.9 * U, 0.5 * P, 0.4 * U), col('legs', BRICK.blue), s * 0.48 * U, 0.25 * P, 0.6 * U); }
      add(box(1.95 * U, 1.0 * P, 1.0 * U), col('hips', col('legs', BRICK.blue)), 0, 3.5 * P, 0);
      const torso = new THREE.CylinderGeometry(1.0, 1.0, 1, 4, 1); torso.rotateY(Math.PI / 4); torso.scale(1.4 * U, 3.0 * P, 0.7 * U);      // a box…
      { const p = torso.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.74); }            // …narrower at the shoulders
      torso.computeVertexNormals(); add(torso, col('torso', BRICK.red), 0, 5.5 * P, 0);
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.28 * U, 0.3 * U, 2.4 * P, 10), col('arms', col('torso', BRICK.red)), s * 1.12 * U, 5.6 * P, 0.15 * U, { rx: -0.35, rz: s * 0.18 });
        add(new THREE.TorusGeometry(0.2 * U, 0.09 * U, 6, 10, Math.PI * 1.5), col('hands', BRICK.yellow), s * 1.2 * U, 4.25 * P, 0.55 * U, { rx: Math.PI / 2 });
      }
      add(new THREE.CylinderGeometry(0.3 * U, 0.3 * U, 0.5 * P, 12), col('head', BRICK.yellow), 0, 7.2 * P, 0);              // neck
      add(new THREE.CylinderGeometry(0.62 * U, 0.62 * U, 2.6 * P, 20), col('head', BRICK.yellow), 0, 8.7 * P, 0);           // head
      add(new THREE.CylinderGeometry(0.36 * U, 0.36 * U, 0.45 * P, 14), col('head', BRICK.yellow), 0, 10.2 * P, 0);         // its stud
      for (const s of [-1, 1]) add(box(0.1 * U, 0.42 * P, 0.04 * U), 0x1b1b1b, s * 0.22 * U, 9.0 * P, 0.61 * U);            // eyes
      add(new THREE.TorusGeometry(0.22 * U, 0.035 * U, 4, 10, Math.PI), 0x1b1b1b, 0, 8.4 * P, 0.6 * U, { rz: Math.PI });     // smile
      if (look.hat) { add(new THREE.CylinderGeometry(0.7 * U, 0.7 * U, 1.0 * P, 20), look.hat, 0, 10.2 * P, 0); add(box(1.0 * U, 0.2 * P, 0.7 * U), look.hat, 0, 9.85 * P, 0.75 * U); }
      else if (look.hair) add(new THREE.SphereGeometry(0.68 * U, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), look.hair, 0, 9.6 * P, -0.04 * U);
      if (look.helmet) add(new THREE.SphereGeometry(0.75 * U, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), look.helmet, 0, 9.1 * P, 0);
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      for (const q of g) { const lx = q.x, lz = q.z; parts.push({ ...q, x: cx * U + lx * c + lz * sn, z: cz * U - lx * sn + lz * c, y: y * P + q.y, ry: (q.ry || 0) + yaw }); }
      return K;
    },
    // all the bricks as one group: merged bricks, instanced studs (each its own colour)
    build() {
      const group = new THREE.Group();
      if (parts.length) { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m); }
      // a stud under another brick is never seen: leave it out
      const seen = studs.filter(([x, y, z]) => { const sx = x / U, sy = y / P + 0.3, sz = z / U; for (const b of boxes) if (sx > b[0] && sx < b[1] && sz > b[4] && sz < b[5] && sy > b[2] && sy < b[3]) return false; return true; });
      if (seen.length) {
        const studs = seen;
        const im = new THREE.InstancedMesh(studGeo(seg).clone().scale(U, U, U), STUD_MAT, studs.length);
        const m4 = new THREE.Matrix4(), c = new THREE.Color();
        studs.forEach(([x, y, z, col], i) => { m4.makeTranslation(x, y, z); im.setMatrixAt(i, m4); im.setColorAt(i, c.setHex(col)); });
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = true; im.computeBoundingSphere(); group.add(im);
      }
      return group;
    },
  };
  return K;
}

// the LEGOLAND sign: a red square with LEGOLAND in white letters edged in black and yellow, the park's name under it
const signCache = new Map();
export function legolandLogoTex(sub = '') {
  if (signCache.has(sub)) return signCache.get(sub);
  const W = 1024, H = sub ? 640 : 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  const r = 46, x0 = 40, y0 = 30, w = W - 80, h = 440;
  const rr = (x, y, ww, hh, rad) => { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + ww, y, x + ww, y + hh, rad); g.arcTo(x + ww, y + hh, x, y + hh, rad); g.arcTo(x, y + hh, x, y, rad); g.arcTo(x, y, x + ww, y, rad); g.closePath(); };
  g.fillStyle = '#ffd500'; rr(x0, y0, w, h, r); g.fill();
  g.fillStyle = '#e3000b'; rr(x0 + 14, y0 + 14, w - 28, h - 28, r - 10); g.fill();
  g.font = 'italic 900 170px "Arial Black", "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 170; while (g.measureText('LEGOLAND').width > w - 90 && size > 60) { size -= 6; g.font = `italic 900 ${size}px "Arial Black", "Segoe UI", Verdana, sans-serif`; }
  g.lineJoin = 'round';
  g.strokeStyle = '#000000'; g.lineWidth = 26; g.strokeText('LEGOLAND', W / 2, y0 + h / 2 + 6);
  g.strokeStyle = '#ffd500'; g.lineWidth = 12; g.strokeText('LEGOLAND', W / 2, y0 + h / 2 + 6);
  g.fillStyle = '#ffffff'; g.fillText('LEGOLAND', W / 2, y0 + h / 2 + 6);
  g.font = '900 34px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#ffd500'; g.fillText('®', W - 100, y0 + 70);
  if (sub) { g.fillStyle = '#e3000b'; g.font = '900 104px "Segoe UI", Verdana, sans-serif'; g.fillText(sub, W / 2, 560); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  signCache.set(sub, t); return t;
}
