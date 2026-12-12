// gfx/monorail.js — a straddle-beam monorail after the Las Vegas Monorail: the shared builder for its cars, its
// concrete guideway on T-topped columns, and its glass-and-steel elevated stations.
//
// The Las Vegas trains (Bombardier MVI) are four cars, driverless, about 2.9 m wide: the cab cars are 12.3 m with a
// rounded bullet nose and a big wrap-round windscreen you can sit behind, the middle cars 8.6 m. The body comes down
// in skirts either side of the beam (about 0.66 m wide and 1.5 m deep) and hides the rubber-tyred bogies. Two pairs of
// sliding doors a side on every car. The trains wear full-length adverts, so here each car wears a team's livery.
// Twin beams on single concrete columns with a T-shaped cap; stations up on the beams, reached by escalators.
//
//   buildMonorailCar(o)  one car; o:
//     cab      true: a nose at +z (a cab car; turn it round for the other end of the train), false: a middle car
//     base, accent        the wrap's two colours          team, model  lettering for the side (team, car name)
//     number              the car number                  lego         { base, accent, helmet }: the Brick Blocks F1 car drawn
//                                                                       on the wrap and built in the display case inside
//     line                lettering under the name ('FAN ZONE ⇄ SUPPORT PADDOCK')
//     -> { group, length, floorY, eye (cab only), interior: { floorY, halfW }, nose (cab only) }
//   Front is +z; y = 0 is the TOP OF THE BEAM (the car sits on it, the skirts hang down beside it).
//
//   beamGeometry(pts, off)             the guideway beam along pts [{ x, y (beam top), z, yaw }], offset `off` across
//   pierParts(parts, x, z, gy, topY, yaw, spread)   one T-topped column (gy ground, topY under the beams) into parts
//   buildMonorailStation(o)            an elevated station between two beam ends, in its own frame (see below)
import * as THREE from 'three';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './materials.js';
import { mergeParts, PART_MAT } from '../util.js';
import { addPaintedSides, sweepGeo } from '../coachkit.js';
import { legoF1Car } from './legof1.js';
import { sign } from '../terminal.js';
import { lightbox, departureBoard, clock } from './stationkit.js';

export const MONO = {
  HW: 1.42,              // half the body's width (2.84 m)
  SILL: -0.95,           // the bottom of the flat side (the skirt goes on down to -1.14)
  FLOOR: 0.92,           // the floor inside, over the beam top (level with the station platform)
  EAVE: 2.72, TOP: 3.22, // where the side turns into the roof; the roof's top
  BEAM_W: 0.66, BEAM_D: 1.5,
  SLOT: 0.42,            // half the gap between the skirts (the beam is 0.33 each side of the middle)
  CAB_BODY: 9.9, MID_BODY: 8.6, NOSE: 2.4, GAP: 0.5,   // body lengths, the nose beyond the cab's body, the gangway
};
const { HW, SILL, FLOOR, EAVE, TOP, SLOT } = MONO;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 16) => new THREE.CylinderGeometry(r, r, h, seg);
const css = (c) => '#' + c.toString(16).padStart(6, '0');
const mix = (a, b, t) => { const ca = new THREE.Color(a), cb = new THREE.Color(b); return ca.lerp(cb, t).getHex(); };

const ROOF = [[HW, EAVE], [1.405, 2.86], [1.35, 2.98], [1.24, 3.08], [1.02, 3.16], [0.62, 3.205], [0, TOP]];
const SKIRT_BOT = -1.14;
// the skirt under the flat side: round the bottom corner, in under the car to the slot, up the slot to over the beam
const SKIRT = [[HW, SILL], [1.4, -1.06], [1.33, -1.115], [1.24, SKIRT_BOT], [SLOT, SKIRT_BOT], [SLOT, 0.03]];

// ---------------------------------------------------------------- the side pictures (the wrap)
function drawLegoCar(g, x, y, len, dir, o) {          // a brick F1 car from the side, its nose toward dir (+1 right)
  const u = len / 70, P = u * 0.4 * 3;                 // a stud, a brick's height
  g.save(); g.translate(x, y); g.scale(dir, 1);
  const brick = (z0, z1, y0, h, col, studs = true) => {
    const X0 = -len / 2 + z0 * u, W = (z1 - z0) * u, Y0 = -y0 * P - h * P;
    g.fillStyle = col; g.fillRect(X0, Y0, W, h * P);
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = Math.max(1, u * 0.12); g.strokeRect(X0, Y0, W, h * P);
    if (studs) { g.fillStyle = col; for (let s = z0 + 0.5; s < z1 - 0.2; s += 1) { g.fillRect(-len / 2 + (s - 0.3) * u, Y0 - u * 0.2, u * 0.6, u * 0.2); } }
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(X0, Y0, W, Math.max(1, h * P * 0.18));
  };
  const B_ = css(o.base), A_ = css(o.accent), D = '#1b2a34';
  brick(3, 60, 0.4, 0.34, D, false);                   // floor
  brick(10, 22, 0.75, 2.0, B_); brick(22, 40, 0.75, 2.0, B_); brick(40, 54, 0.75, 1.4, B_); brick(54, 66, 0.75, 1.0, B_); brick(66, 70, 0.75, 0.6, A_);
  brick(22, 30, 2.75, 1.4, B_); brick(28, 33, 4.15, 1.2, B_);                    // engine cover, airbox
  brick(8, 28, 2.75, 0.35, A_, false);
  brick(1, 9, 2.75, 3.6, D, false); brick(0, 9, 6.35, 0.6, A_); brick(1, 8, 7.0, 0.35, B_, false);   // rear wing
  brick(62, 70, 0.2, 0.3, A_, false); brick(68, 70, 0.2, 1.1, D, false);         // front wing and end plate
  // the driver's helmet and the halo
  g.fillStyle = css(o.helmet); g.beginPath(); g.arc(-len / 2 + 40.5 * u, -2.75 * P - 1.4 * u, 1.9 * u, Math.PI, 0); g.fill();
  g.fillStyle = '#16181c'; g.fillRect(-len / 2 + 40.8 * u, -2.75 * P - 2.2 * u, 1.7 * u, 0.6 * u);
  g.strokeStyle = D; g.lineWidth = u * 0.55; g.beginPath(); g.moveTo(-len / 2 + 36 * u, -2.75 * P - 0.2 * u); g.quadraticCurveTo(-len / 2 + 40 * u, -2.75 * P - 4.4 * u, -len / 2 + 45 * u, -2.75 * P - 0.6 * u); g.stroke();
  // wheels
  for (const [wz, r] of [[12, 5.6], [53, 4.7]]) {
    const cx = -len / 2 + wz * u, cy = -r * u;
    g.fillStyle = '#16181c'; g.beginPath(); g.arc(cx, cy, r * u, 0, 7); g.fill();
    g.fillStyle = o.accent === 0x1b2a34 || o.accent === 0x17181b ? '#a0a5a9' : A_; g.beginPath(); g.arc(cx, cy, r * u * 0.58, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(cx, cy, r * u * 0.2, 0, 7); g.fill();
  }
  g.restore();
}
function chequer(g, x0, x1, y, h, n = 2) {             // a strip of chequered flag
  const s = h / n;
  for (let x = x0, i = 0; x < x1; x += s, i++) for (let r = 0; r < n; r++) { g.fillStyle = (i + r) % 2 ? '#f4f4f4' : '#111214'; g.fillRect(x, y + r * s, Math.min(s, x1 - x) + 0.5, s + 0.5); }
}
function sideSpec(o, z0, z1, doors) {
  return {
    key: 'mono3-' + o.key, z0, z1, y0: SILL, y1: EAVE, px: 2048, lining: '#e9ecee',
    paint(g, api, frontRight) {
      const { rect, W, H, M, Y, X } = api;
      const nose = frontRight ? 1 : -1;                  // which way the front of the car is in this picture (+1: right)
      // the wrap: the team colour all over, a little lighter toward the roof
      const gr = g.createLinearGradient(0, Y(EAVE), 0, Y(SILL)); gr.addColorStop(0, css(mix(o.base, 0xffffff, 0.14))); gr.addColorStop(1, css(mix(o.base, 0x000000, 0.08)));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      // a carbon-fibre skirt along the bottom with a sweep of the second colour rising out of it toward the front
      g.fillStyle = '#17191d'; g.fillRect(0, Y(-0.55), W, Y(SILL) - Y(-0.55));
      g.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = -H; x < W; x += 0.05 * M) g.fillRect(x, Y(-0.55), 0.02 * M, Y(SILL) - Y(-0.55));
      const xb = frontRight ? 0 : W, xf = frontRight ? W : 0;
      g.fillStyle = css(o.accent);
      g.beginPath(); g.moveTo(xb, Y(-0.55)); g.lineTo(xf, Y(-0.55)); g.lineTo(xf, Y(0.95)); g.bezierCurveTo((xb + xf) / 2, Y(0.75), (xb * 0.75 + xf * 0.25), Y(-0.25), xb, Y(-0.38)); g.closePath(); g.fill();
      g.strokeStyle = '#f4f4f4'; g.lineWidth = 0.04 * M; g.beginPath(); g.moveTo(xf, Y(1.02)); g.bezierCurveTo((xb + xf) / 2, Y(0.82), (xb * 0.75 + xf * 0.25), Y(-0.18), xb, Y(-0.31)); g.stroke();
      // speed lines streaming back from the front
      g.fillStyle = 'rgba(255,255,255,0.22)';
      for (let k = 0; k < 5; k++) { const y = 0.12 + k * 0.1, l = (0.55 - k * 0.07) * W; g.fillRect(frontRight ? W - l : 0, Y(y), l, 0.025 * M); }
      // the window band
      const wins = [];
      let a = z0 + 0.35;
      for (const dz of doors) { wins.push([a, dz - 0.8]); a = dz + 0.8; }
      wins.push([a, z1 - 0.35]);
      for (const [p, q] of wins) {
        if (q - p < 0.5) continue;
        g.fillStyle = '#0b0d10'; g.fillRect(...rect(p, q, 1.12, 2.46));
        const n = Math.max(1, Math.round((q - p) / 1.6)), w = (q - p) / n;
        for (let k = 0; k < n; k++) api.window(p + k * w + 0.07, p + (k + 1) * w - 0.07, 1.2, 2.38, 0.12);
      }
      // the doors: two leaves, a window in each, the "doors open" lamp, a step plate
      for (const dz of doors) {
        g.fillStyle = css(mix(o.base, 0x000000, 0.1)); g.fillRect(...rect(dz - 0.68, dz + 0.68, FLOOR - 0.02, 2.62));
        g.strokeStyle = '#20242a'; g.lineWidth = 3; g.strokeRect(...rect(dz - 0.68, dz + 0.68, FLOOR - 0.02, 2.62));
        g.fillStyle = '#20242a'; g.fillRect(...rect(dz - 0.012, dz + 0.012, FLOOR, 2.62));
        for (const s of [-1, 1]) { const p = dz + s * 0.1, q = dz + s * 0.56; api.window(Math.min(p, q), Math.max(p, q), 1.35, 2.42, 0.08); }
        g.fillStyle = '#2b3a2e'; g.beginPath(); const [lx, ly] = rect(dz - 0.05, dz + 0.05, 2.66, 2.7); g.arc(lx + 0.05 * M, ly + 0.02 * M, 0.045 * M, 0, 7); g.fill();
        g.fillStyle = '#9ba1a7'; g.fillRect(...rect(dz - 0.7, dz + 0.7, FLOOR - 0.08, FLOOR - 0.02));
      }
      // a chequered flag along the top
      chequer(g, 0, W, Y(EAVE), Y(EAVE - 0.18) - Y(EAVE), 2);
      // the lettering: big on the lower body, between the doors
      g.textBaseline = 'middle'; g.textAlign = 'center';
      const zt = (doors[0] + doors[1]) / 2, [tx] = rect(zt, zt, 0, 0);
      const fit = (text, size, maxW, y, col, style = 'bold') => { g.font = `${style} ${Math.round(size * M)}px "Arial Black", Helvetica, Arial, sans-serif`; let k = 1; const w = g.measureText(text).width; if (w > maxW * M) k = maxW * M / w; g.save(); g.translate(tx, Y(y)); g.scale(k, 1); g.lineJoin = 'round'; g.lineWidth = size * M * 0.16; g.strokeStyle = 'rgba(12,13,16,0.85)'; g.strokeText(text, 0, 0); g.fillStyle = col; g.fillText(text, 0, 0); g.restore(); };
      const room = Math.abs(doors[1] - doors[0]) - 1.8;
      fit(o.cab ? 'TX Speedway EXPRESS' : o.team.toUpperCase(), 0.5, room, 0.42, '#ffffff', '900 italic');
      fit(o.cab ? o.line : 'FORMULA 1 · UNITED STATES GRAND PRIX', 0.15, room, 0.05, '#ffffff');
      // a Brick Blocks F1 car built of bricks on the skirt, nose forward, with its caption
      const zl = (z0 + z1) / 2, [lx] = rect(zl, zl, 0, 0);
      drawLegoCar(g, lx + nose * 0.3 * M, Y(-0.86), 4.4 * M, nose, o.lego);
      g.font = `bold ${Math.round(0.11 * M)}px Helvetica, Arial, sans-serif`; g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fillText(`${o.team.toUpperCase()} ${o.model} · BUILT FROM Brick Blocks BRICKS`, lx + nose * 0.3 * M, Y(-0.25));
      // the car number by the back door
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = `bold ${Math.round(0.11 * M)}px Helvetica, Arial, sans-serif`;
      const [nx] = rect(z0 + 0.6, z0 + 0.6, 0, 0); g.fillText(o.number, frontRight ? nx + 0.1 * M : W - 0.6 * M, Y(2.58));
      // a little road grime along the bottom
      const dg = g.createLinearGradient(0, Y(SILL + 0.35), 0, Y(SILL)); dg.addColorStop(0, 'rgba(60,50,40,0)'); dg.addColorStop(1, 'rgba(60,50,40,0.22)');
      g.fillStyle = dg; g.fillRect(0, Y(SILL + 0.35), W, Y(SILL) - Y(SILL + 0.35));
    },
  };
}

