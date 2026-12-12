// gfx/cargolivery.js — the cargo airports' aeroplanes and ground equipment (cargoairports.js, 11 Dec 2026).
//
//   buildFreighter(type, carrier) -> THREE.Group: a freighter (cargorules.js FREIGHTERS: 777F, 767F, A330F, 757F, MD-11F,
//       747-8F) from the shared airliner builder (gfx/airliner.js, freighter: true: no cabin windows, the big main-deck
//       door on the left), painted for Express Shipping (yellow, the red name), Fast Express (white over grey, purple tail, "Fast Express" in purple
//       and orange) or GOFO (white, green tail and name). One model per type and carrier is built and then cloned (the
//       clones share its geometry and materials). userData: size, cabin (the airliner builder's numbers), mainDoor.
//   uldGeometry(kind)        a ULD (an air-cargo container): 'ake' (the small one for the lower holds, 1.56 x 1.53 x 1.63 m,
//                            its sloped side) or 'pmc' (a main-deck pallet with its load under a net, 3.18 x 2.44 x 2.4 m)
//   buildMainDeckLoader()    a K-loader: a long low chassis with a cab, a scissor lift and a roller deck. userData.deck: the
//                            deck (lift it with setLoaderLift(g, h))
//   buildBeltLoader()        a belt loader: a small truck with a conveyor belt that tilts up to a lower hold door.
//                            userData.belt: { from, to } (the belt's ends, in the loader's own frame, set by setBeltTo)
//   buildDolly(load)         a ULD dolly (a roller bed on four wheels, a tow bar) with a container or pallet on it
// Look at them in dev/lab.html?m=cargo (&k=dhl,fedex,gofo &t=b777f,...).
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';
import { buildJetliner } from './airliner.js';
import { FREIGHTERS, CARGO_CARRIERS } from '../cargorules.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;

// ------------------------------------------------------------------ the names painted on the planes
const _decal = new Map();
// the carrier's name as a picture: Express Shipping in red italics (on yellow it needs no background), Fast Express in purple and orange,
// GOFO in green. bg: paint the background (the tail), else it is see-through (the side of the body)
function nameMat(carrier, onTail) {
  const key = carrier + (onTail ? 't' : 's');
  if (_decal.has(key)) return _decal.get(key);
  const C = CARGO_CARRIERS[carrier], c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  if (onTail) { g.fillStyle = C.id === 'dhl' ? '#ffcc00' : C.bg; g.fillRect(0, 0, 1024, 256); }
  g.textBaseline = 'middle'; g.textAlign = 'left';
  let parts;
  if (C.id === 'dhl') parts = [['Express Shipping', '#d40511']];
  else if (C.id === 'fedex') parts = onTail ? [['Fed', '#ffffff'], ['Ex', '#ff6600']] : [['Fed', '#4d148c'], ['Ex', '#ff6600']];
  else parts = onTail ? [['GOFO', '#ffffff']] : [['GO', '#00a34a'], ['FO', '#0b2545']];
  let size = 210; const font = () => `italic 900 ${size}px "Arial Black", Arial, "Segoe UI", sans-serif`;
  const whole = parts.map((p) => p[0]).join(''); g.font = font();
  while (g.measureText(whole).width > 960 && size > 40) { size -= 6; g.font = font(); }
  if (C.id !== 'dhl') g.font = `900 ${size}px "Arial Black", Arial, "Segoe UI", sans-serif`;
  let x = 512 - g.measureText(whole).width / 2;
  if (C.id === 'dhl') {                                         // the speed lines in front of the name
    g.fillStyle = '#d40511';
    for (let k = 0; k < 3; k++) g.fillRect(x - 210 + k * 16, 92 + k * 26, 170 - k * 30, 15);
  }
  for (const [t, col] of parts) { g.fillStyle = col; g.fillText(t, x, 134); x += g.measureText(t).width; }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.MeshLambertMaterial({ map: tex, transparent: !onTail, alphaTest: onTail ? 0 : 0.3, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide });
  _decal.set(key, m); return m;
}
function liveryOf(carrier) {
  const C = CARGO_CARRIERS[carrier];
  return { id: carrier, name: '', body: C.body, belly: C.belly, cheat: carrier === 'dhl' ? 0xd40511 : C.body, tail: C.tail };
}
// the name on the fin: one plane each side
function tailLogo(carrier) {
  return (group, y, z, w, h, off) => {
    const m = nameMat(carrier, true);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(h * 2.2, h * 0.55), m);
      p.position.set(s * off, y, z); p.rotation.y = s * HALF; p.rotation.z = carrier === 'fedex' || carrier === 'gofo' ? 0 : 0.0;
      group.add(p);
    }
  };
}

