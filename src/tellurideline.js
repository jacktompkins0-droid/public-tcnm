// tellurideline.js — the Telluride Airport Railway: the train between Telluride Regional airport and Telluride.
//
// Asked for on 30 Nov 2026: the airport "moved away from Telluride a lot", with a train "kind of like the Durango
// and Silverton one, but a diesel, that will help take you up to Telluride. It goes by Durango after that and then
// goes back down. Make sure it doesn't overlap with anything."
//
// The airport now stands on the plain 3.3 km south of the town. The line is a "dog bone" like Aspen's
// (aspenline.js): two tracks 8 m apart with a turning loop at each end. From the platform in front of the terminal
// it runs north up the plain, crosses OVER the Utah main line on a timber trestle (route.js TRESTLES), passes west
// of the Sky Mansion and its little railway, and turns east below the Durango & Silverton to a platform just south
// of Telluride. Coming back it stops at Durango Halt, under the hill the Durango yard stands on.
// Order of stops: Airport, Telluride, Durango Halt, Airport.
//
//   TELLURIDE_LINE_POINTS      the track, for main.js's rail()
//   TELLURIDE_LINE             { airport, telluride, durango: platforms { x, z, y, ux, uz }, bridge: { x, z } }
//   buildTellurideLine(scene)  the three platforms
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addWalkable, addBlocker } from './world.js';
import { PUBLIC_AIRPORTS } from './route.js';
import { sign } from './terminal.js';
import { buildFootpath } from './footpath.js';