// ---------------------------------------------------------------- the nose (cab cars)
// The upper body (over the beam) runs out into a rounded bullet: each ring of the body's section is drawn in toward a
// point at nose height as it reaches forward, a quarter-ellipse in plan. The skirts below it run on as a short fairing
// round the beam. The windscreen is the part of the bullet over the dashboard, cut out as its own (clear) mesh.
const NOSE_RINGS = 14, YC = 1.25;
function upperRing() {                                   // the body's section over the beam top, as a closed loop
  const half = [];                                       // the right half, from the bottom middle round to the top middle
  for (let x = 0; x < HW - 0.1; x += 0.355) half.push([x, 0.04]);
  for (let y = 0.04; y < EAVE - 0.01; y += 0.17) half.push([HW, y]);
  for (const p of ROOF) half.push(p);
  // the left half is the mirror (the same heights), so the nose and its windscreen come out symmetrical
  const left = half.slice(1, -1).reverse().map(([x, y]) => [-x, y]);
  return [...half, ...left];
}
const inGlass = (x0, y0, th) => y0 > 1.08 && th > 0.16 && th < 1.47 && !(y0 > 3.0 && th < 0.5);
let NOSE_GEO = null;
function noseGeometry(ZB, NL) {
  const key = ZB + '/' + NL;
  if (NOSE_GEO && NOSE_GEO.key === key) return NOSE_GEO;
  const ring = upperRing(), RN = ring.length;
  const pos = [], src = [];
  for (let k = 0; k <= NOSE_RINGS; k++) {
    const th = (k / NOSE_RINGS) * Math.PI / 2, s = Math.max(0.06, Math.cos(th)), zz = ZB + NL * Math.sin(th);
    for (const [x, y] of ring) { pos.push(x * Math.pow(s, 0.85), YC + (y - YC) * s, zz); src.push([x, y, th]); }
  }
  const body = [], glass = [];
  for (let k = 1; k <= NOSE_RINGS; k++) for (let i = 0; i < RN; i++) {
    const a = (k - 1) * RN + i, b = (k - 1) * RN + (i + 1) % RN, c = k * RN + i, d = k * RN + (i + 1) % RN;
    for (const tri of [[a, c, b], [b, c, d]]) {
      const all = tri.every((v) => inGlass(...src[v]));
      (all ? glass : body).push(...tri);
    }
  }
  // the tip: a fan over the last (small) ring
  const tip = pos.length / 3; pos.push(0, YC, ZB + NL + 0.02); src.push([0, YC, Math.PI / 2]);
  for (let i = 0; i < RN; i++) body.push(NOSE_RINGS * RN + i, tip, NOSE_RINGS * RN + (i + 1) % RN);
  const col = [];
  const mk = (idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    g.computeVertexNormals();
    // (the loop runs round the outside clockwise seen from the front: flip any face whose normal points inward)
    return g.toNonIndexed();
  };
  const fix = (g) => {                                     // faces point away from the nose's middle line
    const p = g.attributes.position, n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      n.subVectors(b, a).cross(m.subVectors(c, a));
      m.set((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3 - YC, (a.z + b.z + c.z) / 3 - ZB + 0.6);
      if (n.dot(m) < 0) { for (const k of [0, 1, 2]) { const t = p.getComponent(i + 1, k); p.setComponent(i + 1, k, p.getComponent(i + 2, k)); p.setComponent(i + 2, k, t); } }
    }
    g.computeVertexNormals(); return g;
  };
  const bodyG = fix(mk(body)), glassG = fix(mk(glass));
  // the body paint: dark below the lamp line, a band of the second colour, the main colour above (set per car)
  NOSE_GEO = { key, body: bodyG, glass: glassG, col };
  return NOSE_GEO;
}
function paintNose(geo, o) {                              // vertex colours by height (in the nose's own shape)
  const g = geo.clone(), p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i);
    const k = y < 0.5 ? 0x17191d : y < 0.74 ? o.accent : y < 0.8 ? 0xf4f4f4 : o.base;
    col.setHex(k); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
