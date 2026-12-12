// cotadropoff.js — where the TX Speedway road ends: a paved drop-off in front of the fan zone's gate. The Cybercabs and the
// drivers' police escort turn round here (the road's U-turn is at its east edge), people walk the last 50 m to the
// gate. A kerb round it, four lamps, two benches under a canopy, and a board: RIDES · CYBERCAB PICKUP · DRIVERS & TEAMS.
// Laid out in the straight's measure (cotalayout.js at(a, n)), so it moves with the circuit.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addBlocker } from './world.js';
import { at as A, yawAlong } from './cotalayout.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { sign } from './terminal.js';

export const DROPOFF = { a0: 488, a1: 552, n0: -196, n1: -136 };   // the paved area (the fan zone's gate is at a 480, n -164)

export function buildCotaDropoff(scene) {
  const group = new THREE.Group(); group.name = 'cota-dropoff'; scene.add(group);
  const D = DROPOFF, YAW = yawAlong(), B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const gy = (a, n) => { const [x, z] = A(a, n); return heightAt(x, z); };
  // the paving: a grid laid on the ground in the straight's frame
  {
    const na = Math.ceil((D.a1 - D.a0) / 4), nn = Math.ceil((D.n1 - D.n0) / 4), tile = GROUND_TILE.paving || 6, c = new THREE.Color(0xbdb9b0);
    const pos = [], uv = [], col = [], idx = [];
    for (let j = 0; j <= nn; j++) for (let i = 0; i <= na; i++) {
      const a = D.a0 + (D.a1 - D.a0) * i / na, n = D.n0 + (D.n1 - D.n0) * j / nn, [x, z] = A(a, n);
      pos.push(x, heightAt(x, z) + 0.1, z); uv.push(x / tile, z / tile); col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nn; j++) for (let i = 0; i < na; i++) { const p = j * (na + 1) + i, q = p + 1, r = p + na + 1, s = r + 1; idx.push(p, q, r, q, s, r); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    // (wound so it faces up whichever way the frame turns)
    g.computeBoundingSphere(); const nrm = g.attributes.normal; if (nrm.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, groundMaterial('paving')); m.receiveShadow = true; group.add(m);
  }
  const parts = [];
  const P = (geo, color, a, n, y, ry = 0) => { const [x, z] = A(a, n); parts.push({ geo, color, x, y: gy(a, n) + y, z, ry: YAW + ry }); };
  // kerbs on the three sides away from the road (the road comes in at the east edge, a1)
  for (let a = D.a0 + 2; a < D.a1; a += 4) for (const n of [D.n0, D.n1]) P(B(0.3, 0.18, 4.02), 0xc9c6bf, a, n, 0.12);
  for (let n = D.n0 + 2; n < D.n1; n += 4) if (Math.abs(n - (-164)) > 8) P(B(4.02, 0.18, 0.3), 0xc9c6bf, D.a0, n, 0.12, Math.PI / 2);
  // painted bays along the north side: CYBERCAB PICKUP, and the escort's bay
  for (let k = 0; k < 6; k++) P(B(0.12, 0.02, 2.6), 0xf2f2ec, D.a0 + 14 + k * 6, D.n1 - 3.5, 0.11);
  for (let k = 0; k < 4; k++) P(B(0.12, 0.02, 2.6), 0xf2c12e, D.a0 + 14 + k * 9, D.n0 + 3.5, 0.11);
  // four lamps
  for (const [a, n] of [[D.a0 + 6, D.n0 + 6], [D.a0 + 6, D.n1 - 6], [D.a1 - 6, D.n0 + 6], [D.a1 - 6, D.n1 - 6]]) {
    P(new THREE.CylinderGeometry(0.09, 0.13, 7, 16), 0x3a3d42, a, n, 3.6); P(B(0.9, 0.12, 0.3), 0x3a3d42, a, n, 7.1); P(B(0.6, 0.05, 0.24), 0xfff4d6, a, n, 7.03);
    const [x, z] = A(a, n); addBlocker(x, z, YAW, 0.15, 0.15, gy(a, n) + 7.2);
  }
  // a canopy with two benches, on the south side by the gate
  { const a = D.a0 + 12, n = D.n0 + 9;
    for (const da of [-5, 5]) for (const dn of [-1.4, 1.4]) P(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 16), 0x9a9da2, a + da, n + dn, 1.5);
    P(B(3.4, 0.12, 11), 0x1d2a3a, a, n, 2.95, Math.PI / 2);
    for (const da of [-2.4, 2.4]) { P(B(0.5, 0.06, 2.0), 0x8a5a36, a + da, n + 0.6, 0.55, Math.PI / 2); P(B(0.06, 0.45, 2.0), 0x8a5a36, a + da, n + 0.85, 0.8, Math.PI / 2); for (const e of [-0.8, 0.8]) P(B(0.08, 0.45, 0.45), 0x3a3d42, a + da + e, n + 0.6, 0.32); }
    const [x, z] = A(a, n); addBlocker(x, z, YAW + Math.PI / 2, 1.5, 5.4, gy(a, n) + 3.0, gy(a, n) + 2.8);
    for (const da of [-2.4, 2.4]) { const [bx, bz] = A(a + da, n + 0.7); addBlocker(bx, bz, YAW + Math.PI / 2, 0.35, 1.0, gy(a, n) + 0.9); }
  }
  // the board, on two posts at the west edge facing arrivals
  { const a = D.a0 + 3, n = D.n1 - 14;
    for (const dn of [-2.6, 2.6]) P(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 16), 0x3a3d42, a, n + dn, 2.1);
    P(B(0.14, 1.7, 5.6), 0x16181c, a, n, 3.2);
    const [x, z] = A(a + 0.09, n); sign(group, 'TX Speedway', '#c8102e', '#ffffff', 5.3, 0.6, x, gy(a, n) + 3.75, z, YAW, { sub: null });
    const [x2, z2] = A(a + 0.09, n); sign(group, 'RIDES · CYBERCAB PICKUP · DRIVERS & TEAMS', '#16181c', '#ffffff', 5.3, 0.9, x2, gy(a, n) + 2.85, z2, YAW, { font: 'bold 54px "Segoe UI", Verdana, sans-serif' });
    const [bx, bz] = A(a, n); addBlocker(bx, bz, YAW, 0.12, 2.8, gy(a, n) + 4.1);
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  return { group };
}
