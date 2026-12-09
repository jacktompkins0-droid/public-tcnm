// Seats for stands, bowls and lawns, drawn instanced so a whole venue is one or two draw calls.
//   stadiumSeatGeometry({ w }), stadiumSeatGeometryLow   a moulded tip-down stadium seat on a riser bracket (real size: 0.46 wide, seat 0.43 up)
//   lawnChairGeometry()          a low folding lawn chair (seat 0.3 up)
//   blanketGeometry(w, d)        a picnic blanket with a folded edge
//   seatInstances(geo, list, o)  an InstancedMesh from [{ x, y, z, ry, color }] (colour per seat via instanceColor)
// Every geometry faces +z (a person sitting in it looks toward +z), stands on y = 0 and is white, so the instance
// colour paints it. Use the shared PART_MAT (vertex colours, flat shading).
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';

const cache = new Map();

// a side profile (z across, y up) pushed out sideways to width w, with its edges softened
function sideSolid(pts, w) {
  const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2);   // profile x -> world z, extrusion -> world x
  return g;
}

export function stadiumSeatGeometry({ w = 0.46 } = {}) {
  const key = 'stad' + w; if (cache.has(key)) return cache.get(key);
  const pan = [], back = [];
  // the pan: dished, a rolled front lip (front is +z)
  for (let k = 0; k <= 4; k++) { const t = k / 4, z = -0.2 + t * 0.4; pan.push([z, 0.43 - 0.025 * Math.sin(t * Math.PI) + (t > 0.85 ? (t - 0.85) * 0.25 : 0)]); }
  for (let k = 4; k >= 0; k--) { const t = k / 4, z = -0.2 + t * 0.4; pan.push([z, 0.39 - 0.02 * Math.sin(t * Math.PI)]); }
  // the back: leaning back 12 degrees, curved to the spine
  for (let k = 0; k <= 4; k++) { const t = k / 4, y = 0.47 + t * 0.4; back.push([-0.2 - t * 0.09 - 0.02 * Math.sin(t * Math.PI), y]); }
  for (let k = 4; k >= 0; k--) { const t = k / 4, y = 0.47 + t * 0.4; back.push([-0.245 - t * 0.09 - 0.02 * Math.sin(t * Math.PI), y]); }
  const parts = [
    { geo: sideSolid(pan, w), color: 0xffffff },
    { geo: sideSolid(back, w * 0.96), color: 0xffffff },
    // the riser bracket and its foot (dark steel: the instance colour tints it, so it is kept near black)
    { geo: new THREE.BoxGeometry(0.05, 0.4, 0.05), color: 0x2a2a2e, x: 0, y: 0.2, z: -0.17 },
    { geo: new THREE.BoxGeometry(0.16, 0.02, 0.12), color: 0x2a2a2e, x: 0, y: 0.01, z: -0.17 },
    { geo: new THREE.BoxGeometry(0.04, 0.05, 0.3), color: 0x2a2a2e, x: 0, y: 0.37, z: -0.07 },
  ];
  const g = mergeParts(parts); cache.set(key, g); return g;
}

// the same seat for far away: pan, back and bracket as three plain blocks (about 36 triangles)
export function stadiumSeatGeometryLow({ w = 0.46 } = {}) {
  const key = 'stadlo' + w; if (cache.has(key)) return cache.get(key);
  const back = new THREE.BoxGeometry(w, 0.4, 0.05); back.rotateX(-0.21);
  const g = mergeParts([
    { geo: new THREE.BoxGeometry(w, 0.05, 0.4), color: 0xffffff, y: 0.41 },
    { geo: back, color: 0xffffff, y: 0.67, z: -0.27 },
    { geo: new THREE.BoxGeometry(0.05, 0.4, 0.05), color: 0x2a2a2e, y: 0.2, z: -0.17 },
  ]);
  cache.set(key, g); return g;
}

export function lawnChairGeometry() {
  if (cache.has('lawn')) return cache.get('lawn');
  const tube = (a, b, r = 0.012) => new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, r, 6);
  const parts = [];
  for (const sd of [-1, 1]) {
    const x = sd * 0.26;
    parts.push({ geo: tube([x, 0, 0.22], [x, 0.3, -0.05]), color: 0x9aa0a8 });      // front leg up to the seat
    parts.push({ geo: tube([x, 0, -0.2], [x, 0.3, 0.12]), color: 0x9aa0a8 });       // back leg, crossing it
    parts.push({ geo: tube([x, 0.3, 0.14], [x, 0.3, -0.2]), color: 0x9aa0a8 });     // seat rail
    parts.push({ geo: tube([x, 0.3, -0.2], [x, 0.85, -0.36]), color: 0x9aa0a8 });   // back post
    parts.push({ geo: tube([x, 0.5, 0.1], [x, 0.5, -0.24]), color: 0x9aa0a8 });     // arm
  }
  // the fabric sling: seat and back (white: the instance colour paints it)
  parts.push({ geo: new THREE.BoxGeometry(0.5, 0.015, 0.34), color: 0xffffff, y: 0.29, z: -0.03 });
  const back = new THREE.BoxGeometry(0.5, 0.5, 0.015); back.rotateX(-0.29);
  parts.push({ geo: back, color: 0xffffff, y: 0.58, z: -0.28 });
  const g = mergeParts(parts); cache.set('lawn', g); return g;
}

export function blanketGeometry(w = 1.6, d = 1.3) {
  const key = 'blk' + w + 'x' + d; if (cache.has(key)) return cache.get(key);
  const parts = [
    { geo: new THREE.BoxGeometry(w, 0.02, d), color: 0xffffff, y: 0.01 },
    { geo: new THREE.BoxGeometry(w * 0.98, 0.03, 0.12), color: 0xdddddd, y: 0.03, z: -d / 2 + 0.08 },   // the folded edge
    // a cool box and a cushion on it
    { geo: new THREE.BoxGeometry(0.4, 0.3, 0.28), color: 0x1b4fd8, x: w / 2 - 0.3, y: 0.17, z: -d / 2 + 0.25 },
    { geo: new THREE.BoxGeometry(0.42, 0.03, 0.3), color: 0xffffff, x: w / 2 - 0.3, y: 0.335, z: -d / 2 + 0.25 },
  ];
  const g = mergeParts(parts); cache.set(key, g); return g;
}

export function seatInstances(geo, list, { castShadow = false } = {}) {
  const m = new THREE.InstancedMesh(geo, PART_MAT, Math.max(1, list.length));
  const o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(0, s.ry || 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHex(s.color ?? 0xffffff)); });
  m.count = list.length; m.castShadow = castShadow; m.receiveShadow = true;
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.computeBoundingSphere();
  return m;
}