// a point on the bullet: x0, y0 on the body's section, th along the nose (0 at the body, PI/2 at the tip)
function nosePoint(ZB, NL, x0, y0, th) {
  const s = Math.max(0.06, Math.cos(th));
  return new THREE.Vector3(x0 * Math.pow(s, 0.85), YC + (y0 - YC) * s, ZB + NL * Math.sin(th));
}
// the skirt fairing under the nose: the skirt's U section round the beam, narrowing to the front
function fairingGeo(ZB) {
  const sec = (w) => [[w, 0.04], [w, SILL], [w - 0.06, -1.07], [w - 0.15, SKIRT_BOT], [SLOT, SKIRT_BOT], [SLOT, 0.03], [-SLOT, 0.03], [-SLOT, SKIRT_BOT], [-w + 0.15, SKIRT_BOT], [-w + 0.06, -1.07], [-w, SILL], [-w, 0.04]];
  const rings = [[ZB, HW], [ZB + 0.55, 1.28], [ZB + 1.05, 0.98], [ZB + 1.4, 0.66]];
  const pos = [], idx = [], n = sec(1).length;
  for (const [z, w] of rings) for (const [x, y] of sec(w)) pos.push(x, y, z);
  for (let r = 1; r < rings.length; r++) for (let i = 0; i < n - 1; i++) { const a = (r - 1) * n + i, b = r * n + i; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  // the front face: two flat walls each side of the slot and the bridge over it
  const f = (rings.length - 1) * n, front = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5], [11, 10, 9], [11, 9, 8], [11, 8, 7], [11, 7, 6], [0, 5, 6], [0, 6, 11]];
  for (const t of front) idx.push(...t.map((k) => f + k));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const ng = g.toNonIndexed(), p = ng.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {             // (faces outward: away from a point inside the skirt wall's U)
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    nn.subVectors(b, a).cross(m.subVectors(c, a));
    const cx = (a.x + b.x + c.x) / 3, cy = (a.y + b.y + c.y) / 3, cz = (a.z + b.z + c.z) / 3;
    const ref = new THREE.Vector3(Math.sign(cx || 1) * 0.8, -0.55, ZB);
    if (Math.abs(cx) < SLOT + 0.01 && cy > 0) ref.set(0, -1, ZB);             // the bridge over the slot faces up
    m.set(cx - ref.x, cy - ref.y, cz - ref.z);
    if (Math.abs(cz - (ZB + 1.4)) < 0.01) m.set(0, 0, 1);                     // the front face faces forward
    if (nn.dot(m) < 0) for (const k of [0, 1, 2]) { const t = p.getComponent(i + 1, k); p.setComponent(i + 1, k, p.getComponent(i + 2, k)); p.setComponent(i + 2, k, t); }
  }
  ng.computeVertexNormals();
  return ng;
}

