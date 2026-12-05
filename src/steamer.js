// steamer.js — one builder for every steam locomotive in the game, and one for tenders.
//
// A steam engine is described by numbers (boiler size, where the driving wheels are,
// what stack and domes it has, its colours) and built from the parts a real one has:
// smokebox with its door and number plate, a jacketed boiler with bands, domes, bell,
// whistle and safety valves, a firebox and a cab, running boards and handrails,
// cylinders with valve chests, spoked driving wheels with counterweights, coupling
// rods, and a main rod that really runs from the crank pin to a crosshead sliding
// in its guides (train.js moves it: see rods[].main).
import * as THREE from 'three';
import { couplerParts, addRealBogie, markerLampParts, brakeGearParts, bufferParts, screwCouplingParts } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT, RED_WHEEL_MAT } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { sweepGeo } from './coachkit.js';
import { noseShell } from './dieselkit.js';

const IRON = 0x1b1c1f, IRON2 = 0x2a2c30, GRAPHITE = 0x45474b, BRASS = 0xb9982f, STEEL = 0x8a9098, LAMP = 0xfff6cc, GLASS = 0x0a1118;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 16) => new THREE.CylinderGeometry(r, r, h, seg);
const CT = (r0, r1, h, seg = 16) => new THREE.CylinderGeometry(r0, r1, h, seg);
const GAUGE = 0.72;                       // wheel centres sit this far each side of the middle
const _za = new THREE.Vector3(0, 0, 1), _d = new THREE.Vector3(), _q4 = new THREE.Quaternion();
// a straight bar (w wide, h deep) or round rod (h == null: w is its radius) between two points
export function strut(parts, a, b, w, h, color) {
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _d.length();
  const g = h == null ? new THREE.CylinderGeometry(w, w, len, 6).rotateX(Math.PI / 2) : new THREE.BoxGeometry(w, h, len);
  g.applyQuaternion(_q4.setFromUnitVectors(_za, _d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  parts.push({ geo: g, color });
}
// a turned shape standing upright (dome, stack): pts are [radius, height] from the bottom up
export const turned = (parts, pts, color, y, z, seg = 20, x = 0) => parts.push({ geo: new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(Math.max(0.0001, r), h)), seg), color, x, y, z });

