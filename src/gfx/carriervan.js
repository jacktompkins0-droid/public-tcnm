// gfx/carriervan.js — the delivery vans of the carriers that bring things to doors and shops: GoFo, Fast Express and USPS
// (the owner, 9 Dec 2026), and Express Shipping for things flown in from other countries (11 Dec 2026). Each is the shared road-car
// builder's 'van' (a 5.5 m high-roof panel van) in the carrier's colours with its band, and the carrier's name drawn on
// both sides, the back doors and above the screen.
//
//   buildCarrierVan(carrier, { fixed }) -> THREE.Group (front +z, wheels on y = 0; userData.wheels turn; userData.carrier)
//   carrierLivery(carrier) -> a livery for a trailer of gfx/semitruck.js in the same colours
//   courierLook(carrier) -> clothes for a driver (gfx/human.js dressRig)
// Look at them in dev/lab.html?m=vans.
import * as THREE from 'three';
import { buildRoadCar } from './roadcar.js';
import { CARRIERS } from '../supplychain.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
// the words of each name and their colours; the stripe under them
const MARK = {
  gofo: { parts: [['Go', '#00b140'], ['Fo', '#0b2545']], sub: 'EXPRESS DELIVERY', subFg: '#0b2545', stripe: ['#00b140'] },
  fedex: { parts: [['Fed', '#4d148c'], ['Ex', '#ff6600']], sub: 'Ground', subFg: '#4d148c', stripe: [] },
  usps: { parts: [['USPS', '#004b87']], sub: 'UNITED STATES POSTAL SERVICE', subFg: '#004b87', stripe: ['#da291c', '#004b87'] },
  dhl: { parts: [['Express Shipping', '#d40511']], sub: 'EXPRESS', subFg: '#d40511', stripe: ['#d40511'] },
};
const _mat = new Map();
function markMat(id, wide) {
  const key = id + (wide ? 'w' : 'n');
  if (_mat.has(key)) return _mat.get(key);
  const M = MARK[id], c = document.createElement('canvas'); c.width = 1024; c.height = wide ? 256 : 512; const g = c.getContext('2d'), H = c.height;
  g.clearRect(0, 0, 1024, H);
  g.textBaseline = 'middle';
  let size = wide ? 190 : 250; const font = () => `900 ${size}px "Arial Black", Arial, "Segoe UI", sans-serif`;
  const whole = M.parts.map((p) => p[0]).join(''); g.font = font();
  while (g.measureText(whole).width > 900 && size > 40) { size -= 8; g.font = font(); }
  let x = 512 - g.measureText(whole).width / 2; g.textAlign = 'left';
  const yT = wide ? H * 0.5 : H * 0.38;
  for (const [t, col] of M.parts) { g.fillStyle = col; g.fillText(t, x, yT); x += g.measureText(t).width; }
  if (!wide) {
    g.textAlign = 'center'; g.fillStyle = M.subFg; g.font = '700 54px Arial, "Segoe UI", sans-serif'; g.fillText(M.sub, 512, H * 0.68);
    M.stripe.forEach((col, i) => { g.fillStyle = col; g.fillRect(60, H * 0.8 + i * 26, 904, 20); });
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2 });
  _mat.set(key, m); return m;
}
export function buildCarrierVan(carrier = 'fedex', { fixed = false } = {}) {
  const C = CARRIERS[carrier] || CARRIERS.fedex;
  const van = buildRoadCar({ type: 'van', color: C.body, stripe: C.accent, static: fixed, cabin: false, lod: false });
  // the name on each side of the load space (z -2.5 .. 0.6), on the back doors, and small above the windscreen
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.25), markMat(carrier, false)); p.position.set(s * 0.99, 1.72, -0.95); p.rotation.y = s * Math.PI / 2; p.rotation.order = 'YXZ'; p.rotation.x = -0.05; van.add(p); }
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.33), markMat(carrier, true)); p.position.set(0, 2.18, -2.762); p.rotation.y = Math.PI; van.add(p); }
  van.userData.carrier = carrier;
  return van;
}
export function carrierLivery(carrier) {
  const C = CARRIERS[carrier] || CARRIERS.fedex, M = MARK[carrier] || MARK.fedex;
  return { color: C.body, text: M.parts, bg: '#ffffff', sub: M.sub, subFg: M.subFg, stripe: M.stripe[0] || hex(C.accent) };
}
export function courierLook(carrier, i = 0) {
  const SK = [0xf0c8a0, 0xc68a5a, 0x8d5a3b, 0xe0b184], HR = [0x1a1a1e, 0x6b3a1e, 0x3a2a1c, 0xd8b36a];
  const base = { skin: SK[i % 4], hair: HR[(i + 1) % 4], shoes: 0x1b1c1f, shortSleeve: true, hatStyle: 'cap' };
  if (carrier === 'usps') return { ...base, shirt: 0xa9c4e4, pants: 0x1f2f55, hatColor: 0x1f2f55 };
  if (carrier === 'gofo') return { ...base, shirt: 0x00b140, pants: 0x17181b, hatColor: 0x00b140 };
  if (carrier === 'dhl') return { ...base, shirt: 0xffcc00, pants: 0x3a3b3f, hatColor: 0xd40511 };
  return { ...base, shirt: 0x4d148c, pants: 0x17181b, hatColor: 0x4d148c };
}
