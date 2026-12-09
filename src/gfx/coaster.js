// gfx/coaster.js — a steel roller coaster: the track swept along any closed 3D curve (two running rails, a spine tube
// under them, ties, support columns down to the ground) and the cars. Shared builder (the first user is COTALAND's
// coaster, cotaland.js). Real sizes: rails 1.1 m apart (gauge) on 0.07 m tubes, the spine 0.45 m under them; a car is
// about 2.3 m long and 1.5 m wide with two rows of two seats.
//
// coasterTrack(curve, { ground(x, z), color, spine, support }) -> { parts, frames(s), L } : parts for mergeParts (world
//   coordinates), frames(s, out) gives the point s metres along (x, y, z), the forward and up vectors.
// buildCoasterCar({ color, accent, front }) -> { group, seat } : origin at the rail top under the middle of the car, +z forward.
import * as THREE from 'three';

const _f = new THREE.Vector3(), _u = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export function coasterFrames(curve, N) {
  const L = curve.getLength(), pts = [], fw = [], up = [], side = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPointAt(t), f = curve.getTangentAt(t).normalize();
    const sd = new THREE.Vector3().crossVectors(f, _up).normalize(), u = new THREE.Vector3().crossVectors(sd, f).normalize();
    pts.push(p); fw.push(f); up.push(u); side.push(sd);
  }
  const at = (s, out = {}) => {
    const t = (((s / L) % 1) + 1) % 1, f = t * N, i = Math.floor(f), k = f - i, j = Math.min(N, i + 1);
    out.p = (out.p || new THREE.Vector3()).lerpVectors(pts[i], pts[j], k);
    out.f = (out.f || new THREE.Vector3()).lerpVectors(fw[i], fw[j], k).normalize();
    out.u = (out.u || new THREE.Vector3()).lerpVectors(up[i], up[j], k).normalize();
    out.sd = (out.sd || new THREE.Vector3()).crossVectors(out.f, out.u).normalize();
    return out;
  };
  return { L, N, pts, fw, up, side, at };
}

export function coasterTrack(curve, { ground = () => 0, color = 0xd4141e, spine = 0xf2f2f2, support = 0x9aa0a8, gauge = 1.1, keepClear = null } = {}) {
  const N = Math.ceil(curve.getLength() / 1.0);
  const F = coasterFrames(curve, N), parts = [];
  const off = (i, a, b) => F.pts[i].clone().addScaledVector(F.side[i], a).addScaledVector(F.up[i], b);
  const line = (a, b) => new THREE.CatmullRomCurve3([...Array(N).keys()].map((i) => off(i, a, b)), true);
  for (const sd of [-1, 1]) parts.push({ geo: new THREE.TubeGeometry(line(sd * gauge / 2, 0), N, 0.07, 8, true), color });
  parts.push({ geo: new THREE.TubeGeometry(line(0, -0.45), N, 0.2, 12, true), color: spine });
  // ties: a cross-piece every 1.5 m, from the spine up to both rails
  const m4 = new THREE.Matrix4(), e = new THREE.Euler();
  for (let i = 0; i < N; i += 2) {
    m4.makeBasis(F.side[i], F.up[i], F.fw[i]); e.setFromRotationMatrix(m4, 'XYZ');
    const p = off(i, 0, -0.22);
    parts.push({ geo: new THREE.BoxGeometry(gauge + 0.1, 0.1, 0.12), color: spine, x: p.x, y: p.y, z: p.z, rx: e.x, ry: e.y, rz: e.z });
  }
  // support columns every ~7 m where the track is more than 1.5 m up: a round column to the spine, a footing
  const columns = [];
  for (let i = 0; i < N; i += 7) {
    const p = off(i, 0, -0.62), g = ground(p.x, p.z), h = p.y - g;
    if (h < 1.2) continue;
    if (keepClear && keepClear(p.x, p.z)) continue;
    const r = h > 20 ? 0.45 : 0.3;
    parts.push({ geo: new THREE.CylinderGeometry(r * 0.8, r, h, 16), color: support, x: p.x, y: g + h / 2, z: p.z });
    parts.push({ geo: new THREE.CylinderGeometry(r + 0.35, r + 0.45, 0.5, 16), color: 0xb9b6ae, x: p.x, y: g + 0.2, z: p.z });
    columns.push({ x: p.x, z: p.z, r, top: p.y });
  }
  return { parts, frames: F, L: F.L, columns };
}

export function buildCoasterCar({ color = 0xd4141e, accent = 0xf2c300, front = false } = {}) {
  const group = new THREE.Group(), parts = [];
  const len = 2.3, w = 1.5;
  // the body: a side outline (a low tub, a rounded nose on the front car) pushed across the car's width
  const sh = new THREE.Shape();
  sh.moveTo(-len / 2, 0.25); sh.lineTo(len / 2 - (front ? 0.6 : 0.1), 0.25);
  if (front) sh.quadraticCurveTo(len / 2 + 0.35, 0.3, len / 2 + 0.3, 0.95); else sh.lineTo(len / 2, 0.85);
  sh.lineTo(len / 2 - 0.15, 0.95); sh.lineTo(0.15, 0.78); sh.lineTo(-0.15, 0.95); sh.lineTo(-len / 2 + 0.1, 0.78); sh.lineTo(-len / 2, 0.8); sh.lineTo(-len / 2, 0.25);
  const body = new THREE.ExtrudeGeometry(sh, { depth: w - 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 10 });
  body.translate(0, 0, -(w - 0.1) / 2); body.rotateY(-Math.PI / 2);          // (the outline was drawn in x-y with x forward: turn x to +z)
  parts.push({ geo: body, color });
  parts.push({ geo: new THREE.BoxGeometry(w + 0.02, 0.1, len - 0.2), color: accent, y: 0.55 });
  // two rows of two seats with headrests and over-the-lap bars
  for (const z of [-0.5, 0.55]) for (const x of [-0.36, 0.36]) {
    parts.push({ geo: new THREE.BoxGeometry(0.55, 0.12, 0.5), color: 0x17181b, x, y: 0.55, z });
    parts.push({ geo: new THREE.BoxGeometry(0.55, 0.7, 0.12), color: 0x17181b, x, y: 0.95, z: z - 0.3 });
    parts.push({ geo: new THREE.TorusGeometry(0.22, 0.035, 8, 16, Math.PI), color: 0xc8ccd0, x, y: 0.9, z: z + 0.12, rx: 0 });
  }
  // the wheel carriers either side, under the floor
  for (const sx of [-0.55, 0.55]) for (const z of [-0.8, 0.8]) { parts.push({ geo: new THREE.BoxGeometry(0.2, 0.3, 0.5), color: 0x3a3d42, x: sx, y: 0.1, z }); parts.push({ geo: new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14), color: 0x2b2d31, x: sx, y: 0.0, z, rz: Math.PI / 2 }); }
  return { parts, len, seat: { x: -0.36, y: 0.55, z: 0.55 } };
}