// ---- wheels ----
const wheelCache = new Map();
// a spoked driving wheel, axle along x, crank pin at angle 0 (toward +z), counterweight opposite
function driverWheel(r, crank, side, style) {
  const key = r + '|' + crank + '|' + side + '|' + (style || '');
  if (wheelCache.has(key)) return wheelCache.get(key);
  const parts = [];
  const col = 0x1a1a1d, o = side;                                  // o: which way is "out"
  const cwStart = o > 0 ? -0.75 : Math.PI - 0.75;                  // the counterweight sits opposite the crank pin
  if (style === 'boxpok') {
    // a cast disc centre with oval openings (the Boxpok wheel of late fast engines), not spokes
    parts.push({ geo: new THREE.CylinderGeometry(r, r, 0.15, 32, 1, true), color: col, rz: Math.PI / 2 });
    const fl = new THREE.RingGeometry(r - 0.12, r + 0.05, 32);
    parts.push({ geo: fl, color: col, ry: o * Math.PI / 2, x: -o * 0.07 });
    parts.push({ geo: fl.clone(), color: col, ry: -o * Math.PI / 2, x: -o * 0.075 });
    parts.push({ geo: new THREE.RingGeometry(r - 0.1, r, 32), color: col, ry: o * Math.PI / 2, x: o * 0.076 });
    const web = new THREE.Shape();
    for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, x = Math.cos(a) * (r - 0.07), y = Math.sin(a) * (r - 0.07); if (i) web.lineTo(x, y); else web.moveTo(x, y); }
    const pin = o > 0 ? Math.PI : 0, N = 10;                        // where the crank pin is, as an angle on this face
    for (let i = 0; i < N; i++) {
      const a = (i + 0.5) / N * Math.PI * 2;
      let dPin = Math.abs(((a - pin + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (dPin < 0.2 || dPin > Math.PI - 0.8) continue;             // nothing cut out at the pin, or under the counterweight
      const h = new THREE.Path();
      for (let j = 0; j <= 8; j++) { const t = -j / 8 * Math.PI * 2, ex = Math.cos(t) * r * 0.17, ey = Math.sin(t) * r * 0.085, x = Math.cos(a) * r * 0.6 + ex * Math.cos(a) - ey * Math.sin(a), y = Math.sin(a) * r * 0.6 + ex * Math.sin(a) + ey * Math.cos(a); if (j) h.lineTo(x, y); else h.moveTo(x, y); }
      web.holes.push(h);
    }
    parts.push({ geo: new THREE.ExtrudeGeometry(web, { depth: 0.1, bevelEnabled: false, curveSegments: 1 }), color: 0x202124, ry: o * Math.PI / 2, x: -o * 0.05 });
    parts.push({ geo: new THREE.RingGeometry(r * 0.46, r - 0.09, 18, 1, cwStart, 1.5), color: col, ry: o * Math.PI / 2, x: o * 0.058 });
    parts.push({ geo: C(0.2, 0.2, 18), color: col, rz: Math.PI / 2 });                                         // hub
    parts.push({ geo: C(0.12, 0.12, 14), color: col, x: o * 0.06, z: crank, rz: Math.PI / 2 });                // pin boss
    parts.push({ geo: C(0.075, 0.16, 12), color: col, x: o * 0.14, z: crank, rz: Math.PI / 2 });               // crank pin
    const g = mergeParts(parts);
    wheelCache.set(key, g);
    return g;
  }
  parts.push({ geo: new THREE.CylinderGeometry(r, r, 0.15, 28, 1, true), color: col, rz: Math.PI / 2 });      // tyre
  const fl = new THREE.RingGeometry(r - 0.12, r + 0.05, 28);                                                  // flange (a ring: you see between the spokes)
  parts.push({ geo: fl, color: col, ry: o * Math.PI / 2, x: -o * 0.07 });
  parts.push({ geo: fl.clone(), color: col, ry: -o * Math.PI / 2, x: -o * 0.075 });
  const rim = new THREE.RingGeometry(r - 0.1, r, 28);
  parts.push({ geo: rim, color: col, ry: o * Math.PI / 2, x: o * 0.076 });
  parts.push({ geo: C(0.15, 0.2, 14), color: col, rz: Math.PI / 2 });                                          // hub
  const n = Math.max(10, Math.round(r * 20));
  for (let i = 0; i < n; i++) parts.push({ geo: B(0.05, r - 0.2, 0.055), color: col, y: Math.cos(i / n * Math.PI * 2) * (r / 2 + 0.02), z: Math.sin(i / n * Math.PI * 2) * (r / 2 + 0.02), rx: -i / n * Math.PI * 2 + Math.PI });
  const cw = new THREE.RingGeometry(r * 0.42, r - 0.09, 14, 1, cwStart, 1.5);                                  // counterweight
  parts.push({ geo: cw, color: col, ry: o * Math.PI / 2, x: o * 0.082 });
  parts.push({ geo: C(0.075, 0.16, 12), color: col, x: o * 0.14, z: crank, rz: Math.PI / 2 });                 // crank pin
  const g = mergeParts(parts);
  wheelCache.set(key, g);
  return g;
}
// bright trim that turns with a wheel: a painted tyre rim, and (drivers) the star on the hub
const TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0xdfe1e4, metalness: 0.2, roughness: 0.5 });
function wheelTrim(r, side, star) {
  const key = 't' + r + '|' + side + '|' + star;
  if (!wheelCache.has(key)) {
    const parts = [{ geo: new THREE.RingGeometry(r - 0.075, r - 0.012, 40), color: 0xffffff, ry: side * Math.PI / 2, x: side * 0.08 }];
    if (star) {
      const sh = new THREE.Shape();
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, q = i % 2 ? 0.055 : 0.13; if (i) sh.lineTo(Math.cos(a) * q, Math.sin(a) * q); else sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
      parts.push({ geo: new THREE.ShapeGeometry(sh), color: 0xffffff, ry: side * Math.PI / 2, x: side * 0.104 });
    }
    wheelCache.set(key, mergeParts(parts));
  }
  return new THREE.Mesh(wheelCache.get(key), TRIM_MAT);
}
// a spoked carrying wheel (pilot and trailing trucks of engines with spoked drivers)
export function spokedWheel(r) {
  const key = 's' + r;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const col = 0x1a1a1d, parts = [];
  parts.push({ geo: new THREE.CylinderGeometry(r, r, 0.14, 24, 1, true), color: col, rz: Math.PI / 2 });
  for (const o of [-1, 1]) {
    parts.push({ geo: new THREE.RingGeometry(r - 0.09, r + (o < 0 ? 0 : 0), 24), color: col, ry: o * Math.PI / 2, x: o * 0.07 });
  }
  parts.push({ geo: C(r + 0.045, 0.03, 24), color: col, x: 0, rz: Math.PI / 2 });
  parts.push({ geo: C(0.11, 0.26, 12), color: col, rz: Math.PI / 2 });
  const n = 8;
  for (let i = 0; i < n; i++) parts.push({ geo: B(0.06, r - 0.14, 0.05), color: col, y: Math.cos(i / n * Math.PI * 2) * (r / 2 + 0.01), z: Math.sin(i / n * Math.PI * 2) * (r / 2 + 0.01), rx: -i / n * Math.PI * 2 + Math.PI });
  const g = mergeParts(parts);
  wheelCache.set(key, g);
  return g;
}
// the crank on the end of an outside-frame engine's axle: a web out to the crank pin, a counterweight opposite
function outsideCrank(r, crank, side) {
  const key = 'oc' + r + '|' + crank + '|' + side;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const col = 0x1c1c1f, parts = [], o = side;
  const sh = new THREE.Shape();                       // drawn in (z, y): pin toward +z
  const R = Math.min(r * 0.74, crank + 0.2);
  sh.moveTo(crank, 0.13);
  sh.absarc(crank, 0, 0.13, Math.PI / 2, -Math.PI / 2, true);
  sh.lineTo(0, -0.17);
  sh.absarc(0, 0, R, -Math.PI / 2 - 0.95, Math.PI / 2 + 0.95, true);   // the counterweight, a fat sector behind the axle
  sh.lineTo(0, 0.17);
  sh.closePath();
  const g0 = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false, curveSegments: 12 });
  g0.translate(0, 0, -0.05); g0.rotateY(-Math.PI / 2);        // shape x -> z, depth along x
  parts.push({ geo: g0, color: col });
  parts.push({ geo: C(0.13, 0.16, 14), color: col, rz: Math.PI / 2 });                                  // axle end
  parts.push({ geo: C(0.07, 0.2, 12), color: 0x8a8d92, x: o * 0.1, z: crank, rz: Math.PI / 2 });       // crank pin
  const g = mergeParts(parts);
  wheelCache.set(key, g);
  return g;
}
function plainWheel(r) {
  const key = 'p' + r;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const parts = [
    { geo: C(r, 0.14, 22), color: 0x1a1a1d, rz: Math.PI / 2 },
    { geo: C(r + 0.045, 0.03, 22), color: 0x1a1a1d, x: 0, rz: Math.PI / 2 },
    { geo: C(0.1, 0.24, 10), color: 0x1a1a1d, rz: Math.PI / 2 },
  ];
  const g = mergeParts(parts);
  wheelCache.set(key, g);
  return g;
}
// small flat sign with gold (or any colour) figures on nothing, for cab sides and tenders
const labels = new Map();
export function label(text, color, w, h) {
  const key = text + color;
  let mat = labels.get(key);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 78px Georgia, "Times New Roman", serif';
    g.fillText(text, 128, 52, 244);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
    labels.set(key, mat);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

// a railroad's name along a tender or cab: one line of serif capitals
export function lettering(text, color, w, h) {
  const key = 'L' + text + color;
  let mat = labels.get(key);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 70px Georgia, "Times New Roman", serif';
    g.fillText(text, 512, 52, 1000);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
    labels.set(key, mat);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

// a lit number board: black figures on a bright face
function litBoard(text, w, h) {
  const key = 'lit' + text;
  let mat = labels.get(key);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#fff6d8'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#15171a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 46px "Helvetica Neue", Arial, sans-serif';
    g.fillText(text, 64, 35, 116);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.MeshBasicMaterial({ map: t });
    labels.set(key, mat);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

// Walschaerts valve gear on one side of one set of drivers, moving in time with the wheels:
//   return crank (fixed to the main crank pin, turns with the wheel) -> eccentric rod -> expansion link rocking
//   on its trunnion -> radius rod -> combination lever, whose foot is swung by the crosshead through the union link.
// The eccentric rod is a normal entry in `rods` (train.js moves it like a main rod, its far end sliding at the
// height of the link's foot); everything else follows those two moving points each time the link is drawn.
const gearGeo = new Map();
const gbox = (w, h, d, dy = 0) => {
  const k = [w, h, d, dy].join('|');
  if (!gearGeo.has(k)) { const g = new THREE.BoxGeometry(w, h, d); if (dy) g.translate(0, dy, 0); gearGeo.set(k, g); }
  return gearGeo.get(k);
};
function addValveGear(group, rods, parts, { side, r, crank, phase, mainZ, mainWheel, cross, yCyl, rc, lc, zCyl, zG0, yRun, OF = 0 }) {
  const xg = side * (GAUGE + 0.43 + OF * 1.25);
  const e = crank * 0.42, rho = 0.3;
  const yV = yCyl + rc + 0.14;                               // valve spindle height
  const yL = Math.max(yV - 0.02, r + rho + 0.06), zL = (mainZ + zG0) / 2 + 0.1, yF = yL - rho;
  const zT0 = zCyl - lc / 2 - 0.22, yBot = yCyl - 0.3, Lc = yV - yBot, Lr = Math.hypot(zT0 - zL, yV - (yL - 0.6 * rho)), Lu = zT0 - (zG0 + 0.55);
  const mk = (geo) => { const m = new THREE.Mesh(geo, ROD_MAT); m.castShadow = true; group.add(m); return m; };
  // return crank: on the main wheel, from the crank pin to the eccentric pin a quarter turn behind it
  {
    const len = Math.hypot(e, crank), arm = new THREE.Mesh(gbox(0.05, 0.09, len + 0.1), ROD_MAT);
    arm.position.set(side * (0.38 + OF * 1.25), e / 2, crank / 2);
    arm.rotation.x = -Math.atan2(e, -crank);
    mainWheel.add(arm);
  }
  // eccentric rod (moved by train.js), its front end at the foot of the link
  const Le = Math.hypot(zL - mainZ, r - yF);
  const foot = new THREE.Object3D();
  foot.position.set(xg, yF, zL);
  group.add(foot);
  const ecc = mk(gbox(0.045, 0.085, Le));
  ecc.position.set(xg, (r + yF) / 2, mainZ + (zL - mainZ) / 2);
  rods.push({ mesh: ecc, baseY: r, baseZ: mainZ, phase: phase - Math.PI / 2, crank: e, r, sync: true, main: { len: Le, y: yF, cross: foot } });
  // expansion link, radius rod, combination lever, union link
  const link = mk(gbox(0.06, rho * 1.85, 0.12, -rho * 0.08));
  link.position.set(xg - side * 0.06, yL, zL);
  const radius = mk(gbox(0.04, 0.07, Lr));
  radius.position.x = xg - side * 0.12;
  const lever = mk(gbox(0.04, Lc, 0.07, -Lc / 2));
  lever.position.x = xg - side * 0.01;
  const union = mk(gbox(0.035, 0.05, 1));
  union.position.x = xg - side * 0.01;
  const pose = () => {
    const sw = Math.max(-0.75, Math.min(0.75, (foot.position.z - zL) / rho));
    link.rotation.x = -Math.asin(sw);
    const yD = yL - 0.6 * rho * Math.sqrt(1 - sw * sw), zD = zL + 0.6 * (foot.position.z - zL);
    const dy = yV - yD, dz = Math.sqrt(Math.max(0.01, Lr * Lr - dy * dy));
    radius.position.y = (yD + yV) / 2; radius.position.z = zD + dz / 2; radius.rotation.x = -Math.asin(dy / Lr);
    const zT = zD + dz;
    const sl = Math.max(-0.8, Math.min(0.8, (cross.position.z + Lu - zT) / Lc));
    lever.position.y = yV; lever.position.z = zT; lever.rotation.x = -Math.asin(sl);
    const by = yV - Lc * Math.sqrt(1 - sl * sl), bz = zT + Lc * sl, cy = yBot, cz = cross.position.z + 0.02;
    const d = Math.hypot(by - cy, bz - cz) || 0.01;
    union.position.y = (by + cy) / 2; union.position.z = (bz + cz) / 2; union.scale.z = d; union.rotation.x = -Math.asin((by - cy) / d);
  };
  pose();
  link.onBeforeRender = pose;
  // what holds it: the motion bracket and link trunnion, the valve spindle and its guide, the lifting arm
  parts.push({ geo: B(0.07, yRun - r - 0.1, 0.12), color: IRON2, x: xg - side * 0.2, y: (yRun + r) / 2 + 0.05, z: zL });
  parts.push({ geo: B(0.3, 0.07, 0.12), color: IRON2, x: xg - side * 0.12, y: Math.min(yRun - 0.04, yL + rho + 0.02), z: zL });
  parts.push({ geo: C(0.045, 0.2, 10), color: STEEL, x: xg - side * 0.06, y: yL, z: zL, rz: Math.PI / 2 });
  parts.push({ geo: C(0.025, zCyl - lc * 0.45 - zT0 + 0.1, 6), color: STEEL, x: xg - side * 0.12, y: yV, z: (zT0 + zCyl - lc * 0.45) / 2, rx: Math.PI / 2 });
  parts.push({ geo: B(0.1, 0.12, 0.1), color: IRON2, x: xg - side * 0.12, y: yV, z: zT0 + 0.14 });
}

/*
 o = {
   gear: false            no outside valve gear (engines from before it was used)
   bell: false, euro: { beam: colour, lamps: [[x, y], …], deflectors: { h, len } }   a European engine: side buffers and a
                          screw coupling instead of a pilot, lamps on the buffer beam, smoke deflector plates
   length, bogieSpacing,
   rB: boiler radius, yB: boiler centre height, zSmoke: front of the smokebox, zCab: front wall of the cab,
   drivers: { r, zs: [z of each axle], crank, main: index of the axle the main rod drives },   (or sets: [drivers, drivers] for an articulated engine)
   lead: { r, zs }, trail: { r, zs },
   stack: 'straight' | 'capped' | 'balloon' | 'diamond', domes: [{ z, r, h, brass }], bellZ,
   headlight: 'round' | 'box', pilot: 'cow' | 'cast', cabLen, cabW,
   colors: { boiler, cab, trim, wheels: 'red' | 'dark', roof, smokebox },
   skirt: { top, bands: [[color, y0, y1], …] }   a streamlined casing along the running board (Daylight)
   shroud: { color, bands: [[color, y0, y1], …], noseLen }   a smooth casing over the whole boiler in level stripes,
                                                              with a round "bullet" nose carrying two headlights (Daylight)
   number
 }
*/
export function buildSteamer(o) {
  const group = new THREE.Group();
  const wheels = [], rods = [];
  const parts = [];
  const col = { boiler: IRON, cab: IRON, trim: BRASS, wheels: 'dark', roof: IRON, smokebox: GRAPHITE, ...(o.colors || {}) };
  if (col.band == null) col.band = col.trim;        // the bands round the boiler
  const { rB, yB, zSmoke, zCab } = o;
  const sets = o.sets || [o.drivers];
  const rD = sets[0].r;
  const cabLen = o.cabLen || 2.0, cabW = o.cabW || 1.3, zCabBack = zCab - cabLen;
  const yRun = yB - rB * 0.42;                      // running board height
  const inside = new THREE.Vector3(0, yB, 0);
  const wheelMat = col.wheels === 'red' ? RED_WHEEL_MAT : WHEEL_MAT;

  // --- frame ---
  parts.push({ geo: B(1.1, 0.34, zSmoke - zCabBack + 0.4), color: IRON, y: rD + 0.1, z: (zSmoke + zCabBack) / 2 + 0.2 });

  // --- boiler: firebox, courses, smokebox (turned shapes, axis along the engine) ---
  const sbLen = o.smokeLen || rB * 1.35, fbLen = o.fireLen || rB * 1.9;
  const zFire = zCab + fbLen;
  const lathe = (pts, color, z) => parts.push({ geo: new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 28), color, y: yB, z, rx: Math.PI / 2 });
  const SH = o.shroud;
  const noseFaces = [];
  // the stack stands over the cylinders (their exhaust goes straight up the saddle into it), where the smokebox allows
  const set0 = sets[0], zCyl0 = set0.zCyl != null ? set0.zCyl : Math.max(...set0.zs) + set0.r + 0.425 + (set0.lc || 1.25) / 2;
  const zStack = o.stackZ != null ? o.stackZ : SH ? zSmoke - sbLen * 0.5 : Math.min(zSmoke - 0.5, Math.max(zSmoke - sbLen + 0.42, zCyl0));
  let plateY = yB, plateZ = zSmoke + 0.2;
  if (SH) {
    // a smooth casing in level stripes from the cab to the front
    const R = rB + 0.05, zBack = zCab + 0.02, lo = yB - R + 0.01, hi = yB + R - 0.01;
    const pick = (bands, base) => (y) => { for (const [c, y0, y1] of bands) if (y >= y0 && y < y1) return c; return base; };
    const cuts = (bands) => [...new Set([lo, ...bands.flatMap(([, y0, y1]) => [y0, y1]), hi].filter((y) => y >= lo && y <= hi))].sort((a, b) => a - b);
    const bodyAt = pick(SH.bands, SH.color), edges = cuts(SH.bands);
    for (let i = 0; i + 1 < edges.length; i++) {
      const y0 = edges[i], y1 = edges[i + 1];
      const c = bodyAt((y0 + y1) / 2), a0 = Math.asin((y0 - yB) / R), a1 = Math.asin((y1 - yB) / R), n = Math.max(1, Math.ceil((a1 - a0) / 0.14));
      for (const sd of [1, -1]) {
        const pts = [];
        for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push([sd * R * Math.cos(a), yB + R * Math.sin(a)]); }
        parts.push({ geo: sweepGeo(pts, zBack, zSmoke, inside), color: c });
      }
    }
    // the ring round the front of the smokebox, and the round nose in its own paint
    parts.push({ geo: new THREE.CylinderGeometry(R + 0.022, R + 0.022, 0.09, 44, 1, true), color: SH.ring ?? 0xc4c8ce, y: yB, z: zSmoke, rx: Math.PI / 2 });
    const NZ = SH.nose || { color: SH.color, bands: SH.bands }, noseAt = pick(NZ.bands, NZ.color), nEdges = cuts(NZ.bands);
    const NL = SH.noseLen || 1.0, ys = [];
    for (let i = 0; i + 1 < nEdges.length; i++) { const n = Math.max(1, Math.ceil((nEdges[i + 1] - nEdges[i]) / 0.1)); for (let k = 0; k < n; k++) ys.push(nEdges[i] + (nEdges[i + 1] - nEdges[i]) * k / n); }
    ys.push(nEdges[nEdges.length - 1]);
    const nose = noseShell(parts, {
      rows: ys.map((y) => ({ y, L: NL * Math.sqrt(Math.max(0.0004, 1 - ((y - yB) / R) ** 2)), n: 2 })), cols: 40, zc: zSmoke,
      halfWidthAt: (y) => Math.sqrt(Math.max(0.0004, R * R - (y - yB) * (y - yB))), paint: (y) => noseAt(y),
    });
    // the tall bright housing on the front of the nose, with two headlights one above the other
    const BRIGHT = 0xc4c8ce, yC = yB + 0.02, hh = 0.64, zPod = zSmoke + NL - 0.3;
    if (SH.fin) {
      // the art-deco front: one headlight in the middle of the nose and a crest running up over it and back along the boiler
      const F = SH.fin, yL0 = yB + 0.34, zl = nose.zAt(yL0), top = yB + R + (F.h || 0.3), zEnd = zSmoke - (F.len || 2.6);
      parts.push({ geo: C(0.24, 0.16, 24), color: BRIGHT, y: yL0, z: zl - 0.03, rx: Math.PI / 2 });
      parts.push({ geo: C(0.19, 0.18, 24), color: LAMP, y: yL0, z: zl - 0.025, rx: Math.PI / 2 });
      const sh = new THREE.Shape();
      const zf = zSmoke + NL;
      sh.moveTo(zEnd, yB + R - 0.05);
      sh.lineTo(zEnd + 0.5, top);
      sh.lineTo(zSmoke + 0.1, top);
      sh.quadraticCurveTo(zf - 0.05, top - 0.05, zf + 0.04, yB + 0.72);
      sh.lineTo(zf + 0.02, yB + 0.62);
      sh.lineTo(zSmoke, yB + R - 0.3);
      sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: false, curveSegments: 10 });
      g.translate(0, 0, -0.045); g.rotateY(-Math.PI / 2);
      parts.push({ geo: g, color: F.color ?? BRIGHT });
    } else {
    const sup = (t, q) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), q)), 1 / q);
    const podRows = [];
    for (let i = 0; i <= 16; i++) { const t = -1 + 2 * i / 16, k = Math.max(0.03, sup(t, 3.4)); podRows.push({ y: yC + hh * t, w: 0.27 * k, L: 0.52 * k, n: 3 }); }
    const pod = noseShell(parts, { rows: podRows, cols: 20, zc: zPod, paint: () => BRIGHT });
    for (const dy of [0.29, -0.29]) {
      const y = yC + dy, z = pod.zAt(y);
      parts.push({ geo: C(0.2, 0.12, 24), color: IRON2, y, z: z - 0.035, rx: Math.PI / 2 });
      parts.push({ geo: C(0.165, 0.14, 24), color: LAMP, y, z: z - 0.03, rx: Math.PI / 2 });
    }
    // a small teardrop lamp on each side of the nose
    for (const sd of [-1, 1]) {
      const { p, n } = nose.normalAt(yB + 0.44, sd * 0.78);
      parts.push({ geo: new THREE.SphereGeometry(1, 12, 8), color: BRIGHT, x: p.x + n.x * 0.03, y: p.y + n.y * 0.03, z: p.z - 0.04, sx: 0.085, sy: 0.085, sz: 0.2 });
      parts.push({ geo: new THREE.SphereGeometry(0.05, 10, 8), color: LAMP, x: p.x + n.x * 0.03, y: p.y + n.y * 0.03, z: p.z + 0.13 });
    }
    }
    // three lit number boards along the brow: one in the middle, one angled out each side
    if (SH.browY) {
      const hB = 0.2, yBd = SH.browY + hB / 2 + 0.03;
      for (const x of [-0.5, 0, 0.5]) {
        const { p, n } = nose.normalAt(SH.browY, x);
        const yaw = x ? Math.atan2(n.x, n.z) : 0, w = x ? 0.3 : 0.42, sx = Math.sin(yaw), cz = Math.cos(yaw);
        parts.push({ geo: B(w + 0.08, hB + 0.08, 0.3), color: IRON, x: p.x - sx * 0.12, y: yBd, z: p.z - cz * 0.12, ry: yaw });
        noseFaces.push({ x: p.x + sx * 0.036, y: yBd, z: p.z + cz * 0.036, yaw, w, h: hB });
      }
    }
  } else {
  lathe([[rB, 0], [rB, zSmoke - sbLen - zFire]], col.boiler, zFire);
  lathe([[rB + 0.03, 0], [rB + 0.03, sbLen], [rB * 0.86, sbLen + 0.03], [0, sbLen + 0.05]], col.smokebox, zSmoke - sbLen);
  }
  // firebox: a little wider and squarer than the barrel, down to the frame
  if (!o.shroud) {
    // (It was a flat-sided box with a half-round top, which read as a slab beside the cab. Now it is round all the
    //  way like the barrel, a little fatter, with the firebox's legs going down between the frames, a tapered
    //  ring where it meets the barrel, lagging bands, and washout plugs along each shoulder.)
    const rF = rB + 0.08, zF0 = zCab + fbLen / 2;
    parts.push({ geo: new THREE.CylinderGeometry(rF, rF, fbLen, 32), color: col.boiler, y: yB, z: zF0, rx: Math.PI / 2 });
    parts.push({ geo: B(rB * 1.56, rB * 1.05, fbLen * 0.94), color: col.boiler, y: yB - rB * 0.6, z: zF0 });
    parts.push({ geo: new THREE.CylinderGeometry(rB + 0.005, rF, 0.22, 32), color: col.boiler, y: yB, z: zCab + fbLen + 0.11, rx: Math.PI / 2 });
    for (const dz of [-fbLen / 2 + 0.06, 0, fbLen / 2 - 0.02]) parts.push({ geo: new THREE.CylinderGeometry(rF + 0.012, rF + 0.012, 0.05, 32, 1, true), color: col.band, y: yB, z: zF0 + dz, rx: Math.PI / 2 });
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) { const a = 0.62; parts.push({ geo: C(0.045, 0.05, 10), color: col.trim, x: sx * Math.cos(a) * (rF + 0.01), y: yB + Math.sin(a) * (rF + 0.01), z: zF0 - fbLen * 0.36 + k * fbLen * 0.24, rz: sx * (Math.PI / 2 - a) }); }
  }
  if (!SH) {
  // boiler bands
  const bandN = Math.max(3, Math.round((zSmoke - sbLen - zFire) / 0.9));
  for (let i = 0; i <= bandN; i++) parts.push({ geo: new THREE.CylinderGeometry(rB + 0.012, rB + 0.012, 0.05, 28, 1, true), color: col.band, y: yB, z: zFire + (zSmoke - sbLen - zFire) * i / bandN, rx: Math.PI / 2 });
  // smokebox front: a ring of rivets round the edge, a dished door on two strap hinges with its dogs,
  // the number plate, hand rail, and the lamp where this engine carries it
  const rd = rB * 0.76, hl = o.headlight || 'round';
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; parts.push({ geo: B(0.035, 0.035, 0.03), color: col.smokebox, x: Math.cos(a) * rB * 0.93, y: yB + Math.sin(a) * rB * 0.93, z: zSmoke + 0.03 }); }
  parts.push({ geo: new THREE.LatheGeometry([[rd, 0], [rd, 0.05], [rd * 0.82, 0.11], [rd * 0.45, 0.155], [0.0001, 0.17]].map(([r, y]) => new THREE.Vector2(r, y)), 28), color: col.smokebox, y: yB, z: zSmoke + 0.02, rx: Math.PI / 2 });
  for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * Math.PI * 2; parts.push({ geo: B(0.06, 0.1, 0.07), color: IRON2, x: Math.cos(a) * (rd + 0.01), y: yB + Math.sin(a) * (rd + 0.01), z: zSmoke + 0.06, rz: a - Math.PI / 2 }); }
  for (const k of [-0.34, 0.34]) {                                                                         // hinge straps and their pins
    parts.push({ geo: B(rd * 0.95, 0.06, 0.04), color: IRON2, x: -rd * 0.56, y: yB + k * rB, z: zSmoke + 0.12, ry: 0.1 });
    parts.push({ geo: C(0.035, 0.16, 8), color: IRON2, x: -rd - 0.02, y: yB + k * rB, z: zSmoke + 0.08 });
  }
  plateY = hl === 'center' ? yB + rB * 0.46 : hl === 'round' ? yB - rB * 0.06 : yB;
  plateZ = zSmoke + 0.2;
  if (hl !== 'center') { parts.push({ geo: C(0.05, 0.08, 10), color: STEEL, y: yB - rB * 0.42, z: zSmoke + 0.17, rx: Math.PI / 2 }); parts.push({ geo: B(0.24, 0.035, 0.035), color: STEEL, y: yB - rB * 0.42, z: zSmoke + 0.21, rz: 0.5 }); }   // the door's handle
  if (o.plate === 'rect') parts.push({ geo: B(0.36, 0.2, 0.04), color: col.trim, y: plateY, z: plateZ - 0.015 });
  else { parts.push({ geo: C(0.2, 0.035, 20), color: col.trim, y: plateY, z: plateZ - 0.02, rx: Math.PI / 2 }); parts.push({ geo: C(0.165, 0.04, 20), color: o.plateColor ?? 0x7a1a16, y: plateY, z: plateZ - 0.019, rx: Math.PI / 2 }); }
  for (const sx of [-1, 1]) parts.push({ geo: C(0.12, 0.025, 16), color: col.trim, x: sx * (rB + 0.035), y: yB - 0.05, z: zSmoke - sbLen * 0.5, rz: Math.PI / 2 });   // builder's plates
  if (!o.euro && hl !== 'box') for (const sx of [-1, 1]) markerLampParts(parts, sx * rB * 0.78, yB + rB * 0.72, zSmoke + 0.0, 1, 0xfff2bf, IRON);   // class lamps
  {
    // a hand rail arched over the front of the smokebox
    const g = new THREE.TorusGeometry(rB * 0.9, 0.016, 5, 16, Math.PI * 0.7);
    g.rotateZ(Math.PI * 0.15);
    parts.push({ geo: g, color: STEEL, y: yB, z: zSmoke + 0.1 });
    for (const a of [0.15, 0.5, 0.85]) parts.push({ geo: C(0.014, 0.1, 5), color: STEEL, x: Math.cos(a * Math.PI) * rB * 0.9, y: yB + Math.sin(a * Math.PI) * rB * 0.9, z: zSmoke + 0.06, rx: Math.PI / 2 });
  }
  // headlight
  const lamp = (y, z, r = 0.2) => {
    parts.push({ geo: C(r, 0.34, 18), color: o.lampColor ?? IRON, y, z, rx: Math.PI / 2 });
    parts.push({ geo: C(r + 0.025, 0.05, 18), color: o.lampColor ?? IRON, y, z: z + 0.16, rx: Math.PI / 2 });        // the rim round the glass
    parts.push({ geo: C(r - 0.03, 0.04, 18), color: LAMP, y, z: z + 0.175, rx: Math.PI / 2 });
    parts.push({ geo: new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.2, 12, 1, true, -Math.PI / 2 - 0.9, 1.8), color: o.lampColor ?? IRON, y, z: z + 0.26, rx: Math.PI / 2 });   // visor
  };
  const yLamp = hl === 'box' ? yB + rB + 0.34 : yB + rB * 0.62;
  if (hl === 'box') {
    // the big square oil lamp of the 1860s on its bracket ahead of the stack
    parts.push({ geo: B(0.56, 0.62, 0.5), color: col.cab, y: yLamp, z: zSmoke - 0.2 });
    parts.push({ geo: B(0.66, 0.06, 0.6), color: col.trim, y: yLamp + 0.34, z: zSmoke - 0.2 });
    parts.push({ geo: B(0.3, 0.08, 0.3), color: col.trim, y: yLamp + 0.4, z: zSmoke - 0.2 });
    parts.push({ geo: C(0.21, 0.04, 18), color: LAMP, y: yLamp, z: zSmoke + 0.06, rx: Math.PI / 2 });
    parts.push({ geo: new THREE.TorusGeometry(0.22, 0.02, 6, 18), color: col.trim, y: yLamp, z: zSmoke + 0.06 });
    parts.push({ geo: B(0.5, 0.12, 0.4), color: IRON, y: yB + rB + 0.02, z: zSmoke - 0.2 });
    for (const sx of [-1, 1]) strut(parts, [sx * 0.22, yB + rB - 0.02, zSmoke - 0.02], [sx * 0.22, yB + rB * 0.72, zSmoke + 0.04], 0.03, 0.03, IRON);
  } else if (hl === 'top') {
    // up on the smokebox, ahead of the stack, on a bracket
    const yT = yB + rB + 0.24, zT = zSmoke - 0.14;
    parts.push({ geo: B(0.36, 0.12, 0.4), color: IRON, y: yB + rB + 0.03, z: zT - 0.06 });
    lamp(yT, zT);
  } else if (hl === 'high') {
    // on a shelf at the top edge of the smokebox front, its centre about level with the top of the boiler
    const yT = yB + rB * 0.86 + 0.22, zT = zSmoke + 0.14;
    parts.push({ geo: B(0.4, 0.05, 0.42), color: IRON, y: yT - 0.22, z: zT });
    for (const sx of [-1, 1]) strut(parts, [sx * 0.17, yT - 0.24, zT + 0.18], [sx * 0.17, yT - 0.5, zSmoke + 0.03], 0.03, 0.03, IRON);
    lamp(yT, zT);
  } else if (hl === 'center') {
    lamp(yB, zSmoke + 0.3, 0.22);
  } else if (hl === 'deck') {
    // low down ahead of the smokebox door, on a stand on the pilot deck
    parts.push({ geo: B(0.3, 0.3, 0.3), color: IRON, y: 1.36, z: zSmoke + 0.5 });
    lamp(1.72, zSmoke + 0.5, 0.21);
  } else if (hl !== 'none') {
    parts.push({ geo: B(0.36, 0.05, 0.36), color: IRON, y: yLamp - 0.22, z: zSmoke + 0.2 });
    lamp(yLamp, zSmoke + 0.22);
  }
  if (o.pumpShields) {
    // the big articulateds: the air pumps stand on the pilot deck behind sloped shields, each side of the lamp
    for (const sx of [-1, 1]) {
      parts.push({ geo: B(0.62, 0.9, 0.05), color: IRON, x: sx * 0.72, y: 1.66, z: zSmoke + 0.7, rx: -0.22 });
      parts.push({ geo: B(0.05, 0.9, 0.5), color: IRON, x: sx * 1.04, y: 1.66, z: zSmoke + 0.45 });
      for (const k of [0, 1]) parts.push({ geo: C(0.15, 0.7, 12), color: IRON2, x: sx * (0.55 + k * 0.32), y: 1.6, z: zSmoke + 0.4 });
    }
  }
  if (o.numberBoards) {
    // the little lit number boxes each side of the lamp, turned outward
    for (const sx of [-1, 1]) {
      const x = sx * rB * 0.52, y = yB + Math.sqrt(rB * rB - x * x) + 0.1, z = zSmoke - 0.12, yaw = sx * 0.6;
      parts.push({ geo: B(0.36, 0.2, 0.14), color: IRON, x, y, z, ry: yaw });
      noseFaces.push({ x: x + Math.sin(yaw) * 0.073, y, z: z + Math.cos(yaw) * 0.073, yaw, w: 0.31, h: 0.15 });
    }
  }
  // braces from the pilot beam up to the smokebox, and flag staffs on the beam
  if (!o.euro && o.pilot !== 'apron') {
    const zBm = zSmoke + (o.frontOverhang != null ? o.frontOverhang : 0.75);
    for (const sx of [-1, 1]) {
      strut(parts, [sx * 0.86, 1.18, zBm - 0.06], [sx * rB * 0.8, yB - rB * 0.5, zSmoke - 0.06], 0.022, null, IRON2);
      parts.push({ geo: C(0.014, 0.6, 5), color: STEEL, x: sx * 1.16, y: 1.45, z: zBm });
    }
  }
  if (o.frontPump) {
    // the air pump across the lower front of the smokebox: two upright cylinders on a shelf, their pipes
    const yP = yB - rB * 0.42;
    parts.push({ geo: B(0.9, 0.06, 0.34), color: IRON, y: yP - 0.3, z: zSmoke + 0.3 });
    for (const sx of [-1, 1]) {
      parts.push({ geo: C(0.15, 0.5, 14), color: IRON2, x: sx * 0.2, y: yP, z: zSmoke + 0.3 });
      parts.push({ geo: C(0.11, 0.24, 14), color: IRON2, x: sx * 0.2, y: yP + 0.36, z: zSmoke + 0.3 });
      parts.push({ geo: C(0.16, 0.04, 14), color: 0x4a4d52, x: sx * 0.2, y: yP + 0.25, z: zSmoke + 0.3 });
      parts.push({ geo: C(0.02, 0.5, 6), color: 0x8a6a3a, x: sx * 0.42, y: yP + 0.15, z: zSmoke + 0.2 });
    }
  }
  }

  // --- stack, domes, bell, whistle, safety valves ---
  const yTop = yB + rB;
  if (o.stack === 'balloon') {
    // the wide wood-burner's stack: a waisted funnel with a rolled top
    turned(parts, [[0.3, 0], [0.24, 0.07], [0.2, 0.2], [0.21, 0.5], [0.34, 0.75], [0.62, 1.28], [0.64, 1.34], [0.6, 1.42], [0.46, 1.5], [0.44, 1.56], [0.38, 1.56], [0.38, 1.4]], col.smokebox, yTop - 0.07, zStack, 24);
    parts.push({ geo: new THREE.TorusGeometry(0.45, 0.035, 8, 24), color: col.trim, y: yTop + 1.47, z: zStack, rx: Math.PI / 2 });
    parts.push({ geo: new THREE.TorusGeometry(0.215, 0.03, 8, 20), color: col.trim, y: yTop + 0.36, z: zStack, rx: Math.PI / 2 });
  } else if (o.stack === 'diamond') {
    turned(parts, [[0.3, 0], [0.23, 0.07], [0.2, 0.2], [0.2, 0.62], [0.46, 0.96], [0.46, 1.02], [0.26, 1.26], [0.26, 1.34], [0.2, 1.34], [0.2, 1.2]], col.smokebox, yTop - 0.07, zStack, 20);
  } else if (o.stack === 'twin') {
    const h = o.stackH || 0.5;
    for (const k of [-0.3, 0.3]) turned(parts, [[0.3, 0], [0.24, 0.05], [0.21, 0.14], [0.2, h - 0.06], [0.25, h - 0.03], [0.25, h + 0.02], [0.17, h + 0.02], [0.17, h - 0.2]], col.smokebox, yTop - 0.08, zStack + k, 18);
  } else {
    // a plain cast stack: a flared foot on the smokebox, a slightly tapered barrel, a rolled lip
    const h = o.stackH || 0.55, rs = o.stackR || 0.25, cap = o.stack === 'capped' ? col.trim : (col.stack ?? col.smokebox);
    turned(parts, [[rs + 0.16, 0], [rs + 0.07, 0.05], [rs + 0.02, 0.16], [rs, h - 0.1]], col.stack ?? col.smokebox, yTop - 0.09, zStack, 20);
    turned(parts, [[rs, h - 0.1], [rs + 0.05, h - 0.06], [rs + 0.06, h], [rs + 0.03, h + 0.03], [rs - 0.05, h + 0.03], [rs - 0.05, h - 0.3]], cap, yTop - 0.09, zStack, 20);
  }
  (o.domes || []).forEach((d, i) => {
    // a dome: a flared foot fitted to the boiler, straight sides, a rounded top (sand domes have a lid)
    const c = d.brass ? col.trim : (d.color ?? col.dome ?? col.boiler), r = d.r, h = d.h, pts = [[r + 0.15, 0], [r + 0.06, 0.05], [r + 0.01, 0.13], [r, 0.2], [r, h]];
    const k = d.flat ?? 0.7;
    for (let j = 1; j <= 6; j++) { const a = j / 6 * Math.PI / 2; pts.push([r * Math.cos(a), h + r * k * Math.sin(a)]); }
    turned(parts, pts, c, yTop - 0.14, d.z, 22);
    const sand = d.sand ?? (i === 0 && (o.domes.length > 1));
    if (sand && !SH) {
      parts.push({ geo: C(0.13, 0.04, 12), color: c, y: yTop - 0.14 + h + r * k, z: d.z });                                   // filler lid
      // sand pipes: down each side of the boiler from the dome to the rail ahead of the drivers
      for (const sx of [-1, 1]) for (const dz of [-0.1, 0.1]) {
        const a0 = Math.asin(Math.min(0.95, (r + 0.05) / (rB + 0.03))), a1 = Math.PI / 2 + 0.42;
        const g = new THREE.TorusGeometry(rB + 0.035, 0.016, 5, 12, a1 - a0);
        g.rotateZ(sx > 0 ? Math.PI / 2 - a1 : Math.PI / 2 + a0);
        parts.push({ geo: g, color: col.pipe ?? IRON2, y: yB, z: d.z + dz });
      }
    }
    if (d.valves) {
      // the steam dome carries the safety valves and the whistle on some engines
      for (const kx of [-0.1, 0.1]) parts.push({ geo: C(0.045, 0.2, 8), color: col.trim, x: kx, y: yTop + h + r * k - 0.08, z: d.z - 0.05 });
    }
  });
  const zBell = o.bellZ != null ? o.bellZ : zStack - 0.9;
  if (!SH && o.bell !== false) {
    // the bell in its yoke: a real bell shape (waist, flared mouth), swung from a cradle
    turned(parts, [[0.19, 0], [0.165, 0.03], [0.12, 0.1], [0.1, 0.2], [0.085, 0.26], [0.04, 0.3], [0.0001, 0.31]], col.trim, yTop + 0.16, zBell, 16);
    parts.push({ geo: C(0.025, 0.08, 6), color: col.trim, y: yTop + 0.5, z: zBell });
    parts.push({ geo: C(0.02, 0.2, 6), color: IRON2, y: yTop + 0.2, z: zBell });                       // clapper
    parts.push({ geo: B(0.03, 0.03, 0.3), color: IRON2, x: 0.25, y: yTop + 0.46, z: zBell - 0.13 });   // the arm the bell cord pulls
    for (const s of [-1, 1]) { strut(parts, [s * 0.3, yTop - 0.06, zBell], [s * 0.23, yTop + 0.46, zBell], 0.045, 0.045, IRON2); }
    parts.push({ geo: C(0.02, 0.5, 6), color: IRON2, y: yTop + 0.46, z: zBell, rz: Math.PI / 2 });
  }
  if (SH && o.casing) for (const k of [0, 0.16]) parts.push({ geo: CT(0.07, 0.025, 0.42, 10), color: col.trim, x: -(o.casing.w || 0.43) - 0.12 - k, y: yTop + 0.02 - k * 0.3, z: zSmoke - 1.4, rx: Math.PI / 2 });   // air horn
  const zWh = zCab + fbLen * 0.5, yUp = o.casing ? (o.casing.h || 0.23) - 0.12 : 0;                        // on top of the casing, where there is one
  parts.push({ geo: C(0.05, 0.3, 10), color: col.trim, x: 0.25, y: yTop + 0.22 + yUp, z: zWh });           // whistle
  for (const k of [-0.12, 0.12]) parts.push({ geo: C(0.06, 0.24, 10), color: col.trim, x: -0.15, y: yTop + 0.2 + yUp, z: zWh + k });   // safety valves
  parts.push({ geo: CT(0.065, 0.05, 0.1, 10), color: col.trim, x: 0.25, y: yTop + 0.4 + yUp, z: zWh });    // the whistle's bell
  parts.push({ geo: B(0.02, 0.02, 0.26), color: STEEL, x: 0.25, y: yTop + 0.3 + yUp, z: zWh - 0.12 });     // and its lever, toward the cab
  if (!SH && o.headlight !== 'box') {
    // turbo-generator for the lights, on the boiler just ahead of the cab, with its exhaust pipe
    parts.push({ geo: C(0.13, 0.34, 12), color: IRON2, x: -0.42, y: yTop + 0.06, z: zCab + 0.5, rz: Math.PI / 2 });
    parts.push({ geo: C(0.03, 0.4, 6), color: IRON2, x: -0.55, y: yTop + 0.28, z: zCab + 0.5 });
  }
  if (!SH) {
    for (const sx of [-1, 1]) {
      // feed-water pipe from the injector under the cab to the check valve on the boiler side, in copper
      const zChk = zSmoke - sbLen - 0.5, xp = sx * (rB + 0.3);
      parts.push({ geo: C(0.028, zChk - zCab + 0.3, 6), color: 0x9a5f3a, x: xp, y: yRun - 0.09, z: (zChk + zCab) / 2 - 0.15, rx: Math.PI / 2 });
      parts.push({ geo: C(0.028, rB * 0.5, 6), color: 0x9a5f3a, x: sx * (rB + 0.16), y: yRun + rB * 0.18, z: zChk, rz: sx * 0.6 });
      parts.push({ geo: C(0.07, 0.14, 10), color: col.trim, x: sx * (rB + 0.02), y: yB - 0.02, z: zChk, rz: Math.PI / 2 });        // check valve
      parts.push({ geo: C(0.08, 0.3, 10), color: col.trim, x: sx * (cabW - 0.25), y: yRun - 0.42, z: zCab + 0.1, rx: Math.PI / 2 });   // injector
      parts.push({ geo: C(0.025, 0.5, 6), color: 0x9a5f3a, x: sx * (cabW - 0.25), y: yRun - 0.66, z: zCab + 0.02 });              // its overflow pipe
    }
  }

  // --- handrails, running boards, air pump and tanks ---
  for (const s of [-1, 1]) {
    const zr0 = zCab + 0.1, zr1 = zSmoke - 0.2;
    if (!SH) {
      parts.push({ geo: C(0.022, zr1 - zr0, 6), color: STEEL, x: s * (rB + 0.07), y: yB + rB * 0.42, z: (zr0 + zr1) / 2, rx: Math.PI / 2 });
      for (let z = zr0 + 0.3; z < zr1; z += 1.1) parts.push({ geo: C(0.018, 0.1, 6), color: STEEL, x: s * (rB + 0.03), y: yB + rB * 0.42, z, rz: Math.PI / 2 });
    }
    if (!o.skirt) {
      parts.push({ geo: B(0.42, 0.05, zSmoke - zCab - 0.2), color: IRON2, x: s * (rB + 0.16), y: yRun, z: (zSmoke + zCab) / 2 - 0.1 });
      parts.push({ geo: C(0.17, 1.5, 12), color: IRON2, x: s * (rB + 0.1), y: yRun - 0.26, z: zCab + fbLen + 0.9, rx: Math.PI / 2 });   // air tank
    }
  }
  if (!SH && !o.frontPump) {
    parts.push({ geo: C(0.15, 0.62, 12), color: IRON2, x: -(rB + 0.2), y: yRun + 0.36, z: zSmoke - sbLen - 0.6 });                      // air pump (left side)
    parts.push({ geo: C(0.11, 0.3, 12), color: IRON2, x: -(rB + 0.2), y: yRun + 0.84, z: zSmoke - sbLen - 0.6 });
  }

  // --- streamlined casing (Daylight): a skirt along the running board in coloured bands ---
  if (o.skirt) {
    const z0 = zCabBack, z1 = zSmoke + 0.1, xs = cabW + 0.01, rc = SH ? 0.24 : 0;
    for (const [c, y0, y1] of o.skirt.bands) {
      const h = y1 - y0, y = (y0 + y1) / 2;
      for (const s of [-1, 1]) {
        parts.push({ geo: B(0.06, h, z1 - rc - z0), color: c, x: s * xs, y, z: (z0 + z1 - rc) / 2 });
        // with a smooth casing the skirt turns the corner and runs across the front, under the nose
        if (rc) parts.push({ geo: new THREE.CylinderGeometry(rc + 0.03, rc + 0.03, h, 10, 1, true, s > 0 ? 0 : -Math.PI / 2, Math.PI / 2), color: c, x: s * (xs - rc), y, z: z1 - rc });
      }
      if (rc) parts.push({ geo: B((xs - rc) * 2, h, 0.06), color: c, y, z: z1 });
    }
    for (const s of [-1, 1]) parts.push({ geo: B(cabW - rB + 0.05, 0.05, z1 - z0), color: o.skirt.top, x: s * (rB + cabW) / 2, y: o.skirt.bands[o.skirt.bands.length - 1][2], z: (z0 + z1) / 2 });
  }

  // a casing along the top of the boiler that hides the domes (streamlined engines)
  if (o.casing) {
    const cw = o.casing.w || 0.43, cy0 = yTop - 0.2, cy1 = yTop + (o.casing.h || 0.23), ySh = cy1 - 0.12, zc0 = zCab + 0.05, zc1 = zSmoke - 0.35;
    parts.push({ geo: sweepGeo([[-cw, cy0], [-cw, ySh], [-cw + 0.15, cy1], [cw - 0.15, cy1], [cw, ySh], [cw, cy0]], zc0, zc1, inside), color: col.roof });
    noseShell(parts, {
      rows: [[cy0, cw, 0.85], [(cy0 + ySh) / 2, cw, 0.8], [ySh, cw, 0.7], [(ySh + cy1) / 2, cw - 0.06, 0.6], [cy1, cw - 0.15, 0.48]].map(([y, w, L]) => ({ y, w, L, n: 2.4 })),
      cols: 20, zc: zc1, paint: () => col.roof, lid: col.roof,
    });
  }

  // --- cab ---
  const yFloor = rD * 2 - 0.1 > 1.5 ? 1.55 : rD * 2 + 0.2, yEave = yB + rB + 0.25, yRoof = yEave + 0.3;
  const winH = SH ? 0.52 : 0.62, winY = SH ? yEave - 0.5 : yEave - 0.55;
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.07, yEave - yFloor, cabLen), color: col.cab, x: s * cabW, y: (yEave + yFloor) / 2, z: (zCab + zCabBack) / 2 });
    for (const k of [-0.42, 0.42]) {
      const zw = (zCab + zCabBack) / 2 + k;
      parts.push({ geo: B(0.08, winH, 0.62), color: GLASS, x: s * (cabW + 0.005), y: winY, z: zw });
      if (!SH) {
        // the wooden sash round each pane, and the bar across it
        const sc = col.sash ?? 0x6a2a20, xs = s * (cabW + 0.03);
        for (const e of [-1, 1]) { parts.push({ geo: B(0.05, 0.05, 0.7), color: sc, x: xs, y: winY + e * (winH / 2), z: zw }); parts.push({ geo: B(0.05, winH + 0.05, 0.05), color: sc, x: xs, y: winY, z: zw + e * 0.33 }); }
        parts.push({ geo: B(0.045, 0.03, 0.62), color: sc, x: xs, y: winY + 0.02, z: zw });
      }
    }
    if (!SH) for (let k = 0; k < 7; k++) parts.push({ geo: B(0.02, 0.03, 0.03), color: col.cab, x: s * (cabW + 0.04), y: yFloor + 0.12, z: zCabBack + 0.15 + k * (cabLen - 0.3) / 6 });   // rivets along the bottom of the cab side
    if (!SH) parts.push({ geo: B(0.09, 0.05, cabLen * 0.86), color: col.trim, x: s * (cabW + 0.01), y: yEave - 0.9, z: (zCab + zCabBack) / 2 });     // sill beading
    parts.push({ geo: B(0.5, 0.56, 0.07), color: GLASS, x: s * (rB * 0.5 + cabW * 0.5), y: yEave - 0.5, z: zCab + 0.005 });                 // front spectacle
    parts.push({ geo: B(0.4, 0.04, 0.5), color: STEEL, x: s * (cabW - 0.2), y: yFloor - 0.35, z: zCabBack + 0.3 });                         // cab steps
    parts.push({ geo: B(0.4, 0.04, 0.5), color: STEEL, x: s * (cabW - 0.2), y: yFloor - 0.7, z: zCabBack + 0.3 });
  }
  if (SH) for (const [c, y0, y1] of SH.bands) {
    // the stripes carry on along the cab below its windows (the cab's own colour is the stripe the windows sit in)
    const a = Math.max(y0, yFloor), b = y1;
    if (b > winY - winH / 2 + 0.001 || b - a < 0.01) continue;
    for (const s of [-1, 1]) parts.push({ geo: B(0.02, b - a, cabLen), color: c, x: s * (cabW + 0.04), y: (a + b) / 2, z: (zCab + zCabBack) / 2 });
  }
  parts.push({ geo: B(cabW * 2, yEave - yFloor, 0.07), color: col.cab, y: (yEave + yFloor) / 2, z: zCab });                                  // front wall
  parts.push({ geo: B(cabW * 2, 0.08, cabLen), color: IRON2, y: yFloor, z: (zCab + zCabBack) / 2 });                                         // floor
  parts.push({ geo: B(1.5, 0.03, 0.75), color: 0x3a3c40, y: yFloor + 0.03, z: zCabBack - 0.36, rx: -0.03 });                                  // fall plate across to the tender
  parts.push({ geo: B(1.3, 1.02, 0.3), color: IRON, y: yFloor + 0.55, z: zCab - 0.2 });        // low enough to see over from the footplate                                                        // backhead
  {
    // an arched roof, overhanging the sides a little and the back a good deal (it shelters the gap to the tender)
    const arc = [], hwR = cabW + 0.16;
    for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; arc.push([hwR * Math.cos(a), yEave + (yRoof - yEave) * Math.pow(Math.sin(a), 0.75)]); }
    const lower = arc.map(([x, y]) => [x * 0.985, y - 0.05]).reverse();
    const zr0 = zCabBack - (o.roofBack ?? 0.5), zr1 = zCab + 0.14;
    parts.push({ geo: sweepGeo(arc, zr0, zr1, inside), color: col.roof });
    parts.push({ geo: sweepGeo(lower, zr0, zr1, new THREE.Vector3(0, yRoof + 9, 0)), color: col.roofIn ?? 0x4a3a2a });   // the wood lining underneath
    for (const s of [-1, 1]) parts.push({ geo: B(0.05, 0.05, cabLen + 0.6), color: col.roof, x: s * hwR, y: yEave - 0.01, z: (zCab + zCabBack) / 2 - 0.18 });   // gutter
  }
  parts.push({ geo: B(0.6, 0.06, 0.6), color: col.roof, y: yRoof + 0.02, z: (zCab + zCabBack) / 2 });                                        // roof vent
  {
    // in the cab, seen through the windows and from the tender: fire door with the fire showing round it, gauges,
    // the throttle, water glass, the two seats, and grab rails by the doorway
    const zb = zCab - 0.36;
    parts.push({ geo: C(0.2, 0.05, 16), color: IRON2, y: yFloor + 0.42, z: zb, rx: Math.PI / 2 });
    parts.push({ geo: B(0.32, 0.03, 0.02), color: 0xfff2bf, y: yFloor + 0.24, z: zb - 0.005 });
    parts.push({ geo: B(0.03, 0.26, 0.02), color: 0xfff2bf, x: 0.18, y: yFloor + 0.42, z: zb - 0.005 });
    for (const [gx, gy] of [[-0.3, 0.86], [0.02, 0.92], [0.34, 0.86]]) {
      parts.push({ geo: C(0.07, 0.04, 14), color: col.trim, x: gx, y: yFloor + gy, z: zb - 0.01, rx: Math.PI / 2 });
      parts.push({ geo: C(0.054, 0.045, 14), color: 0xe8e4d6, x: gx, y: yFloor + gy, z: zb - 0.012, rx: Math.PI / 2 });
    }
    parts.push({ geo: B(0.6, 0.04, 0.05), color: STEEL, x: 0.3, y: yFloor + 0.68, z: zb - 0.08, rz: 0.2 });                      // throttle lever
    parts.push({ geo: C(0.02, 0.26, 6), color: 0xcfe6f2, x: -0.52, y: yFloor + 0.7, z: zb - 0.03 });                                // water glass
    parts.push({ geo: C(0.03, 0.5, 6), color: col.trim, x: 0.58, y: yFloor + 0.6, z: zb - 0.12 });                               // brake stand
    for (const sx of [-1, 1]) {
      parts.push({ geo: B(0.42, 0.1, 0.42), color: 0x5a3324, x: sx * (cabW - 0.3), y: yFloor + 0.55, z: zCabBack + 0.55 });
      parts.push({ geo: B(0.34, 0.5, 0.1), color: IRON2, x: sx * (cabW - 0.3), y: yFloor + 0.28, z: zCabBack + 0.55 });
      parts.push({ geo: C(0.02, 1.2, 6), color: STEEL, x: sx * (cabW + 0.05), y: yFloor + 0.7, z: zCabBack - 0.02 });             // grab rail at the doorway
      parts.push({ geo: B(0.1, 0.03, 0.5), color: 0x5a3324, x: sx * (cabW + 0.04), y: winY - winH / 2 - 0.02, z: (zCab + zCabBack) / 2 + 0.42 });   // arm rest on the window sill
    }
  }

  // --- cylinders, guides, wheels, rods (one driver set, or two for an articulated engine) ---
  for (const set of sets) {
    const r = set.r, crank = set.crank || r * 0.46, zF = Math.max(...set.zs), zB = Math.min(...set.zs);
    const lc = set.lc || 1.25;
    const zCyl = set.zCyl != null ? set.zCyl : zF + r + 0.425 + lc / 2;
    const yCyl = r + 0.02, rc = set.rc || 0.33;
    const mainZ = set.zs[set.main != null ? set.main : Math.min(1, set.zs.length - 1)];
    const mainWheels = {};
    // outside frames (the Rio Grande's narrow-gauge engines): the wheels are inside the frame plates and the
    // cranks and counterweights turn on the axle ends outside them; everything on the outside sits further out
    const OF = o.outsideFrame ? 0.17 : 0;
    // the cylinder saddle: one casting from the cylinders up to the smokebox (or the boiler, for a rear engine)
    {
      const yS0 = yCyl - 0.12, yS1 = yB - Math.sqrt(Math.max(0.05, rB * rB - 0.55 * 0.55)) + 0.06;
      parts.push({ geo: B(1.5 + OF * 2, 0.34, lc * 0.92), color: IRON, y: yCyl + 0.1, z: zCyl });
      if (yS1 > yS0 + 0.2) {
        const sd = new THREE.Shape();
        sd.moveTo(-0.72 - OF, yS0); sd.lineTo(0.72 + OF, yS0); sd.lineTo(0.72 + OF, yS0 + 0.36); sd.quadraticCurveTo(0.5, (yS0 + yS1) / 2, 0.6, yS1); sd.lineTo(-0.6, yS1); sd.quadraticCurveTo(-0.5, (yS0 + yS1) / 2, -0.72 - OF, yS0 + 0.36); sd.closePath();
        const g = new THREE.ExtrudeGeometry(sd, { depth: lc * 0.72, bevelEnabled: false, curveSegments: 6 });
        g.translate(0, 0, -lc * 0.36);
        parts.push({ geo: g, color: IRON, z: zCyl });
      }
    }
    if (OF) {
      const zf0 = zB - r - 0.35, zf1 = zCyl - lc / 2;
      for (const side of [-1, 1]) {
        const xf = side * (GAUGE + 0.14);
        parts.push({ geo: B(0.07, 0.46, zf1 - zf0), color: IRON, x: xf, y: r + 0.12, z: (zf0 + zf1) / 2 });               // frame plate
        parts.push({ geo: B(0.05, 0.1, zf1 - zf0), color: IRON, x: xf + side * 0.02, y: r - 0.26, z: (zf0 + zf1) / 2 });   // lower rail
        for (const z of set.zs) {
          parts.push({ geo: B(0.12, 0.44, 0.4), color: IRON2, x: xf + side * 0.03, y: r + 0.02, z });                       // journal box and pedestal
          parts.push({ geo: B(0.07, 0.07, 0.9), color: 0x33312f, x: xf + side * 0.02, y: r + 0.42, z });                    // leaf spring over the box
          parts.push({ geo: B(0.07, 0.05, 0.6), color: 0x33312f, x: xf + side * 0.02, y: r + 0.48, z });
        }
        for (let k = 0; k + 1 < set.zs.length; k++) parts.push({ geo: B(0.08, 0.08, 0.22), color: IRON2, x: xf + side * 0.02, y: r + 0.38, z: (set.zs[k] + set.zs[k + 1]) / 2 });   // equaliser fulcrums
      }
    }
    for (const side of [-1, 1]) {
      const x = side * (GAUGE + 0.3 + OF);
      parts.push({ geo: C(rc, lc, 18), color: col.boiler, x, y: yCyl, z: zCyl, rx: Math.PI / 2 });
      for (const e of [-1, 1]) { parts.push({ geo: C(rc + 0.03, 0.06, 18), color: 0x3d4045, x, y: yCyl, z: zCyl + e * lc / 2, rx: Math.PI / 2 }); if (e > 0) parts.push({ geo: C(rc * 0.45, 0.05, 14), color: 0x6c7076, x, y: yCyl, z: zCyl + lc / 2 + 0.03, rx: Math.PI / 2 }); }
      parts.push({ geo: C(0.19, lc * 0.95, 14), color: col.boiler, x: side * (GAUGE + 0.2 + OF), y: yCyl + rc + 0.14, z: zCyl, rx: Math.PI / 2 });     // valve chest
      for (const e of [-1, 1]) parts.push({ geo: C(0.2, 0.05, 14), color: 0x3d4045, x: side * (GAUGE + 0.2 + OF), y: yCyl + rc + 0.14, z: zCyl + e * lc * 0.475, rx: Math.PI / 2 });
      // outside steam pipe from the smokebox down to the valve chest, in its lagging
      strut(parts, [side * (GAUGE + 0.2 + OF), yCyl + rc + 0.2, zCyl], [side * Math.min(rB * 0.96, GAUGE + 0.12), Math.max(yCyl + rc + 0.5, yB - rB * 0.28), zCyl], 0.11, null, col.boiler);
      // crosshead guides and the hanger that holds them
      const zG0 = zCyl - lc / 2 - 1.15, zG1 = zCyl - lc / 2 - 0.05;
      for (const k of [-0.13, 0.13]) parts.push({ geo: B(0.07, 0.05, zG1 - zG0), color: STEEL, x, y: yCyl + k, z: (zG0 + zG1) / 2 });
      parts.push({ geo: B(0.08, 0.7, 0.08), color: IRON2, x: x - side * 0.05, y: yCyl + 0.4, z: zG0 + 0.05 });
      if (o.gear === false) {
        // engines without outside valve gear: just the valve rod from the rocker to the chest
        parts.push({ geo: B(0.04, 0.05, zCyl - zG0 + 0.2), color: STEEL, x: x + side * 0.02, y: yCyl + rc + 0.16, z: (zCyl + zG0) / 2 - 0.25 });
      }

      // drivers: quartered, so the two sides start a quarter turn apart
      const phase = side > 0 ? 0 : Math.PI / 2;
      for (const z of set.zs) {
        const w = new THREE.Mesh(OF ? spokedWheel(r) : driverWheel(r, crank, side, set.style), wheelMat);
        if (OF) { const oc = new THREE.Mesh(outsideCrank(r, crank, side), wheelMat); oc.position.x = side * 0.28; oc.castShadow = true; w.add(oc); }
        if (z === mainZ) mainWheels[side] = w;
        w.position.set(side * GAUGE, r, z);
        w.rotation.x = phase;
        w.castShadow = true;
        if (o.tyres) w.add(wheelTrim(r, side, set.style === 'boxpok'));
        group.add(w);
        wheels.push({ mesh: w, r });
      }
      // coupling rod, pinned to every driver
      const span = zF - zB;
      const cr = [{ geo: B(0.06, 0.12, span + 0.26), color: 0xffffff }];
      for (const z of set.zs) cr.push({ geo: C(0.1, 0.08, 12), color: 0xffffff, z: z - (zF + zB) / 2, rz: Math.PI / 2 });
      const rod = new THREE.Mesh(mergeParts(cr), ROD_MAT);
      rod.position.set(side * (GAUGE + 0.2 + OF * 1.25), r, (zF + zB) / 2);
      rod.castShadow = true;
      group.add(rod);
      rods.push({ mesh: rod, baseY: r, baseZ: (zF + zB) / 2, phase, crank, r, sync: true });
      // main rod: crank pin to crosshead; the crosshead and piston rod slide with it
      const len = zG0 + 0.55 - mainZ;
      const mr = new THREE.Mesh(mergeParts([{ geo: B(0.06, 0.13, len), color: 0xffffff }, { geo: C(0.11, 0.08, 12), color: 0xffffff, z: -len / 2, rz: Math.PI / 2 }]), ROD_MAT);
      mr.position.set(side * (GAUGE + 0.29 + OF * 1.25), r, mainZ + len / 2);
      mr.castShadow = true;
      group.add(mr);
      const cross = new THREE.Mesh(mergeParts([
        { geo: B(0.14, 0.2, 0.3), color: 0xffffff },
        { geo: B(0.05, 0.34, 0.08), color: 0xffffff, x: side * 0.12, y: -0.17 },       // drop arm for the union link
        { geo: C(0.035, 1.3, 8), color: 0xffffff, z: 0.75, rx: Math.PI / 2 },
      ]), ROD_MAT);
      cross.position.set(side * (GAUGE + 0.3 + OF), yCyl, mainZ + len);
      group.add(cross);
      rods.push({ mesh: mr, baseY: r, baseZ: mainZ, phase, crank, r, sync: true, main: { len, y: yCyl, cross } });
      if (o.gear !== false) addValveGear(group, rods, parts, { side, r, crank, phase, mainZ, mainWheel: mainWheels[side], cross, yCyl, rc, lc, zCyl, zG0, yRun, OF });
      // cylinder drain cocks, and a sand pipe down to the rail ahead of the main driver
      for (const k of [-0.4, 0.4]) parts.push({ geo: C(0.02, 0.16, 6), color: col.trim, x, y: yCyl - rc - 0.06, z: zCyl + k });
      if (!o.skirt) parts.push({ geo: C(0.022, yRun - 0.2, 6), color: IRON2, x: side * (GAUGE - 0.02), y: yRun / 2 + 0.1, z: mainZ + r + 0.1, rx: -0.12 });
    }
    // brake shoes and sand pipes between the drivers
    for (const z of set.zs) for (const side of [-1, 1]) parts.push({ geo: B(0.1, 0.3, 0.1), color: IRON2, x: side * GAUGE, y: r * 0.9, z: z - r - 0.07, rx: 0.3 });
  }
  // lead and trailing wheels
  for (const t of [o.lead, o.trail]) {
    if (!t) continue;
    for (const z of t.zs) {
      for (const side of [-1, 1]) {
        const w = new THREE.Mesh(sets[0].style === 'boxpok' || t.disc ? plainWheel(t.r) : spokedWheel(t.r), wheelMat);
        w.position.set(side * GAUGE, t.r, z);
        w.castShadow = true;
        if (o.tyres) w.add(wheelTrim(t.r, side, false));
        group.add(w);
        wheels.push({ mesh: w, r: t.r });
      }
      parts.push({ geo: C(0.06, GAUGE * 2, 8), color: IRON2, y: t.r, z, rz: Math.PI / 2 });
    }
    const zm = (Math.max(...t.zs) + Math.min(...t.zs)) / 2, span = Math.max(...t.zs) - Math.min(...t.zs);
    parts.push({ geo: B(GAUGE * 2 - 0.3, 0.14, Math.max(0.7, span + 0.7)), color: IRON2, y: t.r + 0.16, z: zm });
    if (t === o.trail) {
      // trailing truck: an outside frame each side carrying the journal boxes under the firebox, with its springs
      for (const side of [-1, 1]) {
        const xt = side * (GAUGE + 0.17);
        strut(parts, [xt, t.r + 0.2, Math.min(...t.zs) - 0.5], [xt, t.r + 0.2, Math.max(...t.zs) + 0.45], 0.08, 0.16, IRON);
        strut(parts, [xt, t.r + 0.2, Math.max(...t.zs) + 0.45], [side * (GAUGE - 0.1), t.r + 0.34, Math.max(...t.zs) + 1.3], 0.08, 0.14, IRON);
        for (const z of t.zs) { parts.push({ geo: B(0.16, 0.3, 0.3), color: IRON2, x: xt + side * 0.02, y: t.r, z }); parts.push({ geo: B(0.08, 0.06, 0.7), color: 0x33312f, x: xt, y: t.r + 0.33, z }); }
      }
    } else {
      // pilot truck: the frame between the wheels and its centre pin
      for (const side of [-1, 1]) parts.push({ geo: B(0.06, 0.12, span + 0.5), color: IRON, x: side * (GAUGE - 0.14), y: t.r + 0.05, z: zm });
      parts.push({ geo: C(0.12, 0.3, 10), color: IRON2, y: t.r + 0.3, z: zm });
    }
  }
  for (const set of sets) for (const z of set.zs) parts.push({ geo: C(0.08, GAUGE * 2, 8), color: IRON2, y: set.r, z, rz: Math.PI / 2 });

  // --- front: pilot beam, pilot, steps, coupler ---
  let pilotShell = null;
  const zBeam = zSmoke + (o.frontOverhang != null ? o.frontOverhang : 0.75);
  const EU = o.euro;
  if (o.pilot !== 'apron') {
    parts.push({ geo: B(2.5, EU ? 0.42 : 0.3, 0.2), color: EU ? (EU.beam ?? 0xa3231c) : o.pilot === 'cow' ? col.cab : IRON, y: EU ? 1.06 : 1.02, z: zBeam });
    parts.push({ geo: B(1.9, 0.05, zBeam - zSmoke + 0.1), color: IRON2, y: 1.2, z: (zBeam + zSmoke) / 2 });
  }
  if (o.pilot === 'cow') {
    // a real wedge pilot: slats from the beam down to a V-shaped bottom rail that comes to a point out in front
    const pc = col.pilot ?? col.cab, hwP = 1.16, yT = 0.9, yL = 0.19, zP = zBeam + 0.1, reach = o.pilotReach || 0.95, N = 9;
    const top = (t) => [t * hwP, yT, zP + 0.14 * (1 - Math.abs(t))], bot = (t) => [t * hwP * 0.97, yL, zP + 0.1 + (reach - 0.1) * (1 - Math.abs(t))];
    for (let i = -N; i <= N; i++) strut(parts, top(i / N), bot(i / N), 0.05, 0.035, pc);
    for (const sx of [-1, 1]) {
      strut(parts, bot(sx), bot(0), 0.07, 0.09, pc);                                  // bottom rail
      strut(parts, top(sx), top(0), 0.06, 0.1, pc);                                   // top rail under the beam
      strut(parts, [sx * hwP * 0.97, yL, zP + 0.1], [sx * 1.0, 0.86, zBeam - 0.5], 0.05, 0.05, IRON2);   // stay back to the frame
    }
    strut(parts, [0, yL - 0.02, zP + reach + 0.02], [0, yT - 0.2, zP + 0.22], 0.09, 0.07, pc);          // the nose post
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) parts.push({ geo: B(0.34, 0.04, 0.26), color: STEEL, x: s * 1.02, y: 0.86 - i * 0.3, z: zBeam - 0.3 });   // steps up to the deck
  } else if (o.pilot === 'apron') {
    // streamlined engines: a smooth rounded plough right across the front, a flat deck on top of it under the nose
    const P = o.pilotPaint || {}, yD = o.skirt ? o.skirt.bands[0][1] : 1.45, hw = cabW + 0.04, zP = zSmoke + 0.1, yLow = 0.3;
    const reach = zBeam + 0.1 - zP, face = (y) => { for (const [c, y0, y1] of P.bands || []) if (y >= y0 && y < y1) return c; return P.face ?? IRON; };
    const pys = [...new Set([yLow, ...(P.bands || []).flatMap(([, y0, y1]) => [y0, y1]), yD])].filter((y) => y >= yLow && y <= yD).sort((a, b) => a - b);
    const rowsP = [];
    for (let i = 0; i + 1 < pys.length; i++) { const n = Math.max(1, Math.ceil((pys[i + 1] - pys[i]) / 0.16)); for (let k = 0; k < n; k++) rowsP.push(pys[i] + (pys[i + 1] - pys[i]) * k / n); }
    rowsP.push(yD);
    pilotShell = noseShell(parts, {
      rows: rowsP.map((y) => { const f = (yD - y) / (yD - yLow); return { y, w: hw - 0.14 * f, L: reach + 0.4 * f, n: 2.8 }; }),
      cols: 28, zc: zP, paint: (y) => face(y), lid: P.deck ?? IRON,
    });
    parts.push({ geo: B(hw * 2 - 0.3, yD - 0.45, 0.06), color: IRON, y: (yD + 0.45) / 2, z: zP + 0.03 });      // closes the back of it
  } else if (EU) {
    // no pilot: guard irons ahead of the leading wheels, lamps on the beam, smoke deflectors beside the smokebox
    for (const sx of [-1, 1]) parts.push({ geo: B(0.06, 0.75, 0.1), color: IRON, x: sx * GAUGE, y: 0.5, z: zBeam - 0.12, rx: -0.2 });
    for (const [lx, ly] of EU.lamps || []) markerLampParts(parts, lx, ly, zBeam + 0.16, 1, 0xfff2bf, IRON);
    if (EU.deflectors) {
      const D = EU.deflectors, zd = zSmoke - (D.len || 1.6) / 2 + 0.25;
      for (const sx of [-1, 1]) {
        parts.push({ geo: B(0.04, D.h, D.len || 1.6), color: col.boiler, x: sx * (rB + 0.36), y: yRun + D.h / 2, z: zd });
        parts.push({ geo: B(0.04, 0.3, D.len || 1.6), color: col.boiler, x: sx * (rB + 0.29), y: yRun + D.h + 0.12, z: zd, rz: sx * 0.5 });
        for (const k of [-0.5, 0.5]) parts.push({ geo: B(0.34, 0.03, 0.03), color: IRON2, x: sx * (rB + 0.18), y: yRun + D.h * 0.8, z: zd + k });   // stays to the smokebox
      }
    }
  } else {
    const sh = new THREE.Shape();
    sh.moveTo(-1.22, 0); sh.lineTo(1.22, 0); sh.lineTo(0.95, -0.66); sh.lineTo(-0.95, -0.66); sh.closePath();
    parts.push({ geo: new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }), color: IRON, y: 0.9, z: zBeam + 0.1, rx: -0.5 });
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) parts.push({ geo: B(0.4, 0.04, 0.3), color: STEEL, x: s * 1.0, y: 0.9 - i * 0.3, z: zBeam - 0.25 });
  }
  if (pilotShell) {
    // the coupler sits in a dark pocket in the smooth pilot, with nothing else hung on the front
    const zc = pilotShell.zAt(0.92);
    parts.push({ geo: B(0.62, 0.4, 0.1), color: 0x0c0d0f, y: 0.92, z: zc - 0.02 });
    parts.push({ geo: B(0.2, 0.2, 0.3), color: IRON2, y: 0.92, z: zc + 0.12 });
    parts.push({ geo: B(0.3, 0.26, 0.16), color: IRON, y: 0.92, z: zc + 0.3 });
    parts.push({ geo: B(0.1, 0.26, 0.12), color: IRON2, x: 0.13, y: 0.92, z: zc + 0.4 });
  } else if (EU) { bufferParts(parts, zBeam + 0.1, 1, { y: 1.06 }); screwCouplingParts(parts, zBeam + 0.1, 1, { y: 1.02 }); }
  else couplerParts(parts, zBeam + 0.1, 1, { y: 0.92 });
  couplerParts(parts, zCabBack - 0.42, -1, { y: 0.92 });

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  for (const f of noseFaces) {
    const m = litBoard(o.number || '', f.w, f.h);
    m.position.set(f.x, f.y, f.z);
    m.rotation.y = f.yaw;
    group.add(m);
  }
  if (o.number && !SH) {
    const n = label(o.number, o.plate === 'rect' ? '#16171a' : '#e9c865', o.plate === 'rect' ? 0.32 : 0.29, o.plate === 'rect' ? 0.12 : 0.11);
    n.position.set(0, plateY, plateZ + 0.006);
    group.add(n);
  }
  if (o.number) {
    for (const s of [-1, 1]) {
      const n = label(o.number, o.numberColor || '#d9b23c', 0.9, 0.34);
      n.position.set(s * (cabW + 0.06), o.numberY ?? yEave - 1.2, (zCab + zCabBack) / 2);
      n.rotation.y = s * Math.PI / 2;
      group.add(n);
    }
  }
  return {
    group, wheels, rods, length: o.length, bogieSpacing: o.bogieSpacing, topY: yRoof,
    stack: new THREE.Vector3(0, yTop + (o.stack === 'balloon' ? 1.5 : 0.7), zStack), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, yFloor + 1.45, (zCab + zCabBack) / 2),
  };
}