const HUB = PUBLIC_AIRPORTS.find((h) => h.id === 'hub_telluride');
const OFF = 4, R = 30, D = 58;
const Y0 = HUB.y + 0.9;
// the middle line of the pair, airport to Telluride: [x, z, rail height]. The first two and the last two are the
// level platform tracks. (The airport's own frame: its terminal front faces north, toward z = HUB.z + 520.)
const WAY = [
  [HUB.x + 60, HUB.z + 600, Y0], [HUB.x - 50, HUB.z + 600, Y0], [HUB.x - 150, HUB.z + 700, Y0 + 0.6],
  [-4195, -3400, 24], [-4225, -2700, 37.5], [-4233, -2330, 44], [-4237, -2100, 44],
  [-4255, -1930, 38.5], [-4256, -1875, 37.5], [-4250, -1755, 37.5],
  [-4215, -1600, 33], [-4080, -1480, 30], [-3900, -1450, 29], [-3810, -1450, 28.5], [-3700, -1450, 28.5],
];
function centre() {
  const pts = [];
  for (let k = 0; k < WAY.length - 1; k++) {
    const a = WAY[k], b = WAY[k + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 15));
    for (let i = 0; i < n; i++) { const t = i / n; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, i === 0 && (k < 2 || k >= WAY.length - 3 || k === 8 || k === 9)]); }
  }
  pts.push([...WAY[WAY.length - 1], true]);
  // round the corners and ease the grades: averaging, with the platform ends held where they are
  for (let pass = 0; pass < 30; pass++) for (let i = 1; i < pts.length - 1; i++) { if (pts[i][3]) continue; for (let c = 0; c < 3; c++) pts[i][c] = (pts[i - 1][c] + pts[i][c] * 2 + pts[i + 1][c]) / 4; }
  return pts;
}
const C = centre();
const dirAt = (i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
const DIST = [0]; for (let i = 1; i < C.length; i++) DIST.push(DIST[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
const LEN = DIST[DIST.length - 1];
// side +1 is the track going UP to Telluride (on the right), -1 the one coming back
const side = (sd) => C.map(([x, z, y], i) => { const [ux, uz] = dirAt(i); return [x - uz * OFF * sd, y, z + ux * OFF * sd]; });
function loop(at, u, y) {
  const out = [], [ux, uz] = u, cx = at[0] + ux * D, cz = at[1] + uz * D;
  for (let k = 0; k <= 20; k++) { const th = (-150 + 300 * k / 20) * Math.PI / 180; out.push([cx + (Math.cos(th) * ux + Math.sin(th) * uz) * R, y, cz + (Math.cos(th) * uz - Math.sin(th) * ux) * R]); }
  return out;
}
export const TELLURIDE_LINE_POINTS = (() => {
  const up = side(1), down = side(-1).reverse(), u0 = dirAt(0), u1 = dirAt(C.length - 1);
  const join = (from, lp) => { const a = lp[0], b = lp[lp.length - 1], da = Math.hypot(a[0] - from[0], a[2] - from[2]), db = Math.hypot(b[0] - from[0], b[2] - from[2]); return da <= db ? lp : lp.slice().reverse(); };
  const top = join(up[up.length - 1], loop(C[C.length - 1], u1, C[C.length - 1][2]));
  const bottom = join(down[down.length - 1], loop(C[0], [-u0[0], -u0[1]], C[0][2]));
  return [...up, ...top, ...down, ...bottom];
})();
const nearest = (x, z) => { let bi = 0, bd = 1e9; C.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; bi = i; } }); return bi; };
const stationAt = (x, z, name) => { const i = nearest(x, z), [ux, uz] = dirAt(i); return { x: C[i][0], z: C[i][1], y: C[i][2], ux, uz, name }; };
export const TELLURIDE_LINE = {
  airport: stationAt((WAY[0][0] + WAY[1][0]) / 2, WAY[0][1], 'TELLURIDE AIRPORT'),
  telluride: stationAt(-3755, -1450, 'TELLURIDE'),
  durango: stationAt(-4253, -1815, 'DURANGO HALT'),
  bridge: (() => { const i = nearest(-4235, -2210); return { x: C[i][0], z: C[i][1], y: C[i][2] }; })(),
  length: LEN,
};

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export function buildTellurideLine(scene) {
  const group = new THREE.Group(); group.name = 'tellurideline'; scene.add(group);
  const parts = [];
  for (const st of [TELLURIDE_LINE.airport, TELLURIDE_LINE.telluride, TELLURIDE_LINE.durango]) {
    const yaw = Math.atan2(st.ux, st.uz), c = Math.cos(yaw), s = Math.sin(yaw);
    const W = (lx, lz) => [st.x + lx * c + lz * s, st.z - lx * s + lz * c];
    const P = (geo, color, lx, y, lz, ry = 0) => { const [x, z] = W(lx, lz); parts.push({ geo, color, x, y: st.y + y, z, ry: yaw + ry }); };
    const PL = 72, PW = 3.6, TOP = 0.34;        // an island platform between the two tracks, old-style
    P(B(PW, 0.3, PL), 0x7a5c3e, 0, TOP - 0.15, 0);
    for (let z = -PL / 2 + 0.2; z < PL / 2; z += 0.4) P(B(PW, 0.012, 0.03), 0x5e452e, 0, TOP + 0.004, z);
    for (const sd of [-1, 1]) P(B(0.14, 0.34, PL), 0xe8e2d0, sd * (PW / 2 - 0.07), TOP - 0.17, 0);
    for (const e of [-1, 1]) P(B(PW, 0.16, 2.4), 0x7a5c3e, 0, TOP - 0.24, e * (PL / 2 + 1.0));
    { const [x, z] = W(0, 0); addWalkable(x, z, yaw, PW / 2, PL / 2, st.y + TOP); }
    // an open timber shelter with a shingle roof, a bench, oil-lamp posts: nothing modern
    for (const dx of [-1.15, 1.15]) for (const dz of [-4, 0, 4]) P(B(0.18, 2.6, 0.18), 0x4a3524, dx, TOP + 1.3, dz);
    for (const sd of [-1, 1]) { const [x, z] = W(sd * 0.8, 0); parts.push({ geo: B(2.0, 0.12, 9.6), color: 0x3a2e26, x, y: st.y + TOP + 2.9, z, ry: yaw, rz: sd * -0.42 }); }
    P(B(0.5, 0.08, 5.6), 0x1f3d2e, 0, TOP + 0.48, 0); P(B(0.08, 0.5, 5.6), 0x1f3d2e, 0, TOP + 0.75, 0);
    for (const dz of [-2.6, 2.6]) P(B(0.5, 0.45, 0.08), 0x2b2f36, 0, TOP + 0.24, dz);
    { const [x, z] = W(0, 0); addBlocker(x, z, yaw, 0.3, 2.9, st.y + TOP + 1.0); }
    for (const dz of [-PL / 2 + 4, -PL / 4, PL / 4, PL / 2 - 4]) { P(new THREE.CylinderGeometry(0.05, 0.07, 3.0, 10), 0x23262a, 0, TOP + 1.5, dz); P(B(0.26, 0.34, 0.26), 0xffe9a8, 0, TOP + 3.15, dz); P(B(0.34, 0.05, 0.34), 0x23262a, 0, TOP + 3.36, dz); }
    for (const [dz, r] of [[-14, 0], [14, Math.PI]]) { const [x, z] = W(0, dz); P(B(0.14, 2.4, 0.14), 0x4a3524, -1.5, TOP + 1.2, dz); P(B(0.14, 2.4, 0.14), 0x4a3524, 1.5, TOP + 1.2, dz);
      sign(group, st.name, '#1f3d2e', '#f2d27a', 3.3, 0.66, x, st.y + TOP + 2.15, z, yaw + r, { lit: true, px: 512, sub: 'Telluride Airport Railway' });
      sign(group, st.name, '#1f3d2e', '#f2d27a', 3.3, 0.66, x, st.y + TOP + 2.15, z, yaw + r + Math.PI, { lit: true, px: 512, sub: 'Telluride Airport Railway' }); }
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  // the way into town from the Telluride platform: a gravel path up to Telluride's own station (boards over the two lines it crosses)
  { const t = TELLURIDE_LINE.telluride; buildFootpath(scene, [t.x + t.ux * 38, t.z + t.uz * 38], [-3556, -1232], { toB: 'TELLURIDE  300 m', toA: 'AIRPORT RAILWAY', bend: 18 }); }
  return { group };
}
