// footpath.js — a gravel footpath laid on the ground between two places, with boards where it crosses a railway
// and a finger post at each end. Used from the little airport railways' top platforms into their towns.
//   buildFootpath(scene, [x, z], [x, z], { toA: 'words on the post at B, pointing to A', toB: ... , bend: metres })
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { meshHeightAt, heightAt, railsNear } from './world.js';
import { sign } from './terminal.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export function buildFootpath(scene, a, b, o = {}) {
  const group = new THREE.Group(); group.name = 'footpath'; scene.add(group);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 2.5)), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, W = 1.1;
  const at = (t) => { const w = Math.sin(t * Math.PI) * (o.bend || 0); return [a[0] + (b[0] - a[0]) * t - uz * w, a[1] + (b[1] - a[1]) * t + ux * w]; };
  const pos = [], col = [], parts = [], gravel = new THREE.Color(0xb9ad94), edge = new THREE.Color(0x8f846e);
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const [x, z] = at(i / n), [x2, z2] = at(Math.min(1, (i + 0.5) / n)), [x1, z1] = at(Math.max(0, (i - 0.5) / n));
    const d = Math.hypot(x2 - x1, z2 - z1) || 1, nx = -(z2 - z1) / d, nz = (x2 - x1) / d;
    const l = [x + nx * W, z + nz * W], r = [x - nx * W, z - nz * W];
    const cur = { l: [l[0], Math.max(meshHeightAt(l[0], l[1]), heightAt(l[0], l[1])) + 0.07, l[1]], r: [r[0], Math.max(meshHeightAt(r[0], r[1]), heightAt(r[0], r[1])) + 0.07, r[1]] };
    if (prev) { pos.push(...prev.l, ...prev.r, ...cur.l, ...prev.r, ...cur.r, ...cur.l); for (let k = 0; k < 6; k++) { const c = (k === 0 || k === 2 || k === 5) ? edge : gravel; col.push(c.r, c.g, c.b); } }
    prev = cur;
    // boards across a railway: wherever rails are within 2.5 m of the path
    const rn = railsNear(x, z, 2.6);
    if (rn.length) parts.push({ geo: B(W * 2 + 0.4, 0.07, 2.7), color: 0x6e5236, x, y: rn[0].y + 0.02, z, ry: Math.atan2(x2 - x1, z2 - z1) });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; group.add(m);
  // a finger post at each end
  for (const [p, words, yaw] of [[at(0.012), o.toB, Math.atan2(ux, uz)], [at(0.988), o.toA, Math.atan2(-ux, -uz)]]) {
    if (!words) continue;
    const x = p[0] - uz * 2.2, z = p[1] + ux * 2.2, y = heightAt(x, z);
    parts.push({ geo: B(0.14, 2.6, 0.14), color: 0xf4f4f6, x, y: y + 1.3, z });
    sign(group, words, '#1f3d2e', '#fff2c0', 2.6, 0.5, x, y + 2.3, z, yaw + Math.PI / 2, { lit: true, px: 512 });
    sign(group, words, '#1f3d2e', '#fff2c0', 2.6, 0.5, x, y + 2.3, z, yaw - Math.PI / 2, { lit: true, px: 512 });
  }
  if (parts.length) { const pm = new THREE.Mesh(mergeParts(parts), PART_MAT); pm.castShadow = true; group.add(pm); }
  return { group, length: L };
}