// o = { length, bogieSpacing, color, stripe: [color, y0, y1] or bands [[c, y0, y1], …], height, number, numberColor, load: 'coal' | 'oil' | 'wood', axles: 2 | 3 }
export function buildSteamTender(o) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  const L = o.length, z0 = -L / 2 + 0.35, z1 = L / 2 - 0.35, HW = o.halfW || 1.28;
  const yTop = o.height || 3.0, color = o.color ?? IRON, top = o.top ?? mix(color, 0x000000, 0.25);
  const banded = !!(o.bands || o.stripe), rc = banded ? 0.03 : 0.14;
  parts.push({ geo: B(HW * 2 - 0.1, 0.3, L - 0.5), color: IRON, y: 1.02 });                                  // frame
  for (const s of [-1, 1]) parts.push({ geo: B(0.1, 0.24, L - 0.6), color: IRON, x: s * (HW - 0.12), y: 0.98 });   // side sills
  for (const e of [-1, 1]) parts.push({ geo: B(HW * 2, 0.34, 0.16), color: IRON, y: 1.0, z: e * (L / 2 - 0.3) });   // end beams
  if (o.roundTop) {
    // a tank whose sides roll over into the top in a big radius (the last big tenders)
    const R = 0.5, prof = [[-HW, 1.17], [-HW, yTop - R]];
    for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; prof.push([-HW + R - R * Math.cos(a), yTop - R + R * Math.sin(a)]); }
    for (let i = 5; i >= 0; i--) { const a = i / 6 * Math.PI / 2; prof.push([HW - R + R * Math.cos(a), yTop - R + R * Math.sin(a)]); }
    prof.push([HW, 1.17]);
    parts.push({ geo: sweepGeo(prof, z0, z1, new THREE.Vector3(0, 2, 0)), color });
    const cap = new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x, y)));
    parts.push({ geo: new THREE.ShapeGeometry(cap), color, z: z1 });
    parts.push({ geo: new THREE.ShapeGeometry(cap), color, z: z0, ry: Math.PI });
  } else {
    // the tank: upright sides with rounded corners (a plain box when it carries painted bands)
    const sh = new THREE.Shape();
    const a = HW, zl = (z1 - z0) / 2;
    sh.moveTo(-a + rc, -zl); sh.lineTo(a - rc, -zl); sh.quadraticCurveTo(a, -zl, a, -zl + rc); sh.lineTo(a, zl - rc); sh.quadraticCurveTo(a, zl, a - rc, zl);
    sh.lineTo(-a + rc, zl); sh.quadraticCurveTo(-a, zl, -a, zl - rc); sh.lineTo(-a, -zl + rc); sh.quadraticCurveTo(-a, -zl, -a + rc, -zl);
    const g = new THREE.ExtrudeGeometry(sh, { depth: yTop - 1.17, bevelEnabled: false, curveSegments: 5 });
    g.rotateX(-Math.PI / 2);                                   // shape y -> -z, depth -> +y
    parts.push({ geo: g, color, y: 1.17, z: (z0 + z1) / 2 });
  }
  const bz0 = z1 - (z1 - z0) * 0.6, bz1 = z1 - 0.12;           // the fuel space: the front six tenths
  for (const s of [-1, 1]) {
    for (const [c, y0, y1] of o.bands || (o.stripe ? [o.stripe] : [])) parts.push({ geo: B(0.02, y1 - y0, z1 - z0 + 0.04), color: c, x: s * (HW + 0.012), y: (y0 + y1) / 2, z: (z0 + z1) / 2 });
    for (let i = 0; i < 3; i++) parts.push({ geo: B(0.4, 0.04, 0.4), color: STEEL, x: s * (HW - 0.2), y: 1.0 - i * 0.26, z: z1 - 0.25 });       // steps at the front
    if (!banded) {
      // beading along the top and bottom of the tank, and the seams between its plates
      for (const y of [1.2, yTop - 0.03]) parts.push({ geo: C(0.022, z1 - z0 - rc * 2, 5), color, x: s * (HW + 0.004), y, z: (z0 + z1) / 2, rx: Math.PI / 2 });
      const nS = Math.max(2, Math.round((z1 - z0) / 1.5));
      for (let k = 1; k < nS; k++) parts.push({ geo: B(0.014, yTop - 1.25, 0.05), color, x: s * (HW + 0.004), y: (yTop + 1.2) / 2, z: z0 + (z1 - z0) * k / nS });
      for (let k = 0; k < Math.round((z1 - z0) / 0.24); k++) parts.push({ geo: B(0.016, 0.028, 0.028), color, x: s * (HW + 0.006), y: 1.3, z: z0 + 0.2 + k * 0.24 });   // rivets along the bottom
    }
  }
  // a banded tender carries its bands round the back; the end that faces the cab is dark
  if (o.bands) {
    for (const [c, y0, y1] of o.bands) parts.push({ geo: B(HW * 2 + 0.04, y1 - y0, 0.02), color: c, y: (y0 + y1) / 2, z: z0 - 0.012 });
    parts.push({ geo: B(HW * 2 + 0.02, yTop - 1.17, 0.02), color: o.top ?? IRON, y: (yTop + 1.17) / 2, z: z1 + 0.012 });
  }
  // the load
  if (o.load === 'oil') {
    // an oil bunker: a low tank on top with a filler dome, a walkway and a hand rail
    parts.push({ geo: B(HW * 2 - 0.3, 0.3, bz1 - bz0), color: top, y: yTop + 0.12, z: (bz0 + bz1) / 2 });
    turned(parts, [[0.3, 0], [0.3, 0.12], [0.2, 0.2], [0.0001, 0.22]], STEEL, yTop + 0.27, (bz0 + bz1) / 2, 16);
    parts.push({ geo: C(0.03, 0.5, 6), color: STEEL, x: 0.5, y: yTop + 0.5, z: (bz0 + bz1) / 2 + 0.6 });      // vent pipe
  } else {
    // the bunker: boards (a flared collar) round three sides, a slope sheet at the back, and the heap
    const hc = o.collar ?? (o.roundTop ? 0.16 : 0.36);
    if (!o.roundTop) for (const s of [-1, 1]) strutFlat(parts, [s * (HW - 0.03), yTop - 0.02, (bz0 + bz1) / 2], [s * (HW + 0.07), yTop + hc, (bz0 + bz1) / 2], bz1 - bz0, 0.05, top);
    parts.push({ geo: B(HW * 2 + 0.1, hc * 0.9, 0.05), color: top, y: yTop + hc * 0.45, z: bz0, rx: 0.25 });
    let seed = 3;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const wood = o.load === 'wood';
    if (wood) {
      parts.push({ geo: B(HW * 2 - 0.2, 0.3, bz1 - bz0), color: 0x6a4a30, y: yTop + 0.02, z: (bz0 + bz1) / 2 });
      // split cordwood stacked crossways in rows
      const rows = Math.floor((bz1 - bz0 - 0.2) / 0.24);
      for (let r = 0; r < rows; r++) for (let lay = 0; lay < 3; lay++) {
        if (lay === 2 && (r < 1 || r > rows - 2)) continue;
        parts.push({ geo: C(0.1 + rnd() * 0.03, HW * 2 - 0.35 - rnd() * 0.3, 7), color: [0x7a5636, 0x6a4a30, 0x8a6240, 0x5a3f2a][Math.floor(rnd() * 4)], x: (rnd() - 0.5) * 0.12, y: yTop + 0.16 + lay * 0.19, z: bz0 + 0.24 + r * 0.24 + (lay % 2) * 0.12, rz: Math.PI / 2, ry: (rnd() - 0.5) * 0.08 });
      }
    } else {
      // coal: a faceted heap, highest toward the front, with loose lumps on it
      const nx = 7, nz = 11, W = HW * 2 - (o.roundTop ? 0.9 : 0.16), Dz = bz1 - bz0 - 0.1, H = [];
      for (let i = 0; i <= nx; i++) { H.push([]); for (let k = 0; k <= nz; k++) {
        const u = i / nx, v = k / nz, edge = Math.min(1, Math.sin(u * Math.PI) * 1.5) * Math.min(1, v * 4) * Math.min(1, (1 - v) * 6);
        H[i].push(yTop + 0.06 + edge * (0.2 + 0.22 * v + rnd() * 0.16));
      } }
      const pos = [];
      const P = (i, k) => [-W / 2 + W * i / nx, H[i][k], bz0 + 0.05 + Dz * k / nz];
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const a = P(i, k), b = P(i + 1, k), c = P(i + 1, k + 1), d = P(i, k + 1); pos.push(...a, ...d, ...b, ...b, ...d, ...c); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      parts.push({ geo: g, color: 0x121315 });
      for (let i = 0; i < 16; i++) { const u = 0.15 + rnd() * 0.7, v = 0.12 + rnd() * 0.76; parts.push({ geo: new THREE.DodecahedronGeometry(0.09 + rnd() * 0.07, 0), color: [0x17181a, 0x1f2023, 0x0e0f10][i % 3], x: -W / 2 + W * u, y: yTop + 0.3 + 0.22 * v + rnd() * 0.08, z: bz0 + 0.05 + Dz * v, ry: rnd() * 3 }); }
    }
  }
  // the front: a bulkhead with the coal gate, and a locker each side
  parts.push({ geo: B(HW * 2 - 0.9, 0.5, 0.05), color: top, y: yTop - 0.2, z: z1 + 0.01 });
  for (let k = 0; k < 3; k++) parts.push({ geo: B(0.9, 0.2, 0.04), color: 0x4a3a2a, y: 1.5 + k * 0.24, z: z1 + 0.03 });      // coal boards
  for (const s of [-1, 1]) parts.push({ geo: B(0.5, 0.9, 0.3), color, x: s * (HW - 0.3), y: 1.62, z: z1 + 0.14 });
  // water hatch and deck at the back, ladder, back-up lamp
  turned(parts, [[0.32, 0], [0.32, 0.1], [0.28, 0.14], [0.0001, 0.15]], top, yTop, z0 + 0.9, 16);
  if (o.top != null) parts.push({ geo: B(HW * 2 - rc, 0.04, z1 - z0 - rc), color: o.top, y: yTop, z: (z0 + z1) / 2 });   // a dark deck on top
  for (const k of [-0.2, 0.2]) parts.push({ geo: B(0.03, yTop - 1.2, 0.03), color: STEEL, x: 0.7 + k, y: (yTop + 1.2) / 2, z: z0 - 0.03 });
  for (let y = 1.4; y < yTop; y += 0.32) parts.push({ geo: B(0.42, 0.03, 0.03), color: STEEL, x: 0.7, y, z: z0 - 0.03 });
  parts.push({ geo: C(0.13, 0.14, 14), color: IRON, y: yTop - 0.3, z: z0 - 0.08, rx: Math.PI / 2 });
  parts.push({ geo: C(0.1, 0.04, 14), color: LAMP, y: yTop - 0.3, z: z0 - 0.16, rx: Math.PI / 2 });
  couplerParts(parts, L / 2 - 0.3, 1, { y: 0.92 });
  couplerParts(parts, -L / 2 + 0.3, -1, { y: 0.92 });
  if (o.buffers) bufferParts(parts, z0 - 0.02, -1, { y: 1.06, reach: 0.42 });
  brakeGearParts(parts, { y: 0.8, z: 0, reach: o.bogieSpacing * 0.7 });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.02, 1.3, 6), color: STEEL, x: s * (HW + 0.04), y: 1.9, z: z1 + 0.02 });                     // grab rails at the cab end
    parts.push({ geo: C(0.02, bz0 - z0 - 0.2, 6), color: STEEL, x: s * (HW - 0.06), y: yTop + 0.3, z: (z0 + bz0) / 2, rx: Math.PI / 2 });   // rail round the rear deck
    for (const z of [z0 + 0.12, (z0 + bz0) / 2, bz0 - 0.12]) parts.push({ geo: C(0.016, 0.3, 5), color: STEEL, x: s * (HW - 0.06), y: yTop + 0.15, z });
    markerLampParts(parts, s * (HW - 0.2), yTop - 0.75, z0 - 0.09, -1, 0xb3261e, IRON);                               // red markers on the back
    parts.push({ geo: B(0.4, 0.04, 0.3), color: STEEL, x: s * (HW - 0.2), y: 0.72, z: z0 + 0.2 });                     // rear corner steps
    parts.push({ geo: B(0.4, 0.04, 0.3), color: STEEL, x: s * (HW - 0.2), y: 1.0, z: z0 + 0.2 });
  }
  parts.push({ geo: C(0.02, HW * 2 - 0.12, 6), color: STEEL, y: yTop + 0.3, z: z0 + 0.12, rz: Math.PI / 2 });
  parts.push({ geo: B(0.9, 0.3, 0.45), color: IRON2, x: -0.3, y: yTop + 0.15, z: z0 + 0.4 });                          // tool box behind the water hatch
  parts.push({ geo: C(0.03, 0.12, 6), color: STEEL, x: 0.24, y: yTop + 0.16, z: z0 + 0.9 });                           // hatch handle
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  const ink = o.numberColor || '#d9b23c';
  if (o.lettering) {
    // the railroad's name along the tank, the number small at the back
    const wL = Math.min(z1 - z0 - 0.7, o.lettering.length * (o.letterSize || 0.3));
    for (const s of [-1, 1]) {
      const n = lettering(o.lettering, ink, wL, wL * 96 / 1024 * 1.05);
      n.position.set(s * (HW + 0.03), (yTop + 1.3) / 2 + 0.12, (z0 + z1) / 2);
      n.rotation.y = s * Math.PI / 2;
      group.add(n);
    }
    if (o.number) { const n = label(o.number, ink, 0.7, 0.26); n.position.set(-0.35, yTop - 0.75, z0 - 0.03); n.rotation.y = Math.PI; group.add(n); }
  } else if (o.number) {
    for (const s of [-1, 1]) {
      const n = label(o.number, ink, 1.5, 0.56);
      n.position.set(s * (HW + 0.03), (yTop + 1.3) / 2 + 0.1, (z0 + z1) / 2 - 0.4);
      n.rotation.y = s * Math.PI / 2;
      group.add(n);
    }
  }
  const tz = o.bogieSpacing / 2;
  if (o.centipede) {
    // the "centipede" tender: a four-wheel truck in front and five axles held in the tender's own frame behind it
    addRealBogie(group, wheels, L / 2 - 1.55, 0.38, { style: 'freight', wheelbase: 1.5 });
    const zs = [0, 1, 2, 3, 4].map((k) => L / 2 - 3.35 - k * 1.32), fp = [];
    for (const z of zs) {
      for (const side of [-1, 1]) {
        const w = new THREE.Mesh(plainWheel(0.38), WHEEL_MAT);
        w.position.set(side * GAUGE, 0.38, z); w.castShadow = true;
        group.add(w); wheels.push({ mesh: w, r: 0.38 });
        fp.push({ geo: B(0.16, 0.3, 0.34), color: IRON2, x: side * 0.9, y: 0.4, z });                // journal box
        fp.push({ geo: C(0.07, 0.04, 10), color: 0x6c7076, x: side * 0.99, y: 0.4, z, rz: Math.PI / 2 });
        fp.push({ geo: B(0.07, 0.06, 0.8), color: 0x33312f, x: side * 0.9, y: 0.66, z });             // spring
      }
      fp.push({ geo: C(0.07, GAUGE * 2, 8), color: IRON2, y: 0.38, z, rz: Math.PI / 2 });
    }
    for (const side of [-1, 1]) {
      fp.push({ geo: B(0.09, 0.3, zs[0] - zs[4] + 1.1), color: IRON, x: side * 0.86, y: 0.76, z: (zs[0] + zs[4]) / 2 });   // the cast frame
      for (let k = 0; k < 4; k++) fp.push({ geo: B(0.09, 0.34, 0.5), color: IRON, x: side * 0.86, y: 0.5, z: (zs[k] + zs[k + 1]) / 2 });
    }
    const fm = new THREE.Mesh(mergeParts(fp), TRAIN_MAT); fm.castShadow = true; group.add(fm);
    return { group, wheels, length: L, bogieSpacing: o.bogieSpacing, topY: yTop + 0.3 };
  }
  const opts = o.axles === 3 ? { axles: 3, wheelbase: 2.4, style: 'heritage' } : o.archbar ? { style: 'freight', wheelbase: 1.5 } : { style: 'heritage', wheelbase: 1.6 };
  addRealBogie(group, wheels, tz, 0.38, opts);
  addRealBogie(group, wheels, -tz, 0.38, opts);
  return { group, wheels, length: L, bogieSpacing: o.bogieSpacing, topY: yTop + 0.3 };
}
// a flat sheet w long (along z) and t thick, standing between two points given in the x-y plane at one z
export function strutFlat(parts, a, b, w, t, color) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  parts.push({ geo: B(t, len, w), color, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: a[2], rz: -Math.atan2(b[0] - a[0], b[1] - a[1]) });
}
function mix(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

// =============================== the engines and their tenders ===============================
const GREEN = 0x1e5631, ORANGE = 0xf37021, DRED = 0xc8102e;

// heritage 2-8-2 for the tourist trains: black boiler, green cab, brass trim
// (Drivers sit close behind the cylinders and the cylinders under the stack, as on a real Mikado: pilot wheel under the
//  smokebox front, firebox over the trailing wheel.)
const MIKADO = {
  length: 11.5, bogieSpacing: 7, rB: 0.92, yB: 2.3, zSmoke: 4.45, zCab: -3.3, cabLen: 2.0, fireLen: 1.8, smokeLen: 1.5,
  drivers: { r: 0.64, zs: [-1.85, -0.52, 0.81, 2.14], main: 2, lc: 1.1 },
  lead: { r: 0.34, zs: [4.5] }, trail: { r: 0.42, zs: [-3.45] },
  stack: 'capped', domes: [{ z: 2.3, r: 0.38, h: 0.42 }, { z: 0.2, r: 0.42, h: 0.5, brass: true }], bellZ: 1.25,
  headlight: 'round', pilot: 'cow',
};
export const buildSteamLoco = () => buildSteamer({ ...MIKADO, colors: { cab: GREEN }, number: '489' });
export const buildTender = () => buildSteamTender({ length: 6.8, bogieSpacing: 4, color: GREEN, stripe: [BRASS, 2.0, 2.08], load: 'coal', number: '489', height: 2.9 });
// the same engine in any train's own colours (the themed trains): boiler, cab, and the tender to match
export const buildSteamIn = ({ boiler = 0x1b1c1f, cab = GREEN, wheels = null, number = '7' } = {}) => buildSteamer({ ...MIKADO, colors: { boiler, cab, ...(wheels ? { wheels } : {}) }, number });
export const buildTenderIn = ({ body = GREEN, accent = BRASS, number = '7' } = {}) => buildSteamTender({ length: 6.8, bogieSpacing: 4, color: body, stripe: [accent, 2.0, 2.08], load: 'coal', number, height: 2.9 });

// the 4-4-0 of the Golden Spike (1869): balloon stack, blue boiler, red wheels, lots of brass
export const buildJupiter = () => buildSteamer({
  length: 10, bogieSpacing: 6, rB: 0.78, yB: 2.38, zSmoke: 3.75, zCab: -2.7, cabLen: 1.9, fireLen: 1.5,
  drivers: { r: 0.78, zs: [-1.9, -0.15], main: 1, zCyl: 2.75, rc: 0.3 },
  lead: { r: 0.36, zs: [2.3, 3.2] },
  stack: 'balloon', domes: [{ z: 1.3, r: 0.34, h: 0.5, brass: true }, { z: -1.2, r: 0.38, h: 0.55, brass: true }], bellZ: 0.1,
  headlight: 'box', pilot: 'cow', gear: false, colors: { boiler: 0x4a6a8a, cab: 0x9e2b25, wheels: 'red', smokebox: 0x1b1c1f }, number: '60',
});
export const buildJupiterTender = () => buildSteamTender({ length: 5.8, bogieSpacing: 3.2, color: 0x9e2b25, stripe: [BRASS, 1.8, 1.88], load: 'wood', number: '60', height: 2.5 });

// Big Boy, 4-8-8-4: two sets of eight drivers under one enormous boiler
// (Real: 68 in Boxpok drivers almost touching, two engines of 18 ft 3 in wheelbase, 72 ft 5 in engine wheelbase, 132 ft 9 in
//  with the tender; headlight low on the pilot deck between the shielded air pumps; a short double stack; a fourteen-wheel
//  "centipede" tender lettered UNION PACIFIC. Built at 0.72 scale to keep the length the game's sidings expect.)
export const buildBigBoy = () => buildSteamer({
  length: 19, bogieSpacing: 13, rB: 1.08, yB: 2.66, zSmoke: 8.0, zCab: -7.0, cabLen: 2.2, cabW: 1.36, fireLen: 3.0, smokeLen: 2.3,
  sets: [{ r: 0.62, zs: [1.51, 2.84, 4.17, 5.5], main: 2, style: 'boxpok', lc: 1.0, rc: 0.36 }, { r: 0.62, zs: [-5.18, -3.85, -2.52, -1.19], main: 2, style: 'boxpok', lc: 1.0, rc: 0.36 }],
  lead: { r: 0.34, zs: [6.85, 8.2] }, trail: { r: 0.4, zs: [-8.23, -6.93] },
  stack: 'twin', stackH: 0.26, domes: [{ z: 5.3, r: 0.44, h: 0.16, flat: 0.5 }, { z: 1.6, r: 0.44, h: 0.16, flat: 0.5, sand: true }, { z: -2.6, r: 0.4, h: 0.2, flat: 0.55, valves: true }], bellZ: 6.4,
  headlight: 'deck', numberBoards: true, pumpShields: true, pilot: 'cast',
  colors: { smokebox: 0x55585c, trim: 0x8a9098, band: 0x26282c, sash: 0x1b1c1f }, number: '4014', numberColor: '#e8e8e8', frontOverhang: 0.95,
});
export const buildBigBoyTender = () => buildSteamTender({ length: 10, bogieSpacing: 6.4, color: IRON, load: 'coal', lettering: 'UNION PACIFIC', letterSize: 0.5, number: '4014', numberColor: '#e8e8e8', height: 3.5, centipede: true, roundTop: true });

// the streamlined 4-8-4 of the Coast Daylight. Colours as on the real engine: black along the top,
// then red, orange, red in three level bands edged in silver, the same on engine, cab and tender.
// The front: a round nose with a tall bright housing for two headlights, lit number boards on the
// brow, a small lamp each side, the skirt carried round under it, and a smooth rounded pilot.
const SILV = 0xd3d7dc, BLK = 0x15171a;
// the two silver lines sit at the same heights on engine, tender and the Daylight coaches behind
const DAY_BANDS = [[DRED, 0, 2.0], [SILV, 2.0, 2.06], [ORANGE, 2.06, 3.0], [SILV, 3.0, 3.06], [DRED, 3.06, 3.4], [SILV, 3.4, 3.46], [BLK, 3.46, 9]];
const DAY_SKIRT = [[DRED, 1.45, 2.0], [SILV, 2.0, 2.06], [ORANGE, 2.06, 2.3]];
// the nose as the game's first Daylight had it: orange, a red bar low down and the red band across its brow
const DAY_NOSE = { color: ORANGE, bands: [[SILV, 1.74, 1.8], [DRED, 1.8, 2.0], [SILV, 2.0, 2.06], [SILV, 3.0, 3.06], [DRED, 3.06, 3.4], [SILV, 3.4, 3.46], [BLK, 3.46, 9]] };
const DAY_NOSE_REAL = { color: 0xc4c8ce, bands: [] };      // the real engine's: plain bright metal
export const buildDaylightLoco = (nose) => buildSteamer({
  length: 14.5, bogieSpacing: 9.2, rB: 1.0, yB: 2.6, zSmoke: 5.35, zCab: -5.0, cabLen: 2.1, fireLen: 2.3, smokeLen: 1.6,
  drivers: { r: 0.86, zs: [-2.65, -0.92, 0.81, 2.54], main: 2, style: 'boxpok' },      // 80 in drivers 6 ft 8 in apart, at the engine's 0.85 scale
  lead: { r: 0.36, zs: [3.75, 5.15] }, trail: { r: 0.42, zs: [-4.95, -3.95] }, tyres: true,
  stack: 'twin', stackH: 0.5, domes: [], casing: { w: 0.66, h: 0.3 },
  pilot: 'apron', pilotPaint: { face: ORANGE, deck: BLK, bands: [[BLK, 0.3, 0.42], [SILV, 0.74, 0.8], [SILV, 1.06, 1.12]] },
  colors: { boiler: BLK, cab: DRED, smokebox: BLK, roof: BLK, trim: 0xb9bec5, band: 0x1f2226 },
  shroud: { color: ORANGE, bands: DAY_BANDS, noseLen: 1.0, browY: 3.44, nose: nose === 'real' ? DAY_NOSE_REAL : DAY_NOSE },
  skirt: { top: BLK, bands: DAY_SKIRT },
  number: '4449', numberColor: '#f1f1f1', numberY: 2.52, frontOverhang: 1.3,
});
export const buildDaylightTender = () => buildSteamTender({ length: 8.5, bogieSpacing: 5.2, color: ORANGE, top: BLK, bands: [[DRED, 1.17, 2.0], [SILV, 2.0, 2.06], [SILV, 3.0, 3.06], [DRED, 3.06, 3.5]], load: 'oil', number: '4449', numberColor: '#f1f1f1', height: 3.5, axles: 3 });

// The Durango & Silverton's three kinds of narrow-gauge 2-8-2, all with small drivers, a tall straight
// stack and a bright smokebox:
//   K-28 (the 470s)  the smallest and slimmest, its air pump carried on the front of the smokebox
//   K-36 (the 480s)  the everyday engine
//   K-37 (the 490s)  the biggest: a fat boiler off a standard-gauge engine, its headlight up on top
// (Real sizes, K-36: 44 in drivers, 12 ft 3 in rigid wheelbase, 28 ft 1 in engine wheelbase, 67 ft 5 in over engine
//  and tender; outside frames, so the cranks and counterweights turn outside the frame plates. Built at 0.93 scale
//  to keep the lengths the railway's platforms and sidings were laid out for.)
const DS = { smokebox: 0xa6a9ad, stack: 0x1b1c1f, sash: 0x7a2a20, pilot: 0x1b1c1f };
export const buildK28 = (number = '473') => buildSteamer({
  length: 11.2, bogieSpacing: 7, rB: 0.8, yB: 2.06, zSmoke: 4.4, zCab: -3.3, cabLen: 1.9, fireLen: 1.75, smokeLen: 1.5,
  drivers: { r: 0.52, zs: [-1.42, -0.3, 0.82, 1.94], main: 2, rc: 0.27 }, outsideFrame: true,
  lead: { r: 0.3, zs: [4.2] }, trail: { r: 0.33, zs: [-3.1] },
  stack: 'straight', stackH: 0.95, stackR: 0.2, domes: [{ z: 1.75, r: 0.34, h: 0.4 }, { z: -0.25, r: 0.36, h: 0.5, valves: true }], bellZ: 2.6,
  headlight: 'high', numberBoards: true, pilot: 'cow', frontPump: true, colors: { ...DS }, number, numberColor: '#e6c84c',
});
export const buildK28Tender = (number = '473') => buildSteamTender({ length: 6.4, bogieSpacing: 3.8, color: IRON, load: 'coal', lettering: 'DURANGO & SILVERTON', number, numberColor: '#e6c84c', height: 2.7, archbar: true });
export const buildK36 = (number = '481') => buildSteamer({
  length: 12, bogieSpacing: 7.5, rB: 0.9, yB: 2.16, zSmoke: 4.75, zCab: -3.5, cabLen: 2.0, fireLen: 2.0, smokeLen: 1.75,
  drivers: { r: 0.52, zs: [-1.35, -0.19, 0.97, 2.13], main: 2, rc: 0.31 }, outsideFrame: true,
  lead: { r: 0.3, zs: [4.55] }, trail: { r: 0.34, zs: [-3.3] },
  stack: 'straight', stackH: 0.8, stackR: 0.22, domes: [{ z: 2.0, r: 0.38, h: 0.4 }, { z: 0.0, r: 0.4, h: 0.5, valves: true }], bellZ: 2.9,
  headlight: 'high', numberBoards: true, pilot: 'cow', colors: { ...DS }, number, numberColor: '#e6c84c',
});
export const buildK36Tender = (number = '481') => buildSteamTender({ length: 7, bogieSpacing: 4.2, color: IRON, load: 'coal', lettering: 'DURANGO & SILVERTON', number, numberColor: '#e6c84c', height: 2.85, archbar: true });
export const buildK37 = (number = '493') => buildSteamer({
  length: 12.8, bogieSpacing: 8, rB: 0.99, yB: 2.26, zSmoke: 5.1, zCab: -3.75, cabLen: 2.1, fireLen: 2.1, smokeLen: 1.9,
  drivers: { r: 0.52, zs: [-1.5, -0.32, 0.86, 2.04], main: 2, rc: 0.32 }, outsideFrame: true,
  lead: { r: 0.3, zs: [4.75] }, trail: { r: 0.34, zs: [-3.5] },
  stack: 'straight', stackH: 0.6, stackR: 0.23, domes: [{ z: 2.3, r: 0.4, h: 0.38 }, { z: 0.9, r: 0.36, h: 0.34, sand: true }, { z: -0.6, r: 0.42, h: 0.46, valves: true }], bellZ: 3.0,
  headlight: 'top', numberBoards: false, pilot: 'cow', colors: { ...DS, smokebox: 0x9a9da2 }, number, numberColor: '#e6c84c',
});
export const buildK37Tender = (number = '493') => buildSteamTender({ length: 7.8, bogieSpacing: 4.8, color: IRON, load: 'oil', lettering: 'DURANGO & SILVERTON', number, numberColor: '#e6c84c', height: 3.0, archbar: true });