const _models = new Map();
export function buildFreighter(type, carrier) {
  const key = type + '|' + carrier;
  if (!_models.has(key)) {
    const T = FREIGHTERS[type] || FREIGHTERS.b767f, spec = T.spec;
    const g = buildJetliner(spec, liveryOf(carrier), tailLogo(carrier));
    // the name along each side of the body, ahead of the wing (where the windows would be on an airliner)
    const cab = g.userData.cabin, R = spec.R, len = Math.min(spec.L * 0.34, 22), hgt = len / 4;
    const m = nameMat(carrier, false);
    for (const sd of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(len, hgt);
      const p = new THREE.Mesh(geo, m);
      const a = Math.asin(0.18);
      p.rotation.y = sd * HALF; p.position.x = sd * (R * Math.cos(a) + 0.04);
      const piv = new THREE.Group(); piv.position.set(0, cab.cy + R * 0.18, cab.zS - 3 - len / 2 - (spec.hump ? spec.L * 0.12 : 0)); piv.add(p); g.add(piv);
    }
    // Fast Express: the grey belly line; Express Shipping: the red stripe along the bottom; GOFO: a green cheat line
    g.userData.mainDoor = { z: cab.zS - 4.5, side: -1, y: cab.cy - R * 0.1, top: cab.cy + R * 0.72 };    // the main-deck cargo door (left side)
    g.userData.hold = { z: -spec.L * 0.16, side: 1, y: cab.cy - R * 0.62 };                             // the aft lower hold's door (right side)
    g.userData.type = type; g.userData.carrier = carrier;
    _models.set(key, g);
  }
  const src = _models.get(key), c = src.clone(true);
  c.userData = { ...src.userData };
  return c;
}

// ------------------------------------------------------------------ ULDs
const _uld = new Map();
export function uldGeometry(kind = 'ake', tint = 0xb8bcc2) {
  const key = kind + tint;
  if (_uld.has(key)) return _uld.get(key);
  const p = [];
  if (kind === 'pmc') {
    // a flat aluminium pallet with boxes stacked on it, shaped to the main deck's curve, under a dark net
    p.push({ geo: B(3.18, 0.1, 2.44), color: 0x9da2a8, y: 0.05 });
    p.push({ geo: B(3.0, 1.6, 2.3), color: 0xc29a62, y: 0.9 });
    p.push({ geo: new THREE.CylinderGeometry(1.5, 1.5, 2.3, 16, 1, false, -HALF, Math.PI), color: 0xb98d55, y: 1.7, rx: -HALF, sz: 0.4 });
    for (let k = -1; k <= 1; k++) p.push({ geo: B(3.06, 0.05, 0.05), color: 0x23262b, y: 1.0 + k * 0.5, z: 1.17 }, { geo: B(3.06, 0.05, 0.05), color: 0x23262b, y: 1.0 + k * 0.5, z: -1.17 });
    for (let k = -3; k <= 3; k++) p.push({ geo: B(0.05, 2.1, 2.36), color: 0x23262b, x: k * 0.48, y: 1.05 });
  } else {
    // an AKE: 1.56 wide, 1.53 deep, 1.63 tall, one corner cut away to fit the hold's curve, a canvas door on the front
    const sh = new THREE.Shape(); sh.moveTo(-0.78, 0); sh.lineTo(0.78, 0); sh.lineTo(0.78, 1.63); sh.lineTo(-1.3, 1.63); sh.lineTo(-1.3, 0.55); sh.lineTo(-0.78, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1.53, bevelEnabled: false }); g.translate(0.26, 0, -0.765);
    p.push({ geo: g, color: tint });
    p.push({ geo: B(1.5, 1.3, 0.04), color: 0x2f5d8a, x: 0, y: 0.9, z: 0.78 });
    for (const x of [-0.6, 0, 0.6]) p.push({ geo: B(0.06, 1.55, 0.06), color: 0x8a8f96, x, y: 0.8, z: 0.79 });
    p.push({ geo: B(2.1, 0.06, 1.56), color: 0x8a8f96, x: -0.26, y: 0.03 });
  }
  const geo = mergeParts(p); _uld.set(key, geo); return geo;
}

