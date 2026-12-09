// gfx/trophy.js — a race winner's trophy as one smooth shape: a turned (lathed) cup on a stem and a stepped base, two
// swept handles, and a star on the lid. Shared by any display that needs a trophy (cota-paddock3.js first).
//   trophyParts({ h, gold, base, star }) -> mergeParts list (origin at the bottom of the base, +y up); h = total height
import * as THREE from 'three';

const GOLD = 0xd9b13b;
export function trophyParts(o = {}) {
  const h = o.h ?? 0.8, k = h / 0.8, gold = o.gold ?? GOLD, base = o.base ?? 0x17181b;
  const P = (x, y) => new THREE.Vector2(x * k, y * k);
  // the plinth: a black stepped base with a gold band
  const parts = [
    { geo: new THREE.CylinderGeometry(0.13 * k, 0.15 * k, 0.12 * k, 32), color: base, y: 0.06 * k },
    { geo: new THREE.CylinderGeometry(0.135 * k, 0.135 * k, 0.018 * k, 32), color: gold, y: 0.1 * k },
    { geo: new THREE.CylinderGeometry(0.1 * k, 0.12 * k, 0.07 * k, 32), color: base, y: 0.155 * k },
  ];
  // the cup and stem in one turned profile (radius, height), from the foot up to the lip
  const prof = [P(0, 0.19), P(0.085, 0.19), P(0.08, 0.205), P(0.03, 0.235), P(0.022, 0.3), P(0.03, 0.36), P(0.02, 0.39), P(0.045, 0.41),
    P(0.1, 0.45), P(0.135, 0.52), P(0.15, 0.6), P(0.155, 0.66), P(0.165, 0.68), P(0.16, 0.69), P(0.145, 0.67), P(0.0, 0.62)];
  parts.push({ geo: new THREE.LatheGeometry(prof, 40), color: gold });
  // the handles: a swept loop each side, from the bowl's waist out and up to the rim
  for (const sd of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(sd * 0.12 * k, 0.48 * k, 0), new THREE.Vector3(sd * 0.22 * k, 0.5 * k, 0),
      new THREE.Vector3(sd * 0.25 * k, 0.6 * k, 0), new THREE.Vector3(sd * 0.2 * k, 0.66 * k, 0), new THREE.Vector3(sd * 0.15 * k, 0.655 * k, 0)]);
    parts.push({ geo: new THREE.TubeGeometry(curve, 24, 0.011 * k, 10, false), color: gold });
  }
  // the lid: a low dome and a five-pointed star standing on it
  parts.push({ geo: new THREE.SphereGeometry(0.15 * k, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), color: gold, y: 0.665 * k, sy: 0.35 });
  if (o.star !== false) {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 0.022 : 0.055) * k; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012 * k, bevelEnabled: false }); g.translate(0, 0, -0.006 * k);
    parts.push({ geo: g, color: 0xf1d77a, y: 0.77 * k });
    parts.push({ geo: new THREE.CylinderGeometry(0.006 * k, 0.01 * k, 0.05 * k, 12), color: gold, y: 0.72 * k });
  }
  return parts;
}
