// gfx/amazonvan.js — the River Shop delivery van (the owner, 9 Dec 2026: "they deliver it with River Shop vans"): the shared
// road-car builder's 'van' (a 5.5 m high-roof Sprinter-type panel van) in River Shop's white with the light-blue "prime" band,
// the smile on both sides and on the back doors, and "amazon" over the windscreen.
//
//   buildAmazonVan({ fixed }) -> THREE.Group (front +z, wheels on y = 0; userData.wheels turn)
//   amazonVanFleet(list)       -> THREE.Group: any number of parked vans in four draw calls. list: [{ x, y, z, yaw }]
//   amazonCourierLook(i)       -> clothes for a driver (gfx/human.js dressRig): the blue River Shop vest and cap
// Look at it in dev/lab.html?m=amazonvan.
import * as THREE from 'three';
import { buildRoadCar, roadCarFleet } from './roadcar.js';
import { drawAmazonMark, AMZ } from './amazonmark.js';

const BODY = 0xf4f5f6, BAND = 0x1399ff;
const _mat = new Map();
// the side picture: the smile mark large, "prime" after it, transparent round it
function markMat(kind) {
  if (_mat.has(kind)) return _mat.get(kind);
  const c = document.createElement('canvas'); c.width = 1024; c.height = kind === 'side' ? 512 : 256; const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  if (kind === 'side') drawAmazonMark(g, 330, 250, 560, { color: AMZ.ink, prime: true });
  else drawAmazonMark(g, 512, 120, 760, { color: AMZ.ink });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2 });
  _mat.set(kind, m); return m;
}
// where the pictures go on the van's skin: [kind, w, h, x, y, z, yaw]
const MARKS = [['side', 2.7, 1.35, 0.995, 1.6, -0.95, Math.PI / 2], ['side', 2.7, 1.35, -0.995, 1.6, -0.95, -Math.PI / 2], ['wide', 1.3, 0.33, 0, 1.78, -2.762, Math.PI]];

export function buildAmazonVan({ fixed = false } = {}) {
  const van = buildRoadCar({ type: 'van', color: BODY, stripe: BAND, static: fixed, cabin: false, lod: false });
  for (const [k, w, h, x, y, z, yaw] of MARKS) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), markMat(k)); p.position.set(x, y, z); p.rotation.y = yaw; van.add(p); }
  van.userData.carrier = 'amazon';
  return van;
}
export function amazonVanFleet(list) {
  const g = roadCarFleet('van', list.map((o) => ({ ...o, color: BODY })));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), loc = new THREE.Matrix4();
  for (const kind of ['side', 'wide']) {
    const mine = MARKS.filter((k) => k[0] === kind), [, w, h] = mine[0];
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), markMat(kind), list.length * mine.length);
    let i = 0;
    for (const o of list) {
      e.set(0, o.yaw || 0, 0, 'YXZ'); m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e), one);
      for (const [, , , x, y, z, yaw] of mine) { loc.compose(p.set(x, y, z), q.setFromEuler(e.set(0, yaw, 0)), one); im.setMatrixAt(i++, m.clone().multiply(loc)); }
    }
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); g.add(im);
  }
  return g;
}
export function amazonCourierLook(i = 0) {
  const SK = [0xf0c8a0, 0xc68a5a, 0x8d5a3b, 0xe0b184], HR = [0x1a1a1e, 0x6b3a1e, 0x3a2a1c, 0xd8b36a];
  return { skin: SK[i % 4], hair: HR[(i + 1) % 4], shoes: 0x1b1c1f, shortSleeve: true, hatStyle: 'cap', shirt: 0x1f7fd1, pants: 0x23262b, hatColor: 0x232f3e };
}
