// aspenline.js — the Snowmass Railway: the little train between Aspen Mountain Regional airport and Aspen.
//
// Asked for on 30 Nov 2026: the airport moved away from Aspen, and "a train that takes inspo from the Brick Blocks set
// train that runs up and down from there ... smaller, more like a cozy train, and I'd like to be able to walk around
// and everything in it", and nothing like Houston's Skyway people mover. So: a small bright steam engine and three
// short wooden coaches with open end platforms that you walk through, going slowly, on its own line.
//
// The line is a "dog bone": two tracks side by side (8 m apart) with a turning loop at each end, so the train just
// keeps going round and never has to back up. It climbs 58 m from the plain to the mesa Aspen stands on, at 4 %.
// At each end there is an island platform between the two tracks, on a level stretch.
//
//   ASPEN_LINE_POINTS            the track, for main.js's rail()
//   ASPEN_LINE                   { top, bottom: where the platforms are, with the direction of the line there }
//   buildAspenLine(scene, table) the two platforms, their shelters and name boards
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addWalkable, addBlocker } from './world.js';
import { PUBLIC_AIRPORTS } from './route.js';
import { sign } from './terminal.js';
import { buildFootpath } from './footpath.js';

const HUB = PUBLIC_AIRPORTS.find((h) => h.id === 'hub_aspen');
const Y_TOP = 72.6, Y_BOT = HUB.y + 0.9;                 // rail height on the mesa and at the airport
const OFF = 4;                                           // each track's distance from the middle of the pair
const R = 30, D = 58;                                    // the turning loops: radius, and how far out their centre is
const FLAT = 105;                                        // level track at each end, for the platforms

