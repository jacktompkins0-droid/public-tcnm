// shapes.js — rounded & angled geometry helpers so models look sculpted, not stacked.
// All helpers return BufferGeometry centered like BoxGeometry (origin = bounding-box
// center) unless noted. Non-indexed with per-face normals, ready for mergeParts.
import * as THREE from 'three';
import { mergeParts } from './util.js';

function triGeo(pos) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Triangular prism "wedge": vertical face at -Z, slope running from the bottom-front
// edge (+Z) up to a ridge along the top-back edge. Rotate with ry to aim it.
export function wedgeGeo(w, h, d) {
  const x = w / 2, y = h / 2, z = d / 2;
  const A = [-x, -y, z], B = [x, -y, z], C = [x, -y, -z], D = [-x, -y, -z];
  const E = [x, y, -z], F = [-x, y, -z];
  const pos = [];
  const tri = (...pts) => { for (const p of pts) pos.push(p[0], p[1], p[2]); };
  tri(A, D, C); tri(A, C, B);   // bottom
  tri(C, D, F); tri(C, F, E);   // back (vertical face)
  tri(A, B, E); tri(A, E, F);   // slope
  tri(B, C, E);                 // right side
  tri(A, F, D);                 // left side
  return triGeo(pos);
}

// Tapered box: bottom face w×d, top face wt×dt (optionally shifted shiftZ along Z),
// height h. Covers hood tapers, sloped noses, tender flares, loads, cab roofs.
export function taperBoxGeo(w, d, wt, dt, h, shiftZ = 0) {
  const xb = w / 2, zb = d / 2, xt = wt / 2, zt = dt / 2, y = h / 2;
  const b0 = [-xb, -y, zb], b1 = [xb, -y, zb], b2 = [xb, -y, -zb], b3 = [-xb, -y, -zb];
  const t0 = [-xt, y, zt + shiftZ], t1 = [xt, y, zt + shiftZ];
  const t2 = [xt, y, -zt + shiftZ], t3 = [-xt, y, -zt + shiftZ];
  const pos = [];
  const quad = (a, b, c, d2) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    pos.push(a[0], a[1], a[2], c[0], c[1], c[2], d2[0], d2[1], d2[2]);
  };
  quad(b0, b1, t1, t0);   // front (+Z)
  quad(b1, b2, t2, t1);   // right (+X)
  quad(b2, b3, t3, t2);   // back (-Z)
  quad(b3, b0, t0, t3);   // left (-X)
  quad(t0, t1, t2, t3);   // top
  quad(b1, b0, b3, b2);   // bottom
  return triGeo(pos);
}

// Half-cylinder roof: width w, rise high, length len along Z, flat side down.
// Origin at the center of the flat base — sit it right on top of a body.
export function roofGeo(w, rise, len, seg = 10) {
  const g = new THREE.CylinderGeometry(1, 1, len, seg, 1, false, -Math.PI / 2, Math.PI);
  g.rotateX(-Math.PI / 2);          // axis along Z, curve up
  g.scale(w / 2, rise, 1);
  return g;
}

// Hemisphere dome, flat base at y=0, origin at base center. Steam domes, tank ends.
export function domeGeo(r, seg = 10) {
  return new THREE.SphereGeometry(r, seg, 5, 0, Math.PI * 2, 0, Math.PI / 2);
}

// Spoked steam driver wheel, axle along X (same convention as wheelGeo):
// tread band + rim faces + 6 spokes + hub + counterweight. Cached per radius.
// The color is baked but ignored by single-color wheel materials.
const driverGeos = new Map();
export function driverGeo(r) {
  if (driverGeos.has(r)) return driverGeos.get(r);
  const col = 0x1a1a1d;
  const rim = new THREE.RingGeometry(r - 0.13, r, 14);
  const spokeLen = (r - 0.08) * 2;
  const parts = [
    { geo: new THREE.CylinderGeometry(r, r, 0.3, 14, 1, true), color: col, rz: Math.PI / 2 }, // tread
    { geo: rim, color: col, ry: Math.PI / 2, x: 0.151 },                                      // rim face +X
    { geo: rim.clone(), color: col, ry: -Math.PI / 2, x: -0.151 },                            // rim face -X
    { geo: new THREE.CylinderGeometry(0.17, 0.17, 0.34, 8), color: col, rz: Math.PI / 2 },    // hub
    // three diametral boxes = six spokes
    { geo: new THREE.BoxGeometry(0.12, spokeLen, 0.1), color: col },
    { geo: new THREE.BoxGeometry(0.12, spokeLen, 0.1), color: col, rx: Math.PI / 3 },
    { geo: new THREE.BoxGeometry(0.12, spokeLen, 0.1), color: col, rx: -Math.PI / 3 },
    // counterweight crescent between two lower spokes (kept inside the tread circle)
    { geo: new THREE.BoxGeometry(0.14, r * 0.48, 0.46), color: col, y: -r * 0.58, rx: Math.PI / 6 },
  ];
  const geo = mergeParts(parts);
  driverGeos.set(r, geo);
  return geo;
}