// ---------------------------------------------------------------- shared shapes (per body length)
const SHAPES = new Map();
function shapes(len, cab) {
  const key = len + (cab ? 'c' : 'm');
  if (SHAPES.has(key)) return SHAPES.get(key);
  const ZB = len / 2, z0 = -ZB, z1 = ZB;
  const inside = new THREE.Vector3(0, 1.6, 0);
  const roofRing = [...ROOF, ...ROOF.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  const body = [
    { geo: sweepGeo(roofRing, z0, z1, inside), color: 0xeceeef },
    { geo: sweepGeo(SKIRT, z0, z1, new THREE.Vector3(0.9, -0.5, 0)), color: 0x17191d },
    { geo: sweepGeo(SKIRT.map(([x, y]) => [-x, y]), z0, z1, new THREE.Vector3(-0.9, -0.5, 0)), color: 0x17191d },
    { geo: B(SLOT * 2, 0.04, len), color: 0x2a2d31, y: 0.05 },                              // the bridge over the beam
  ];
  // roof: the air-conditioning pods faired in, a light bar on each
  for (const z of [-len * 0.28, len * 0.28]) {
    body.push({ geo: B(1.7, 0.18, 2.3), color: 0xd6d9dc, y: TOP + 0.04, z });
    for (let k = -3; k <= 3; k++) body.push({ geo: B(1.5, 0.025, 0.1), color: 0x878d93, y: TOP + 0.14, z: z + k * 0.3 });
  }
  // the bogies under the floor are hidden in the skirts; their load tyres just show on the beam top through the slot
  for (const z of [-ZB + 1.8, ZB - 1.8]) for (const dz of [-0.7, 0.7]) body.push({ geo: C(0.5, 0.3, 20), color: 0x1d1f22, y: 0.32, z: z + dz, rz: Math.PI / 2 });
  // ---- inside ----
  const ceil = ROOF.map(([x, y]) => [x - 0.08, y - 0.08]).filter(([, y]) => y < 3.12);
  const inner = [
    { geo: B(2.72, 0.05, len), color: 0x3f454c, y: FLOOR },
    { geo: sweepGeo([...ceil, ...ceil.slice().reverse().map(([x, y]) => [-x, y])], z0, z1, new THREE.Vector3(0, 12, 0)), color: 0xf2f3f1 },
    { geo: B(2.3, 0.05, len), color: 0xf6f6f2, y: 3.06 },
    { geo: B(0.08, 0.22, len), color: 0xf2f3f1, x: HW - 0.07, y: EAVE - 0.02 }, { geo: B(0.08, 0.22, len), color: 0xf2f3f1, x: -HW + 0.07, y: EAVE - 0.02 },
    { geo: B(2.72, 0.04, len), color: 0x23262a, y: FLOOR - 0.6 },                          // (under the floor: never a hole)
  ];
  const glow = [];
  for (const s of [-1, 1]) glow.push({ geo: B(0.18, 0.03, len - 0.6), color: 0xfff4de, x: s * 0.7, y: 3.03 });
  const doors = cab ? [-ZB + 2.0, ZB - 3.3] : [-ZB + 1.9, ZB - 1.9];
  const seat = 0xc8102e;
  const bench = (za, zb, sx) => {
    const l = zb - za, zc = (za + zb) / 2;
    inner.push({ geo: B(0.46, 0.09, l), color: seat, x: sx * 1.12, y: FLOOR + 0.46, z: zc });
    inner.push({ geo: B(0.08, 0.55, l), color: seat, x: sx * 1.34, y: FLOOR + 0.8, z: zc, rz: sx * 0.1 });
    inner.push({ geo: B(0.4, 0.4, l - 0.1), color: 0x8f959b, x: sx * 1.15, y: FLOOR + 0.22, z: zc });
  };
  const runs = [];
  let a = z0 + 0.25;
  for (const d of doors) { runs.push([a, d - 0.8]); a = d + 0.8; }
  runs.push([a, cab ? z1 - 1.75 : z1 - 0.25]);
  for (const [p, q] of runs) if (q - p > 0.9) for (const sx of [-1, 1]) {
    if (!cab && Math.abs((p + q) / 2) < 1.2) { bench(p, (p + q) / 2 - 0.95, sx); bench((p + q) / 2 + 0.95, q, sx); }   // (the display case in the middle)
    else bench(p, q, sx);
  }
  for (const d of doors) for (const e of [-1, 1]) inner.push({ geo: C(0.022, 2.1, 10), color: 0xdde1e5, x: 0, y: FLOOR + 1.05, z: d + e * 0.95 });
  for (const s of [-1, 1]) inner.push({ geo: C(0.018, len - 0.8, 10), color: 0xdde1e5, x: s * 0.68, y: 2.75, rx: Math.PI / 2 });
  // the route map strip over each door, inside
  // the end walls (a gangway opening; on a cab car the back end only: the front is the nose)
  for (const e of cab ? [-1] : [-1, 1]) {
    for (const s of [-1, 1]) inner.push({ geo: B(0.78, EAVE - FLOOR, 0.06), color: 0xe3e6e8, x: s * 1.0, y: (EAVE + FLOOR) / 2, z: e * (ZB - 0.03) });
    inner.push({ geo: B(1.3, EAVE - 2.95 + 0.4, 0.06), color: 0xe3e6e8, y: 2.95, z: e * (ZB - 0.03) });
    body.push({ geo: B(1.5, 2.3, MONO.GAP + 0.02), color: 0x1d1f22, y: FLOOR + 1.12, z: e * (ZB + MONO.GAP / 2) });   // the bellows
    // the outside of the end wall round the bellows
    for (const s of [-1, 1]) body.push({ geo: B(0.66, EAVE - SILL, 0.04), color: 0x2a2d31, x: s * 1.09, y: (EAVE + SILL) / 2, z: e * (ZB + 0.01) });
    body.push({ geo: B(2.84, FLOOR - SILL, 0.04), color: 0x2a2d31, y: (FLOOR + SILL) / 2, z: e * (ZB + 0.01) });
  }
  const glass = [];
  for (const s of [-1, 1]) glass.push({ geo: B(0.03, 1.22, len - 0.5), color: 0xffffff, x: s * (HW - 0.03), y: 1.8 });
  const out = { body: mergeParts(body), inner: mergeParts(inner), glow: mergeParts(glow), glass: mergeParts(glass), doors, ZB };
  if (cab) {
    // the dashboard ledge under the windscreen, a seat row facing forward behind it
    const dash = [
      { geo: B(2.5, 0.08, 0.9), color: 0x2a2e33, y: FLOOR + 0.78, z: ZB + 0.55 },
      { geo: B(2.5, 0.78, 0.08), color: 0x2a2e33, y: FLOOR + 0.39, z: ZB + 0.12 },
      { geo: B(2.3, 0.05, 1.1), color: 0x3f454c, y: FLOOR, z: ZB + 0.55 },
    ];
    for (const sx of [-0.72, 0.72]) { dash.push({ geo: B(1.05, 0.1, 0.5), color: seat, x: sx, y: FLOOR + 0.46, z: ZB - 1.2 }); dash.push({ geo: B(1.05, 0.6, 0.08), color: seat, x: sx, y: FLOOR + 0.85, z: ZB - 1.48, rx: -0.12 }); dash.push({ geo: B(0.9, 0.42, 0.42), color: 0x8f959b, x: sx, y: FLOOR + 0.21, z: ZB - 1.2 }); }
    out.dash = mergeParts(dash);
  }
  SHAPES.set(key, out);
  return out;
}

const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const WS_GLASS = new THREE.MeshPhysicalMaterial({ color: 0x1e2a35, metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.4, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, depthWrite: false });
WS_GLASS.envMapIntensity = 2.0;
const NOSE_IN = new THREE.MeshStandardMaterial({ color: 0x9a9ea2, emissive: 0x7c8084, roughness: 0.9, side: THREE.BackSide });   // (lit from inside: a pale trim, not the ground's green)
const LAMP = new THREE.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false });
// ---- the race TV screens in every car (one picture and one caption strip for all of them) ----
// MONO_TV.picture.map is the live race (a render target's texture, set by whoever renders it) or a still card;
// MONO_TV.caption.map a strip with what is on (cotamonorail.js draws it). Both are shared, so one update shows everywhere.
export const MONO_TV = {
  picture: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  caption: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
};
const TV_W = 0.96, TV_H = 0.54, TV_CAP = 0.1;
const TV_PIC = new THREE.PlaneGeometry(TV_W, TV_H), TV_STRIP = new THREE.PlaneGeometry(TV_W, TV_CAP);
// one screen: a black bezel, the picture and the caption strip under it, facing +z in its own frame
function raceScreen(group, x, y, z, ry, tilt, k = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(tilt, ry, 0, 'YXZ'); g.scale.setScalar(k);
  const bez = new THREE.Mesh(B(TV_W + 0.08, TV_H + TV_CAP + 0.1, 0.05), INTERIOR_MAT);
  { const c = new Float32Array(bez.geometry.attributes.position.count * 3); c.fill(0.04); bez.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  bez.position.set(0, -TV_CAP / 2, -0.03);
  const pic = new THREE.Mesh(TV_PIC, MONO_TV.picture); pic.position.z = 0.001;
  const cap = new THREE.Mesh(TV_STRIP, MONO_TV.caption); cap.position.set(0, -(TV_H + TV_CAP) / 2 - 0.005, 0.001);
  g.add(bez, pic, cap); group.add(g);
  return g;
}
const CASE_GLASS = new THREE.MeshPhysicalMaterial({ color: 0xeaf4ff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
const legoCache = new Map();
function legoModel(o, unit) {
  const key = [o.base, o.accent, o.helmet, unit].join('/');
  if (!legoCache.has(key)) legoCache.set(key, legoF1Car({ base: o.base, accent: o.accent, helmet: o.helmet, unit, number: 1 }));
  const g = legoCache.get(key).clone();                  // (shares the geometry)
  return g;
}

export function buildMonorailCar(opts = {}) {
  const o = { cab: false, base: 0xff8000, accent: 0x17181b, team: 'Papaya Racing', model: 'MCL40', number: '101', line: 'FAN ZONE ⇄ SUPPORT PADDOCK', ...opts };
  o.lego = o.lego || { base: o.base, accent: o.accent, helmet: 0xf2cd37 };
  o.key = o.key || [o.cab ? 'c' : 'm', o.base, o.accent, o.team, o.number].join('-');
  const len = o.cab ? MONO.CAB_BODY : MONO.MID_BODY;
  const S = shapes(len, o.cab), ZB = S.ZB;
  const group = new THREE.Group();
  const body = new THREE.Mesh(S.body, TRAIN_MAT); body.castShadow = true; body.receiveShadow = true;
  group.add(body, new THREE.Mesh(S.inner, INTERIOR_MAT), new THREE.Mesh(S.glow, GLOW_MAT));
  addPaintedSides(group, sideSpec(o, -ZB, ZB, S.doors), HW);
  const sg = new THREE.Mesh(S.glass, COACH_GLASS); sg.renderOrder = 2; group.add(sg);
  const out = { group, length: len + (o.cab ? MONO.NOSE : 0), body: len, floorY: FLOOR, interior: { floorY: FLOOR, halfW: 1.1 } };
  if (o.cab) {
    const N = noseGeometry(ZB, MONO.NOSE);
    const nb = new THREE.Mesh(paintNose(N.body, o), TRAIN_MAT); nb.castShadow = true;
    const ws = new THREE.Mesh(N.glass, WS_GLASS); ws.renderOrder = 3; ws.userData.noAO = true;
    const fair = new THREE.Mesh(fairingGeo(ZB), TRAIN_MAT); fair.castShadow = true;
    { const p = fair.geometry.attributes.position, c = new Float32Array(p.count * 3); c.fill(0.09); fair.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    group.add(nb, new THREE.Mesh(N.body, NOSE_IN), ws, fair, new THREE.Mesh(S.dash, INTERIOR_MAT));
    // head lamps low on the nose, and a lit name over the windscreen
    for (const s of [-1, 1]) for (const dx of [0.12]) {
      const p = nosePoint(ZB, MONO.NOSE, s * (0.72 + dx), 0.98, 0.95), q = nosePoint(ZB, MONO.NOSE, s * (0.72 + dx), 0.98, 0.97), r = nosePoint(ZB, MONO.NOSE, s * (0.74 + dx), 1.0, 0.95);
      const n = new THREE.Vector3().subVectors(q, p).cross(new THREE.Vector3().subVectors(r, p)).normalize(); if (n.z < 0) n.negate();
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.075, 18), LAMP); l.position.copy(p).addScaledVector(n, 0.012); l.lookAt(p.clone().add(n)); group.add(l);
    }
    { const p = nosePoint(ZB, MONO.NOSE, 0, 2.95, 0.55); const m = sign(group, 'TX Speedway EXPRESS', '#050607', '#ffb21e', 1.2, 0.2, p.x, p.y - 0.06, p.z - 0.02, 0, { lit: true }); if (m) m.rotation.x = -0.55; }
    // a Brick Blocks F1 car on the dashboard ledge, looking out of the windscreen
    const dl = legoModel(o.lego, 0.0085); dl.position.set(0, FLOOR + 0.83, ZB + 0.55); group.add(dl);
    out.eye = new THREE.Vector3(0, FLOOR + 1.4, ZB - 0.95);     // at the front, in the middle: the whole windscreen
    // the race TV hanging from the ceiling at the front, tipped down to the front seats (over the windscreen's top)
    out.tv = [raceScreen(group, 0, FLOOR + 1.92, ZB - 0.25, Math.PI, 0.25, 0.75)];
    group.add(new THREE.Mesh(mergeParts([{ geo: B(0.06, 0.3, 0.06), color: 0x2a2d31, y: TOP - 0.25, z: ZB - 0.25 }]), INTERIOR_MAT));
    out.nose = { z: ZB + MONO.NOSE };
  } else {
    // the display case in the middle of the car: a Brick Blocks F1 car on a turntable plinth under glass
    const parts = [
      { geo: B(0.72, 0.8, 1.44), color: 0x17181b, y: FLOOR + 0.4 },
      { geo: B(0.76, 0.04, 1.48), color: 0xc9a227, y: FLOOR + 0.82 },
      { geo: C(0.34, 0.03, 32), color: 0xf4f4f4, y: FLOOR + 0.855 },
    ];
    const pm = new THREE.Mesh(mergeParts(parts), INTERIOR_MAT); group.add(pm);
    const cg = new THREE.Mesh(B(0.7, 0.5, 1.42), CASE_GLASS); cg.position.y = FLOOR + 1.09; cg.renderOrder = 4; group.add(cg);
    const car = legoModel(o.lego, 0.018); car.position.set(0, FLOOR + 0.87, 0); group.add(car);
    out.display = car;
    // a race TV hanging from the ceiling near each end, facing the middle of the car
    out.tv = [-1, 1].map((e) => raceScreen(group, 0, EAVE - 0.1, e * (ZB - 1.1), e > 0 ? Math.PI : 0, 0.12));
    sign(group, `${o.team.toUpperCase()} ${o.model} · Brick Blocks`, '#17181b', '#ffd500', 0.66, 0.11, 0.37, FLOOR + 0.6, 0, Math.PI / 2, { lit: true });
  }
  group.traverse((m) => { if (m.isMesh) { m.userData.noCull = true; m.__noCull = true; } });
  return out;
}

// ---------------------------------------------------------------- the guideway
// pts: [{ x, y (beam top), z, yaw }] along the line; off: how far across (+ is the right of the way it runs)
export function beamGeometry(pts, off, color = 0xd8d4cc) {
  const hw = MONO.BEAM_W / 2, D = MONO.BEAM_D;
  const sec = [[-hw, -D], [hw, -D], [hw, -0.05], [hw - 0.05, 0], [-hw + 0.05, 0], [-hw, -0.05]];   // round the outside, closed
  const pos = [], nor = [], col = [];
  const c = new THREE.Color(color), ct = new THREE.Color(mix(color, 0x5a5650, 0.35));
  const P = (p, i) => { const r = [Math.cos(p.yaw), -Math.sin(p.yaw)]; const [sx, sy] = sec[i]; return [p.x + r[0] * (off + sx), p.y + sy, p.z + r[1] * (off + sx)]; };
  for (let k = 1; k < pts.length; k++) {
    const p0 = pts[k - 1], p1 = pts[k];
    for (let i = 0; i < sec.length; i++) {
      const j = (i + 1) % sec.length;
      const a = P(p0, i), b = P(p0, j), cc = P(p1, i), d = P(p1, j);
      // the face's outward normal: the section edge's outward side (sec runs anticlockwise), turned into the world
      const ex = sec[j][0] - sec[i][0], ey = sec[j][1] - sec[i][1], el = Math.hypot(ex, ey), nsx = ey / el, nsy = -ex / el;
      const ya = (p0.yaw + p1.yaw) / 2, nn = new THREE.Vector3(Math.cos(ya) * nsx, nsy, -Math.sin(ya) * nsx);
      const cr = new THREE.Vector3().subVectors(new THREE.Vector3(...cc), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)));
      const tri = cr.dot(nn) >= 0 ? [a, cc, b, b, cc, d] : [a, b, cc, b, d, cc];
      const tint = (i === 3) ? ct : c;                      // the running surface wears darker
      for (const v of tri) { pos.push(...v); nor.push(nn.x, nn.y, nn.z); col.push(tint.r, tint.g, tint.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
// One column: a round concrete shaft on a footing, flaring into a T cap that carries both beams. spread: the beams'
// distance from the middle. topY: the underside of the beams.
export function pierParts(parts, x, z, gy, topY, yaw, spread = 2.0) {
  const capH = 1.1, shaftTop = topY - capH, h = shaftTop - gy;
  const CONC = 0xcfcac1;
  parts.push({ geo: C(1.25, 0.5, 24), color: 0xb9b4ab, x, y: gy + 0.1, z });                      // the footing
  parts.push({ geo: C(0.72, h, 24), color: CONC, x, y: gy + h / 2, z });                          // the shaft
  parts.push({ geo: new THREE.CylinderGeometry(1.05, 0.72, 0.9, 24), color: CONC, x, y: shaftTop - 0.35, z });   // its flared head
  const c = Math.cos(yaw), s = -Math.sin(yaw);
  parts.push({ geo: B(spread * 2 + 1.6, capH, 1.5), color: CONC, x, y: topY - capH / 2, z, ry: yaw });   // the T cap
  for (const e of [-1, 1]) parts.push({ geo: B(0.9, 0.08, 0.9), color: 0x3a3c40, x: x + c * e * spread, y: topY - 0.04, z: z + s * e * spread, ry: yaw });   // bearings
}

// ---------------------------------------------------------------- the station
// An elevated terminal: two side platforms outside the two beam ends, a vaulted white roof over the lot, glass walls
// with platform screens, and at the far end (−z) a concourse across the beam ends with escalators down to a glass
// entrance hall on the ground. Its own frame: z along the line (+z toward the rest of the line), x across, y = 0 the
// ground at the station's middle. o: { len, spread, beamY (beam top over the ground), name, sub, color, ads: [] }
// -> { group, parts (merged already), blockers: [[x, z, halfW, halfL, topY]], entrance: { x, z }, platformY, legoAt }
export function buildMonorailStation(o) {
  const { len = 52, spread = 2.0, beamY = 9.6, name = 'TX Speedway EXPRESS', sub = '', color = 0xc8102e } = o;
  const group = new THREE.Group(), parts = [], glass = [], glow = [], blockers = [], walks = [];
  const PY = beamY + FLOOR;                                        // the platform floor
  const E0 = spread + HW + 0.08, E1 = E0 + 4.2;                    // a platform from its edge out
  const Z0 = -len / 2, Z1 = len / 2;
  const WHITE = 0xf2f3f1, STEEL = 0xbfc4c9, DARK = 0x2a2d31, CONC = 0xcfcac1;
  // o.through: a stop in the middle of the line. No buffer stops or end concourse (the beams run on through it); each
  // platform has its own stair from its own hall on the ground, up the outside to a landing at the +z end.
  const TH = !!o.through, GAP0 = Z1 - 4;                           // (the outer wall's opening onto that landing)
  // the platforms and the concourse across the end
  for (const s of [-1, 1]) {
    const xc = s * (E0 + E1) / 2;
    parts.push({ geo: B(E1 - E0, 0.5, len), color: CONC, x: xc, y: PY - 0.25, z: 0 });
    parts.push({ geo: B(E1 - E0, 0.02, len), color: 0x8e9196, x: xc, y: PY + 0.01, z: 0 });
    parts.push({ geo: B(0.5, 0.025, len), color: 0xf2cd37, x: s * (E0 + 0.45), y: PY + 0.02, z: 0 });   // the yellow line
    // columns down to the ground, every 9 m, under the outer edge
    for (let z = Z0 + 3; z <= Z1 - 2; z += 9) { parts.push({ geo: C(0.32, PY - 0.5, 16), color: CONC, x: s * (E1 - 0.7), y: (PY - 0.5) / 2, z }); blockers.push([s * (E1 - 0.7), z, 0.4, 0.4, PY]); }
    // the platform screen: glass panels on a steel frame, doors where the train's doors stop
    for (let z = Z0 + 0.5; z < Z1 - 0.5; z += 2.0) {
      glass.push({ geo: B(0.03, 1.9, 1.9), color: 0xffffff, x: s * (E0 + 0.18), y: PY + 1.05, z: z + 1.0 });
      parts.push({ geo: B(0.08, 2.1, 0.08), color: STEEL, x: s * (E0 + 0.18), y: PY + 1.05, z });
    }
    parts.push({ geo: B(0.1, 0.12, len - 1), color: STEEL, x: s * (E0 + 0.18), y: PY + 2.08, z: 0 });
    walks.push([xc, 0, (E1 - E0) / 2, len / 2, PY, PY - 1.2]);                         // you can walk the platform
    blockers.push([s * (E0 + 0.18), 0, 0.12, len / 2, PY + 2.1, PY - 0.6]);              // the screen keeps you off the beam
    if (!TH) blockers.push([s * (E1 - 0.05), 0, 0.12, len / 2, PY + 4.2, PY - 0.6]);    // the outer glass wall
    else blockers.push([s * (E1 - 0.05), (Z0 + GAP0) / 2, 0.12, (GAP0 - Z0) / 2, PY + 4.2, PY - 0.6]);
    // the outer wall: glass from the floor to the roof, mullions
    for (let z = Z0; z < Z1; z += 3) {
      if (TH && z + 3 > GAP0) { parts.push({ geo: B(0.12, 4.2, 0.12), color: WHITE, x: s * (E1 - 0.05), y: PY + 2.1, z: GAP0 }); break; }
      glass.push({ geo: B(0.04, 4.0, 2.9), color: 0xffffff, x: s * (E1 - 0.05), y: PY + 2.1, z: z + 1.5 });
      parts.push({ geo: B(0.12, 4.2, 0.12), color: WHITE, x: s * (E1 - 0.05), y: PY + 2.1, z });
    }
    // benches, the line map, a clock, adverts on the outer wall
    for (const z of [Z0 + 10, 0, Z1 - 10]) { parts.push({ geo: B(0.5, 0.08, 2.4), color: 0x9aa0a6, x: s * (E1 - 0.6), y: PY + 0.46, z }); parts.push({ geo: B(0.08, 0.42, 2.3), color: 0x5a5f66, x: s * (E1 - 0.6), y: PY + 0.21, z }); }
    (o.ads || ['cota', 'gabico']).forEach((kind, i) => lightbox(group, kind, 1.2, 1.8, s * (E1 - 0.12), PY + 1.4, (i ? 1 : -1) * len * 0.22, s > 0 ? -Math.PI / 2 : Math.PI / 2));
  }
  // the concourse deck across the end of the beams, where the escalators arrive
  const CZ0 = TH ? Z0 : Z0 - 8;
  if (!TH) {
  parts.push({ geo: B(E1 * 2, 0.5, 8), color: CONC, x: 0, y: PY - 0.25, z: Z0 - 4 });
  parts.push({ geo: B(E1 * 2, 0.02, 8), color: 0x8e9196, x: 0, y: PY + 0.01, z: Z0 - 4 });
  parts.push({ geo: B(2 * E0 - 0.2, 1.2, 0.3), color: 0xf2cd37, x: 0, y: PY + 0.6, z: Z0 - 0.15 });          // the buffer stop wall at the beam ends
  for (const x of [-E0 + 0.4, 0, E0 - 0.4]) parts.push({ geo: C(0.4, PY - 0.5, 16), color: CONC, x, y: (PY - 0.5) / 2, z: Z0 - 5.5 });
  for (const x of [-E0 + 0.4, 0, E0 - 0.4]) blockers.push([x, Z0 - 5.5, 0.5, 0.5, PY]);
  walks.push([0, Z0 - 4, E1, 4, PY, PY - 1.2]);
  blockers.push([0, Z0 - 0.15, E0 - 0.1, 0.15, PY + 1.2, PY - 0.6]);                    // the buffer wall
  for (const s of [-1, 1]) {                                                             // the concourse's glass sides
    glass.push({ geo: B(0.04, 4.0, 8), color: 0xffffff, x: s * (E1 - 0.05), y: PY + 2.1, z: Z0 - 4 });
    blockers.push([s * (E1 - 0.05), Z0 - 4, 0.12, 4, PY + 4.2, PY - 0.6]);
  }
  // the end glass, with the opening where the escalators and the stair come up (x −2.4 … 2.7)
  for (const [xa, xb] of [[-E1, -2.4], [2.7, E1]]) {
    glass.push({ geo: B(xb - xa - 0.1, 4.0, 0.04), color: 0xffffff, x: (xa + xb) / 2, y: PY + 2.1, z: CZ0 + 0.05 });
    blockers.push([(xa + xb) / 2, CZ0 + 0.05, (xb - xa) / 2, 0.12, PY + 4.2, PY - 0.6]);
  }
  }
  departureBoard(group, [['NOW', o.dest || 'SUPPORT PADDOCK', 'BOARDING'], ['+3 MIN', o.dest || 'SUPPORT PADDOCK', 'ON TIME']], 4.2, 0, PY + 3.2, TH ? Z0 + 0.6 : Z0 - 0.6, 0, 'TX Speedway EXPRESS');
  clock(group, 0.45, E0 + 1.6, PY + 3.4, TH ? Z0 + 0.7 : Z0 - 0.5, 0);
  // the roof: a shallow white vault over everything, on arched ribs, with a lit strip along the middle
  const RW = E1 + 0.6, RISE = 2.4, RY = PY + 4.2;
  const arc = []; for (let i = 0; i <= 16; i++) { const t = -1 + 2 * i / 16; arc.push([t * RW, RY + RISE * (1 - t * t)]); }
  const roofTop = arc.map(([x, y]) => [x, y + 0.12]);
  parts.push({ geo: sweepGeo([...roofTop, ...arc.slice().reverse()], CZ0 - 1, Z1 + 1, new THREE.Vector3(0, RY + RISE / 2, 0), true), color: WHITE });
  for (let z = CZ0; z <= Z1 + 0.5; z += 5) {
    for (let i = 0; i < 16; i++) { const [xa, ya] = arc[i], [xb, yb] = arc[i + 1]; const l = Math.hypot(xb - xa, yb - ya); parts.push({ geo: B(l + 0.05, 0.3, 0.2), color: STEEL, x: (xa + xb) / 2, y: (ya + yb) / 2 - 0.15, z, rz: Math.atan2(yb - ya, xb - xa) }); }
    for (const s of [-1, 1]) parts.push({ geo: B(0.22, RY - PY, 0.22), color: STEEL, x: s * (E1 - 0.05), y: PY + (RY - PY) / 2, z });
  }
  glow.push({ geo: B(0.5, 0.04, Z1 - CZ0), color: 0xfff6e2, x: 0, y: RY + RISE - 0.08, z: (CZ0 + Z1) / 2 });
  for (const s of [-1, 1]) glow.push({ geo: B(0.3, 0.04, len), color: 0xfff6e2, x: s * (E0 + 2.2), y: RY + RISE * 0.55, z: 0 });
  // the fascia along each side with the station's name, a red F1 stripe and chequers
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.25, 1.1, Z1 - CZ0 + 2), color: 0x17181b, x: s * (RW + 0.1), y: RY - 0.1, z: (CZ0 + Z1) / 2 });
    parts.push({ geo: B(0.27, 0.16, Z1 - CZ0 + 2), color, x: s * (RW + 0.1), y: RY - 0.6, z: (CZ0 + Z1) / 2 });
    sign(group, name, '#17181b', '#ffffff', 16, 0.9, s * (RW + 0.25), RY - 0.05, (CZ0 + Z1) / 2, s > 0 ? Math.PI / 2 : -Math.PI / 2, { lit: true, sub });
  }
  // under the platforms: a soffit so the deck reads as one slab from below
  for (const s of [-1, 1]) parts.push({ geo: B(E1 - E0 + 0.2, 0.3, len), color: 0xb9b4ab, x: s * (E0 + E1) / 2, y: PY - 0.65, z: 0 });
  const halls = [];
  if (TH) {
    // ---- a stair up the outside of each platform, from a small glass hall on the ground ----
    // Two flights of real steps (a tread and riser each, 0.175 m) with a half landing, glass balustrades and a steel
    // handrail all the way, arriving on a landing that is the platform floor carried out through the outer wall: the
    // same slab, the same finish, level with it, under a canopy that carries on the station roof.
    const ANG = 33 * Math.PI / 180, MID = 2.2;                        // the flights' pitch; the half landing's length
    const H1 = PY / 2, RUN1 = H1 / Math.tan(ANG), SZ1 = GAP0, SZ0 = SZ1 - 2 * RUN1 - MID;
    const NS = Math.round(H1 / 0.175), RISE = H1 / NS, TREAD = RUN1 / NS;
    const HW2 = 3.4, HD = 5.5, HH = 4.2, HZ = SZ0 - HD + 1.5;
    // the flights: [z at the foot, y at the foot]
    const FL = [[SZ0, 0], [SZ0 + RUN1 + MID, H1]];
    for (const s of [-1, 1]) {
      const XA = E1 + 1.4, XB = E1 + 3.6, W = XB - XA, XC = s * (XA + XB) / 2;
      const slope = Math.atan2(H1, RUN1), Lf = Math.hypot(RUN1, H1);
      for (const [z0, y0] of FL) {
        const zm = z0 + RUN1 / 2, ym = y0 + H1 / 2;
        for (let i = 0; i < NS; i++) {                                    // the steps
          const zt = z0 + TREAD * (i + 0.5), yt = y0 + RISE * (i + 1);
          parts.push({ geo: B(W, 0.05, TREAD + 0.03), color: 0x9aa0a6, x: XC, y: yt - 0.025, z: zt });
          parts.push({ geo: B(W, RISE, 0.04), color: 0xcfd3d6, x: XC, y: yt - RISE / 2, z: z0 + TREAD * i + 0.02 });
          parts.push({ geo: B(W - 0.1, 0.012, 0.05), color: 0xf2cd37, x: XC, y: yt + 0.006, z: z0 + TREAD * i + 0.05 });   // nosing
        }
        parts.push({ geo: B(W + 0.3, 0.35, Lf), color: STEEL, x: XC, y: ym - 0.35, z: zm, rx: -slope });                // the stringer
        for (const e of [-1, 1]) {                                        // glass balustrades with a handrail on top
          glass.push({ geo: B(0.03, 0.95, Lf), color: 0xffffff, x: XC + e * (W / 2 + 0.05), y: ym + 0.55, z: zm, rx: -slope });
          parts.push({ geo: C(0.035, Lf, 10), color: STEEL, x: XC + e * (W / 2 + 0.05), y: ym + 1.05, z: zm, rx: Math.PI / 2 - slope });
          for (let k = 0; k <= 3; k++) { const t = k / 3; parts.push({ geo: B(0.05, 1.05, 0.05), color: STEEL, x: XC + e * (W / 2 + 0.05), y: y0 + H1 * t + 0.52, z: z0 + RUN1 * t }); }
        }
        for (let i = 0; i < 10; i++) { const z = z0 + RUN1 * (i + 0.5) / 10, y = y0 + H1 * (i + 0.5) / 10; for (const x of [s * (XA - 0.1), s * (XB + 0.1)]) blockers.push([x, z, 0.12, RUN1 / 20 + 0.05, y + 1.4, y - 0.4]); }
        for (let i = 0; i < NS; i++) { const top = y0 + RISE * (i + 1), z = z0 + TREAD * (i + 0.5); walks.push([XC, z, W / 2, TREAD / 2 + 0.02, top, top - 0.75]); }
      }
      // the half landing, on two columns, with its own balustrade round the outside
      { const z0 = SZ0 + RUN1, zc = z0 + MID / 2;
        parts.push({ geo: B(W + 0.3, 0.3, MID + 0.1), color: CONC, x: XC, y: H1 - 0.15, z: zc });
        parts.push({ geo: B(W, 0.02, MID), color: 0x8e9196, x: XC, y: H1 + 0.01, z: zc });
        walks.push([XC, zc, W / 2, MID / 2 + 0.05, H1, H1 - 0.75]);
        for (const e of [-1, 1]) { glass.push({ geo: B(0.03, 0.95, MID), color: 0xffffff, x: XC + e * (W / 2 + 0.05), y: H1 + 0.55, z: zc }); parts.push({ geo: B(0.07, 0.07, MID), color: STEEL, x: XC + e * (W / 2 + 0.05), y: H1 + 1.05, z: zc }); blockers.push([XC + e * (W / 2 + 0.1), zc, 0.12, MID / 2, H1 + 1.4, H1 - 0.4]); }
        for (const zz of [z0 + 0.3, z0 + MID - 0.3]) { parts.push({ geo: C(0.2, H1 - 0.3, 14), color: CONC, x: XC, y: (H1 - 0.3) / 2, z: zz }); blockers.push([XC, zz, 0.25, 0.25, H1 - 0.3]); }
      }
      // the top landing: the platform floor carried out through the opening in the outer wall, level with it
      const XL0 = E1 - 0.1, XL1 = XB + 0.25, LX = s * (XL0 + XL1) / 2, LW = XL1 - XL0, ZL0 = SZ1, ZL1 = Z1 + 0.25, LZ = (ZL0 + ZL1) / 2, LL = ZL1 - ZL0;
      parts.push({ geo: B(LW, 0.5, LL), color: CONC, x: LX, y: PY - 0.25, z: LZ });
      parts.push({ geo: B(LW, 0.02, LL), color: 0x8e9196, x: LX, y: PY + 0.01, z: LZ });
      walks.push([LX, LZ, LW / 2, LL / 2, PY, PY - 1.2]);
      parts.push({ geo: C(0.32, PY - 0.5, 16), color: CONC, x: s * (XB - 0.3), y: (PY - 0.5) / 2, z: Z1 - 0.4 }); blockers.push([s * (XB - 0.3), Z1 - 0.4, 0.4, 0.4, PY - 0.5]);
      // its glass balustrade: along the outside, across the end, and over the drop beside the stair's head
      for (const [x, z, hw, hl] of [[s * XL1, LZ, 0, LL / 2], [LX, ZL1, LW / 2, 0], [s * (XL0 + XA - 0.1) / 2 + s * 0.05, ZL0, (XA - XL0) / 2, 0]]) {
        glass.push({ geo: B(hw * 2 + 0.03, 1.0, hl * 2 + 0.03), color: 0xffffff, x, y: PY + 0.55, z });
        parts.push({ geo: B(hw * 2 + 0.07, 0.07, hl * 2 + 0.07), color: STEEL, x, y: PY + 1.08, z });
        blockers.push([x, z, hw + 0.1, hl + 0.1, PY + 1.1, PY - 0.6]);
      }
      // a canopy over the landing and the top of the stair, at the station's eaves, white edge like the roof
      parts.push({ geo: B(LW + 0.4, 0.18, LL + 3.6), color: WHITE, x: LX, y: PY + 4.2, z: LZ - 1.6 });
      glow.push({ geo: B(LW - 0.6, 0.03, 0.3), color: 0xfff6e2, x: LX, y: PY + 4.1, z: LZ });
      for (const zz of [ZL1 - 0.1]) parts.push({ geo: B(0.1, 4.2, 0.1), color: WHITE, x: s * (XL1 - 0.05), y: PY + 2.1, z: zz });
      // the hall round the foot of the stair, its door on the -z side
      parts.push({ geo: B(HW2 * 2 + 0.6, 0.25, HD * 2 + 0.6), color: WHITE, x: XC, y: HH + 0.12, z: HZ });
      parts.push({ geo: B(HW2 * 2, 0.12, HD * 2), color: 0x8e9196, x: XC, y: 0.06, z: HZ });
      for (const [x, z] of [[-HW2, -HD], [HW2, -HD], [-HW2, HD], [HW2, HD]]) parts.push({ geo: B(0.3, HH, 0.3), color: WHITE, x: XC + x, y: HH / 2, z: HZ + z });
      for (const e of [-1, 1]) { glass.push({ geo: B(0.05, HH - 0.2, HD * 2), color: 0xffffff, x: XC + e * HW2, y: HH / 2, z: HZ }); blockers.push([XC + e * HW2, HZ, 0.15, HD, HH]); }
      for (const e of [-1, 1]) {
        glass.push({ geo: B(HW2 - 1.3, HH - 0.2, 0.05), color: 0xffffff, x: XC + e * (HW2 + 1.3) / 2, y: HH / 2, z: HZ - HD });
        blockers.push([XC + e * (HW2 + 1.3) / 2, HZ - HD, (HW2 - 1.3) / 2, 0.15, HH]);
        parts.push({ geo: B(0.2, HH, 0.2), color: WHITE, x: XC + e * 1.3, y: HH / 2, z: HZ - HD });
      }
      walks.push([XC, HZ, HW2, HD, 0.12, null]);
      parts.push({ geo: B(0.8, 1.8, 0.6), color: 0x17181b, x: XC - s * (HW2 - 0.8), y: 0.9, z: HZ - 2.5 }); glow.push({ geo: B(0.6, 0.5, 0.02), color: 0x6fc3ff, x: XC - s * (HW2 - 0.8), y: 1.35, z: HZ - 2.19 });
      glow.push({ geo: B(HW2 * 2 - 1, 0.04, 0.3), color: 0xfff6e2, x: XC, y: HH - 0.05, z: HZ });
      sign(group, o.hallName || name, '#c8102e', '#ffffff', 6.2, 0.8, XC, HH + 0.7, HZ - HD - 0.35, Math.PI, { lit: true, sub: 'MONORAIL · PRESS E INSIDE TO RIDE' });
      halls.push({ side: s, entrance: { x: XC, z: HZ + 1 }, door: { x: XC, z: HZ - HD - 1.5 } });
    }
  } else {
  // ---- the escalators: two side by side and a stair, from the ground beyond the end up to the concourse ----
  const RUN = (PY - 0.1) / Math.tan(30 * Math.PI / 180), EZ1 = CZ0, EZ0 = CZ0 - RUN;   // 30° escalators
  const slope = Math.atan2(PY, RUN), L = Math.hypot(RUN, PY);
  for (const [x, w, col] of [[-1.6, 1.2, 0x2b2e33], [0, 1.2, 0x2b2e33], [1.8, 1.6, 0x9aa0a6]]) {
    parts.push({ geo: B(w, 0.06, L), color: col, x, y: PY / 2 - 0.2, z: (EZ0 + EZ1) / 2, rx: -slope });
    for (const e of [-1, 1]) parts.push({ geo: B(0.12, 1.0, L), color: 0xd9dde1, x: x + e * (w / 2 + 0.06), y: PY / 2 + 0.55, z: (EZ0 + EZ1) / 2, rx: -slope });
    for (const e of [-1, 1]) parts.push({ geo: B(0.09, 0.09, L), color: 0x111214, x: x + e * (w / 2 + 0.06), y: PY / 2 + 1.07, z: (EZ0 + EZ1) / 2, rx: -slope });
  }
  // steps on the stair lane and the escalators' moving treads (a tread and riser every ~0.2 m), yellow nosings
  { const n = Math.round(PY / 0.2), rise = PY / n, tr = RUN / n;
    for (const [x, w, c1, c2] of [[-1.6, 1.2, 0x3a3d42, 0x24262a], [0, 1.2, 0x3a3d42, 0x24262a], [1.8, 1.6, 0x9aa0a6, 0xcfd3d6]]) for (let i = 0; i < n; i++) {
      const yt = rise * (i + 1), z = EZ0 + tr * i;
      parts.push({ geo: B(w, 0.05, tr + 0.02), color: c1, x, y: yt - 0.025, z: z + tr / 2 });
      parts.push({ geo: B(w, rise, 0.04), color: c2, x, y: yt - rise / 2, z: z + 0.02 });
      parts.push({ geo: B(w - 0.08, 0.012, 0.05), color: 0xf2cd37, x, y: yt + 0.006, z: z + 0.05 });
    } }
  // the truss under them, and a glass canopy over the top
  parts.push({ geo: B(5.4, 0.7, L), color: STEEL, x: 0.1, y: PY / 2 - 0.4, z: (EZ0 + EZ1) / 2, rx: -slope });
  glass.push({ geo: B(5.6, 0.04, L), color: 0xffffff, x: 0.1, y: PY / 2 + 2.6, z: (EZ0 + EZ1) / 2, rx: -slope });
  for (let k = 0; k <= 4; k++) { const t = k / 4, z = EZ0 + RUN * t, y = PY * t; for (const s of [-1, 1]) parts.push({ geo: B(0.1, 2.6, 0.1), color: STEEL, x: 0.1 + s * 2.75, y: y + 1.3, z }); }
  // posts under the escalator truss
  for (const t of [0.35, 0.7]) { const z = EZ0 + RUN * t, h = PY * t - 0.8; parts.push({ geo: B(0.5, h, 0.5), color: CONC, x: 0.1, y: h / 2, z }); blockers.push([0.1, z, 0.4, 0.4, h]); }
  // walk up (or down) them: a step every 0.25 m, rails each side
  {
    const n = Math.ceil(PY / 0.25), XA = -2.3, XB = 2.65;
    for (let i = 0; i < n; i++) {
      const top = PY * (i + 1) / n, z = EZ0 + RUN * (i + 0.5) / n;
      walks.push([(XA + XB) / 2, z, (XB - XA) / 2, RUN / n / 2 + 0.02, top, top - 0.75]);
    }
    for (let i = 0; i < 10; i++) {
      const z = EZ0 + RUN * (i + 0.5) / 10, y = PY * (i + 0.5) / 10;
      for (const x of [XA - 0.12, XB + 0.12]) blockers.push([x, z, 0.12, RUN / 20 + 0.05, y + 1.4, y - 0.4]);
    }
  }
  // ---- the entrance hall on the ground at the foot of the escalators ----
  const HZ = EZ0 - 4.5, HW2 = 6, HD = 7, HH = 4.2;
  parts.push({ geo: B(HW2 * 2 + 0.6, 0.25, HD * 2 + 0.6), color: WHITE, x: 0, y: HH + 0.12, z: HZ });
  parts.push({ geo: B(HW2 * 2, 0.12, HD * 2), color: 0x8e9196, x: 0, y: 0.06, z: HZ });
  for (const [x, z] of [[-HW2, -HD], [HW2, -HD], [-HW2, HD], [HW2, HD]]) parts.push({ geo: B(0.3, HH, 0.3), color: WHITE, x, y: HH / 2, z: HZ + z });
  for (const s of [-1, 1]) glass.push({ geo: B(0.05, HH - 0.2, HD * 2), color: 0xffffff, x: s * HW2, y: HH / 2, z: HZ });
  for (const s of [-1, 1]) {                                                             // the front glass, a doorway in the middle
    glass.push({ geo: B(HW2 - 1.6, HH - 0.2, 0.05), color: 0xffffff, x: s * (HW2 + 1.6) / 2, y: HH / 2, z: HZ - HD });
    blockers.push([s * (HW2 + 1.6) / 2, HZ - HD, (HW2 - 1.6) / 2, 0.15, HH]);
    parts.push({ geo: B(0.2, HH, 0.2), color: WHITE, x: s * 1.6, y: HH / 2, z: HZ - HD });
  }
  walks.push([0, HZ, HW2, HD, 0.12, null]);
  // the ticket gates across the hall, and a ticket machine each side
  for (let k = -2; k <= 2; k++) parts.push({ geo: B(0.25, 1.0, 1.3), color: 0x3a3d42, x: k * 1.1, y: 0.5, z: HZ + 1.5 });
  for (const s of [-1, 1]) { parts.push({ geo: B(0.8, 1.8, 0.6), color: 0x17181b, x: s * (HW2 - 1), y: 0.9, z: HZ - 2 }); glow.push({ geo: B(0.6, 0.5, 0.02), color: 0x6fc3ff, x: s * (HW2 - 1), y: 1.35, z: HZ - 1.69 }); }
  glow.push({ geo: B(HW2 * 2 - 1, 0.04, 0.3), color: 0xfff6e2, x: 0, y: HH - 0.05, z: HZ });
  for (const s of [-1, 1]) blockers.push([s * HW2, HZ, 0.15, HD, HH]);
  sign(group, name, color === 0xc8102e ? '#c8102e' : css(color), '#ffffff', 9, 0.9, 0, HH + 0.75, HZ - HD - 0.35, Math.PI, { lit: true, sub: 'MONORAIL · PRESS E INSIDE TO RIDE' });
  halls.push({ side: 0, entrance: { x: 0, z: HZ + 3.5 }, door: { x: 0, z: HZ - HD - 1.5 } });
  }
  // the merged meshes
  const pm = new THREE.Mesh(mergeParts(parts), PART_MAT); pm.castShadow = true; pm.receiveShadow = true; group.add(pm);
  const gm = new THREE.Mesh(mergeParts(glass), COACH_GLASS); gm.renderOrder = 2; group.add(gm);
  group.add(new THREE.Mesh(mergeParts(glow), GLOW_MAT));
  return {
    group, blockers, walks, platformY: PY,
    // where to press E up top (side: which platform, -1 / +1; 0 the concourse)
    platforms: TH ? [{ side: -1, x: -(E0 + E1) / 2, z: 0 }, { side: 1, x: (E0 + E1) / 2, z: 0 }] : [{ side: 0, x: 0, z: Z0 - 4 }, { side: -1, x: -(E0 + E1) / 2, z: 0 }, { side: 1, x: (E0 + E1) / 2, z: 0 }],
    halls,                                                    // [{ side, entrance (inside, past the gates), door (outside its front) }]
    entrance: halls[halls.length - 1].entrance, door: halls[halls.length - 1].door,
    legoAt: TH ? null : { x: -6 - 6, z: halls[0].entrance.z - 3.5 },   // where the life-size Brick Blocks car stands, beside the hall
  };
}

// ---------------------------------------------------------------- the die-cast
// A die-cast model of a train (or two, on the twin beams) at 1:100 on a black base with a gold plate, as parts for
// mergeParts / shopMesh. trains: [[{ c, a }, …four cars, front first], …]; front along +z, sitting on y = 0.
// o.scale: 0.01 is 1:100 (a 0.47 m model); o.lego: a little Brick Blocks-yellow brick car on each middle car's roof sign.
export function miniMonorailParts(trains, o = {}) {
  const S = o.scale ?? 0.01, parts = [];
  const { CAB_BODY: CB, MID_BODY: MB, NOSE, GAP, BEAM_W, BEAM_D } = MONO;
  const lens = [CB, MB, MB, CB], total = NOSE * 2 + CB * 2 + MB * 2 + GAP * 3;
  const BASE = 0.03, PIER = 0.06, BY = BASE + PIER + BEAM_D * S;    // the beam top over the bottom of the base
  const spread = trains.length > 1 ? 2.0 * S : 0;
  const L = total * S + 0.03, W = trains.length > 1 ? 0.12 : 0.085;
  parts.push({ geo: new THREE.BoxGeometry(W, BASE, L + 0.02), color: 0x17181b, y: BASE / 2 });
  parts.push({ geo: new THREE.BoxGeometry(0.06, 0.002, 0.012), color: 0xc9a227, x: 0, y: BASE + 0.001, z: L / 2 - 0.005 });   // the plate
  parts.push({ geo: new THREE.BoxGeometry(W + 0.002, 0.004, L + 0.022), color: 0xc8102e, y: BASE - 0.004 });                    // red F1 line
  for (const zp of [-L * 0.3, L * 0.3]) {                                                                                         // two T piers
    parts.push({ geo: new THREE.CylinderGeometry(0.006, 0.007, PIER, 12), color: 0xd8d4cc, y: BASE + PIER / 2, z: zp });
    parts.push({ geo: new THREE.BoxGeometry(spread * 2 + BEAM_W * S + 0.008, 0.006, 0.01), color: 0xd8d4cc, y: BASE + PIER - 0.003, z: zp });
  }
  trains.forEach((cars, k) => {
    const xo = trains.length > 1 ? (k ? -spread : spread) : 0;
    parts.push({ geo: new THREE.BoxGeometry(BEAM_W * S, BEAM_D * S, L), color: 0xd8d4cc, x: xo, y: BY - BEAM_D * S / 2 });
    let z = total * S / 2 - NOSE * S;                               // the front cab's front end
    cars.forEach(({ c, a }, i) => {
      const len = lens[i] * S, zc = z - len / 2, w = HW * 2 * S;
      const yb = BY + SILL * S, ye = BY + EAVE * S, yt = BY + TOP * S;
      parts.push({ geo: new THREE.BoxGeometry(w, ye - yb, len), color: c, x: xo, y: (yb + ye) / 2, z: zc });                       // the body
      parts.push({ geo: new THREE.BoxGeometry(w * 0.9, yt - ye, len), color: 0xf4f4f2, x: xo, y: (ye + yt) / 2, z: zc });            // the roof
      parts.push({ geo: new THREE.BoxGeometry(w + 0.0006, 0.8 * S, len * 0.92), color: 0x1d2228, x: xo, y: BY + (FLOOR + 1.15) * S, z: zc });            // windows
      parts.push({ geo: new THREE.BoxGeometry(w + 0.0008, 0.35 * S, len), color: a, x: xo, y: BY + (FLOOR + 0.25) * S, z: zc });      // the team stripe
      parts.push({ geo: new THREE.BoxGeometry(w + 0.0004, 0.5 * S, len), color: 0x202226, x: xo, y: BY + (SILL + 0.25) * S, z: zc });                    // carbon skirt
      for (let q = 0; q < 6; q++) parts.push({ geo: new THREE.BoxGeometry(w * 0.9 / 6, 0.05 * S, 0.3 * S), color: q % 2 ? 0x17181b : 0xffffff, x: xo - w * 0.45 + w * 0.9 / 12 * (2 * q + 1), y: yt + 0.02 * S, z: zc });   // chequers
      if (i === 0 || i === 3) {                                     // a rounded nose with a dark windscreen
        const sd = i === 0 ? 1 : -1, zn = zc + sd * len / 2;
        parts.push({ geo: new THREE.SphereGeometry(1, 18, 12), color: c, x: xo, y: (yb + yt) / 2 - 0.15 * S, z: zn, sx: w / 2, sy: (yt - yb) / 2, sz: NOSE * S });
        parts.push({ geo: new THREE.SphereGeometry(1, 18, 12), color: 0x1d2228, x: xo, y: BY + 2.2 * S, z: zn + sd * 0.25 * S, sx: w / 2 * 0.86, sy: 1.0 * S, sz: NOSE * S * 0.95 });
      }
      if (o.lego && (i === 1 || i === 2)) {                         // a tiny yellow brick car on the roof, like the cases inside
        parts.push({ geo: new THREE.BoxGeometry(w * 0.4, 0.004, len * 0.35), color: 0xffd500, x: xo, y: yt + 0.002, z: zc });
        for (const zz of [-1, 1]) for (const xx of [-1, 1]) parts.push({ geo: new THREE.CylinderGeometry(0.0014, 0.0014, 0.002, 8), color: 0xffd500, x: xo + xx * w * 0.1, y: yt + 0.005, z: zc + zz * len * 0.08 });
      }
      z -= len + GAP * S;
    });
  });
  return parts;
}