// ------------------------------------------------------------------ the loaders
export function buildMainDeckLoader() {
  // a 7-ton K-loader: chassis 9.5 m long, 3.3 m wide, cab at the back, two scissor lifts under a 6.5 m roller deck
  const g = new THREE.Group(), p = [], Y = 0xf2c12e, D = 0x2b2f36;
  p.push({ geo: B(3.3, 0.6, 9.5), color: Y, y: 0.75 });
  p.push({ geo: B(1.6, 1.6, 1.8), color: Y, x: -0.85, y: 1.85, z: -3.8 }, { geo: B(1.5, 0.8, 0.05), color: 0x20242b, x: -0.85, y: 2.2, z: -2.88 });
  for (const s of [-1, 1]) for (const z of [-3.6, 3.4]) p.push({ geo: CY(0.42, 0.42, 0.34, 16), color: 0x17181b, x: s * 1.45, y: 0.42, z, rz: HALF });
  const body = new THREE.Mesh(mergeParts(p), PART_MAT); body.castShadow = true; g.add(body);
  const dp = [{ geo: B(3.2, 0.25, 6.5), color: 0x8f949a, y: 0 }, { geo: B(3.3, 0.06, 0.08), color: Y, y: 0.14, z: 3.2 }];
  for (let z = -3; z <= 3; z += 0.5) dp.push({ geo: CY(0.05, 0.05, 3.0, 8), color: 0x5d6168, y: 0.15, z, rz: HALF });
  for (const s of [-1, 1]) dp.push({ geo: B(0.08, 0.9, 6.5), color: Y, x: s * 1.62, y: 0.55 });     // the side rails
  const deck = new THREE.Mesh(mergeParts(dp), PART_MAT); deck.castShadow = true; deck.position.y = 1.4; g.add(deck);
  const sc = new THREE.Mesh(mergeParts([{ geo: B(0.12, 1, 0.12), color: D, x: -1.2 }, { geo: B(0.12, 1, 0.12), color: D, x: 1.2 }]), PART_MAT);
  const scissors = []; for (const z of [-1.6, 1.6]) { const s = sc.clone(); s.position.set(0, 1.05, z); g.add(s); scissors.push(s); }
  g.userData.deck = deck; g.userData.scissors = scissors;
  return g;
}
export function setLoaderLift(g, h) {                                  // h: the deck's top above the ground
  const d = g.userData.deck; d.position.y = Math.max(1.4, h - 0.13);
  for (const s of g.userData.scissors) { const hh = d.position.y - 1.05; s.scale.y = Math.max(0.3, hh); s.position.y = 1.05 + hh / 2; s.rotation.x = 0.0; }
}
export function buildBeltLoader() {
  // a belt loader: a small truck 7.5 m long with an inclined conveyor 8 m long on top, its front end lifted to the door
  const g = new THREE.Group(), p = [], W = 0xf4f4f2, D = 0x2b2f36;
  p.push({ geo: B(1.9, 0.55, 7.5), color: W, y: 0.65 }, { geo: B(1.4, 1.2, 1.3), color: W, x: 0.2, y: 1.45, z: -2.6 }, { geo: B(1.3, 0.5, 0.05), color: 0x20242b, x: 0.2, y: 1.7, z: -1.94 });
  for (const s of [-1, 1]) for (const z of [-2.5, 2.5]) p.push({ geo: CY(0.34, 0.34, 0.28, 14), color: 0x17181b, x: s * 0.9, y: 0.34, z, rz: HALF });
  p.push({ geo: B(0.12, 0.12, 0.12), color: 0xff9a1a, x: 0.6, y: 2.1, z: -2.6 });
  const body = new THREE.Mesh(mergeParts(p), PART_MAT); body.castShadow = true; g.add(body);
  // the belt: a frame 8 m long, 0.9 wide, pivoting at its back end (z -3.6, y 1.0)
  const bp = [{ geo: B(0.9, 0.12, 8), color: D, z: 4 }, { geo: B(0.75, 0.03, 7.9), color: 0x15161a, y: 0.08, z: 4 }];
  for (const s of [-1, 1]) bp.push({ geo: B(0.05, 0.3, 8), color: 0xd0d3d7, x: s * 0.47, y: 0.18, z: 4 });
  const beam = new THREE.Mesh(mergeParts(bp), PART_MAT); beam.castShadow = true;
  const piv = new THREE.Group(); piv.position.set(0, 1.0, -3.6); piv.add(beam); g.add(piv);
  g.userData.pivot = piv; g.userData.beltLen = 8;
  return g;
}
// tilt the belt so its front end is at height h above the ground: -> the angle
export function setBeltTo(g, h) {
  const piv = g.userData.pivot, L = g.userData.beltLen, a = Math.asin(Math.max(-0.2, Math.min(0.6, (h - 1.0) / L)));
  piv.rotation.x = -a; return a;
}
export function buildDolly(load = 'ake', tint) {
  const p = [], D = 0x2b2f36;
  p.push({ geo: B(2.3, 0.12, 3.4), color: 0x5d6c82, y: 0.52 }, { geo: B(0.08, 0.08, 1.1), color: D, y: 0.42, z: 2.2 });
  for (const s of [-1, 1]) for (const z of [-1.2, 1.2]) p.push({ geo: CY(0.22, 0.22, 0.16, 12), color: 0x17181b, x: s * 1.0, y: 0.22, z, rz: HALF });
  for (const s of [-1, 1]) p.push({ geo: B(0.06, 0.3, 3.4), color: 0xf2c12e, x: s * 1.15, y: 0.7 });
  const g = new THREE.Group(); const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.castShadow = true; g.add(m);
  if (load) { const u = new THREE.Mesh(uldGeometry(load, tint), PART_MAT); u.position.y = 0.6; if (load === 'pmc') u.rotation.y = HALF; u.castShadow = true; g.add(u); g.userData.load = u; }
  return g;
}