// the middle line of the pair, top to bottom: south-east off the mesa with one slow S, then straight down the east
// side of the airport, 60 m outside its levelled field and 100 m east of the cable car station
const P0 = [-1236, 1719], PM = [HUB.x + 600, HUB.z - 800], P1 = [HUB.x + 600, HUB.z - 180];
function centre() {
  const pts = [], add = (x, z) => pts.push([x, z]);
  const n1 = 60, L1 = Math.hypot(PM[0] - P0[0], PM[1] - P0[1]), ux = (PM[0] - P0[0]) / L1, uz = (PM[1] - P0[1]) / L1;
  for (let i = 0; i <= n1; i++) {
    const t = i / n1, w = Math.sin(t * Math.PI) ** 2 * Math.sin(t * Math.PI * 2) * 45;     // the S, fading out at both ends
    add(P0[0] + ux * L1 * t - uz * w, P0[1] + uz * L1 * t + ux * w);
  }
  // round the corner into the straight beside the airport
  const n2 = 30; for (let i = 1; i <= n2; i++) { const t = i / n2; add(PM[0] + (P1[0] - PM[0]) * t, PM[1] + (P1[1] - PM[1]) * t); }
  // smooth it (the corner at PM, mostly): a few passes of averaging, ends held
  for (let pass = 0; pass < 40; pass++) for (let i = 1; i < pts.length - 1; i++) { pts[i][0] = (pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4; pts[i][1] = (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4; }
  // and step along it evenly, every 12 m
  const out = [pts[0].slice()]; let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], d = Math.hypot(dx, dz);
    for (let s = 12 - carry; s <= d; s += 12) out.push([pts[i - 1][0] + dx * s / d, pts[i - 1][1] + dz * s / d]);
    carry = (carry + d) % 12;
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}
const C = centre();
const dirAt = (i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
const DIST = [0]; for (let i = 1; i < C.length; i++) DIST.push(DIST[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
const LEN = DIST[DIST.length - 1];
const yAt = (d) => { const t = Math.max(0, Math.min(1, (d - FLAT) / (LEN - FLAT * 2))), e = t * t * (3 - 2 * t) * 0.3 + t * 0.7; return Y_TOP + (Y_BOT - Y_TOP) * e; };
// one track of the pair: side +1 is on the right going down (the train goes DOWN on it), -1 comes back up
const side = (sd) => C.map(([x, z], i) => { const [ux, uz] = dirAt(i); return [x - uz * OFF * sd, yAt(DIST[i]), z + ux * OFF * sd]; });
// a turning loop past the end `at` of the middle line, going out along `u`: from the track on side +1 round to side -1
function loop(at, u, y) {
  const out = [], [ux, uz] = u, cx = at[0] + ux * D, cz = at[1] + uz * D;
  for (let k = 0; k <= 20; k++) { const th = (-150 + 300 * k / 20) * Math.PI / 180; out.push([cx + (Math.cos(th) * ux + Math.sin(th) * uz) * R, y, cz + (Math.cos(th) * uz - Math.sin(th) * ux) * R]); }
  return out;                                           // starts on the side where sin < 0
}
export const ASPEN_LINE_POINTS = (() => {
  const down = side(1), up = side(-1).reverse(), u0 = dirAt(0), u1 = dirAt(C.length - 1);
  // (which side each loop starts on is found by distance, so the ring always joins the nearer ends)
  const join = (from, lp) => { const a = lp[0], b = lp[lp.length - 1], da = Math.hypot(a[0] - from[0], a[2] - from[2]), db = Math.hypot(b[0] - from[0], b[2] - from[2]); return da <= db ? lp : lp.slice().reverse(); };
  const bottom = join(down[down.length - 1], loop(C[C.length - 1], u1, Y_BOT));
  const top = join(up[up.length - 1], loop(C[0], [-u0[0], -u0[1]], Y_TOP));
  return [...down, ...bottom, ...up, ...top];
})();
const stationAt = (d) => { let i = 0; while (i < DIST.length - 1 && DIST[i] < d) i++; const [ux, uz] = dirAt(i); return { x: C[i][0], z: C[i][1], y: yAt(DIST[i]), ux, uz }; };
export const ASPEN_LINE = { top: { ...stationAt(55), name: 'ASPEN' }, bottom: { ...stationAt(LEN - 55), name: 'ASPEN AIRPORT' }, length: LEN, grade: (Y_TOP - Y_BOT) / (LEN - FLAT * 2) * 1.15 };

// ---------------------------------------------------------------------------------------------------------------
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export function buildAspenLine(scene) {
  const group = new THREE.Group(); group.name = 'aspenline'; scene.add(group);
  const parts = [];
  for (const st of [ASPEN_LINE.top, ASPEN_LINE.bottom]) {
    const yaw = Math.atan2(st.ux, st.uz), c = Math.cos(yaw), s = Math.sin(yaw);
    const W = (lx, lz) => [st.x + lx * c + lz * s, st.z - lx * s + lz * c];          // lx across the platform, lz along the line
    const P = (geo, color, lx, y, lz, ry = 0) => { const [x, z] = W(lx, lz); parts.push({ geo, color, x, y: st.y + y, z, ry: yaw + ry }); };
    const PL = 46, PW = 3.6, TOP = 0.34;                                              // an island platform between the two tracks
    P(B(PW, 0.3, PL), 0x8a6a48, 0, TOP - 0.15, 0);                                    // timber deck
    for (let z = -PL / 2 + 0.2; z < PL / 2; z += 0.4) P(B(PW, 0.012, 0.03), 0x6e5236, 0, TOP + 0.004, z);   // board joints
    for (const sd of [-1, 1]) P(B(0.16, 0.36, PL), 0xf2c12e, sd * (PW / 2 - 0.08), TOP - 0.17, 0);   // yellow edge
    for (const e of [-1, 1]) P(B(PW, 0.16, 2.4), 0x8a6a48, 0, TOP - 0.24, e * (PL / 2 + 1.0), 0);     // ramps down at each end
    { const [x, z] = W(0, 0); addWalkable(x, z, yaw, PW / 2, PL / 2, st.y + TOP); }
    // a little shelter in the middle: four posts, a pitched roof in red, a bench, a lamp at each end
    for (const dx of [-1.1, 1.1]) for (const dz of [-3, 3]) P(B(0.16, 2.5, 0.16), 0xf4f4f6, dx, TOP + 1.25, dz);
    for (const sd of [-1, 1]) { const [x, z] = W(sd * 0.75, 0); parts.push({ geo: B(1.9, 0.1, 7.4), color: 0xc8102e, x, y: st.y + TOP + 2.75, z, ry: yaw, rz: sd * -0.38 }); }
    P(B(0.5, 0.08, 4.4), 0x1f5d46, 0, TOP + 0.48, 0); P(B(0.08, 0.5, 4.4), 0x1f5d46, 0, TOP + 0.75, 0);
    for (const dz of [-2, 2]) P(B(0.5, 0.45, 0.08), 0x2b2f36, 0, TOP + 0.24, dz);
    { const [x, z] = W(0, 0); addBlocker(x, z, yaw, 0.3, 2.3, st.y + TOP + 1.0); }
    for (const dz of [-PL / 2 + 3, PL / 2 - 3]) { P(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 10), 0x1f5d46, 0, TOP + 1.6, dz); P(new THREE.SphereGeometry(0.2, 12, 8), 0xfff2c0, 0, TOP + 3.3, dz); }
    // the name, both ways along the platform
    for (const [dz, r] of [[-11, 0], [11, Math.PI]]) { const [x, z] = W(0, dz); P(B(0.12, 2.3, 0.12), 0xf4f4f6, -1.3, TOP + 1.15, dz); P(B(0.12, 2.3, 0.12), 0xf4f4f6, 1.3, TOP + 1.15, dz);
      sign(group, st.name, '#1f5d46', '#fff2c0', 2.9, 0.62, x, st.y + TOP + 2.1, z, yaw + r, { lit: true, px: 512, sub: 'Snowmass Railway' });
      sign(group, st.name, '#1f5d46', '#fff2c0', 2.9, 0.62, x, st.y + TOP + 2.1, z, yaw + r + Math.PI, { lit: true, px: 512, sub: 'Snowmass Railway' }); }
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  // the way into town from the top platform: a gravel path to Aspen's own station
  { const t = ASPEN_LINE.top; buildFootpath(scene, [t.x - t.ux * 26, t.z - t.uz * 26], [-1250, 1545], { toB: 'ASPEN  200 m', toA: 'AIRPORT RAILWAY', bend: 8 }); }
  return { group, top: ASPEN_LINE.top, bottom: ASPEN_LINE.bottom };
}
