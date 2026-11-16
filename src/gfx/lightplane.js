// gfx/lightplane.js — every small aeroplane in the game from one builder, at real size.
//   buildLightPlane({ type, color, accent, ...options }) -> { group, prop, props }
// Front is +z, y = 0 where the wheels (or floats) touch. `prop` / `props` are the propellers (turn rotation.z).
// Types (real light aircraft of each kind were the pattern):
//   'high'      four-seat high-wing single with wing struts and fixed tricycle gear (8.3 m long, 11 m span)
//   'low'       four-seat low-wing single, dihedral, fixed gear (7.4 m, 9.6 m)
//   'utility'   big single turboprop utility plane, high wing, cargo pod (11.5 m, 15.9 m)
//   'twin'      high-wing twin turboprop commuter (14.5 m, 18 m)
//   'biplane'   open-cockpit radial biplane on a tailwheel (7.6 m, 9.2 m)
//   'jet'       light business jet: low swept wing, T-tail, two engines on the rear fuselage (12.9 m, 13.2 m)
//   'delta'     a needle-nosed delta-wing supersonic (24 m: the famous airliner's shape at business-jet size)
//   'wing'      a tailless flying wing (16 m span)
// Options: accent (stripe), tips (wing tips), floats, tailwheel, tank (belly tank), booms (spray bars), bar (light bar),
//   cross (red crosses), checker (a checker band), rainbow (a band of stripes), band2 (a second stripe colour).
// The cabin glass is clear and there are seats and a panel inside. Bodies of one type and paint share their geometry.
import * as THREE from 'three';
import { AIR_PAINT, mergeColored, tint, wingPanel } from './airliner.js';

const GLASS = 'glass', DARK = 0x24272c, TYRE = 0x17181b, METAL = 0x9aa0a8, SEAT = 0x4a4038, WHITE = 0xf2f1ec;
const HALF = Math.PI / 2;
export const PLANE_GLASS = new THREE.MeshPhysicalMaterial({ color: 0x9cc0d4, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false });
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const lerp = (a, b, t) => a + (b - a) * t;

// a body through stations [{ z, y, w, h, n }] (tail first; w, h half sizes; n = how square, 2 round … 4 boxy).
// cls(zMid, sinA, cosA) gives each little panel a colour, or GLASS. Pushes into out.body / out.glass.
function tube(st, cls, out, seg = 18, caps = [DARK, DARK]) {
  const n = st.length, P = [], idx = [];
  const pt = (s, k) => { const a = k / seg * Math.PI * 2, c = Math.cos(a), si = Math.sin(a), e = 2 / (s.n || 2.4); return [s.w * Math.sign(c) * Math.pow(Math.abs(c), e), s.y + s.h * Math.sign(si) * Math.pow(Math.abs(si), e), s.z]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) P.push(...pt(st[i], k));
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
  const flat = g.toNonIndexed(), pos = flat.attributes.position.array, nor = flat.attributes.normal.array;
  const bp = [], bn = [], bc = [], gp = [], gn = [], col = new THREE.Color();
  let f = 0;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
    const a = (k + 0.5) / seg * Math.PI * 2, c = cls((st[i].z + st[i + 1].z) / 2, Math.sin(a), Math.cos(a));
    for (let v = 0; v < 6; v++, f++) {
      if (c === GLASS) { gp.push(pos[f * 3], pos[f * 3 + 1], pos[f * 3 + 2]); gn.push(nor[f * 3], nor[f * 3 + 1], nor[f * 3 + 2]); }
      else { col.set(c); bp.push(pos[f * 3], pos[f * 3 + 1], pos[f * 3 + 2]); bn.push(nor[f * 3], nor[f * 3 + 1], nor[f * 3 + 2]); bc.push(col.r, col.g, col.b); }
    }
  }
  g.dispose();
  const mk = (p, nn, c) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); if (c) o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return o; };
  if (bp.length) out.body.push(mk(bp, bn, bc));
  if (gp.length) out.glass.push(mk(gp, gn, new Array(gp.length).fill(1)));
  // end caps
  [[0, caps[0], -1], [n - 1, caps[1], 1]].forEach(([i, c, dir]) => { if (c == null) return; const s = st[i], cap = new THREE.CircleGeometry(1, seg); cap.scale(s.w, s.h, 1); if (dir < 0) cap.rotateY(Math.PI); cap.translate(0, s.y, s.z); out.body.push(tint(cap, c)); });
}
// add stations at the given z's (so paint and window edges fall where they should)
function withStations(st, zs) {
  const out = st.slice();
  for (const z of zs) { const i = out.findIndex((s) => s.z > z); if (i <= 0 || Math.abs(out[i].z - z) < 0.02 || Math.abs(out[i - 1].z - z) < 0.02) continue; const a = out[i - 1], b = out[i], t = (z - a.z) / (b.z - a.z); out.splice(i, 0, { z, y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t), n: lerp(a.n || 2.4, b.n || 2.4, t) }); }
  return out;
}
const put = (out, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); geo.translate(x, y, z); out.body.push(tint(geo, color)); };
function rod(out, a, b, r, color, seg = 8, flat = 1) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), g = CY(r, r, len, seg);
  g.scale(1, 1, flat);                                               // (flat > 1: a streamlined strut, long fore and aft)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); out.body.push(tint(g, color));
}
// both wings of a pair: root and tip leading edges given for the right side
function wings(out, le0, c0, le1, c1, color, tipColor, t0 = 0.13, t1 = 0.11) {
  for (const s of [1, -1]) {
    const a = [s * le0[0], le0[1], le0[2]], b = [s * le1[0], le1[1], le1[2]];
    if (tipColor != null) { const k = 0.9, m = [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], cm = lerp(c0, c1, k), tm = lerp(t0, t1, k); out.body.push(tint(wingPanel(a, c0, m, cm, t0, tm), color)); out.body.push(tint(wingPanel(m, cm, b, c1, tm, t1), tipColor)); }
    else out.body.push(tint(wingPanel(a, c0, b, c1, t0, t1), color));
  }
}
// an upright fin: its foot's leading edge at (y0, z0), chord c0; top at (y1, z1), chord c1
function fin(out, x, y0, z0, c0, y1, z1, c1, color, t = 0.1) { const g = wingPanel([0, 0, z0], c0, [y1 - y0, 0, z1], c1, t, t); g.rotateZ(HALF); g.translate(x, y0, 0); out.body.push(tint(g, color)); }
// a light jet engine pod on the z axis, front at +z: cowl with a dark intake, a tail cone
function pod(out, r, len, color, x, y, z) {
  const cow = new THREE.LatheGeometry([[0.5, -0.5], [0.8, -0.3], [1.0, 0.1], [0.96, 0.42], [0.84, 0.5], [0.0, 0.44]].map(([a, b]) => new THREE.Vector2(a * r, b * len)), 14); cow.rotateX(HALF); cow.translate(x, y, z); out.body.push(tint(cow, color));
  const fan = new THREE.CircleGeometry(r * 0.8, 14); fan.translate(x, y, z + len * 0.47); out.body.push(tint(fan, 0x15161a));
  const cone = new THREE.ConeGeometry(r * 0.3, len * 0.36, 10); cone.rotateX(-HALF); cone.translate(x, y, z - len * 0.62); out.body.push(tint(cone, 0x55585e));
}
function wheel(out, x, r, z, w = 0.14, pant = null) {
  const g = CY(r, r, w, 12); g.rotateZ(HALF); g.translate(x, r, z); out.body.push(tint(g, TYRE));
  const h = CY(r * 0.5, r * 0.5, w + 0.02, 8); h.rotateZ(HALF); h.translate(x, r, z); out.body.push(tint(h, METAL));
  if (pant != null) { const p = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.62); p.scale(w * 0.95, r * 1.25, r * 2.6); p.translate(x, r * 1.05, z - r * 0.25); out.body.push(tint(p, pant)); }
}
// a propeller with its spinner: a mesh turning about z
const _propGeo = new Map();
function propeller(d, blades, color) {
  const key = [d, blades, color].join('|');
  if (!_propGeo.has(key)) {
    const out = { body: [] }, r = d / 2;
    const sp = new THREE.LatheGeometry([[0, 0.34], [0.07, 0.3], [0.13, 0.18], [0.16, 0], [0.16, -0.06]].map(([a, b]) => new THREE.Vector2(a * (d / 1.9), b * (d / 1.9))), 14); sp.rotateX(HALF); out.body.push(tint(sp, color));
    for (let k = 0; k < blades; k++) {
      const bl = new THREE.BoxGeometry(0.15 * (d / 1.9), r - 0.08, 0.025, 1, 5, 1), P = bl.attributes.position;
      for (let i = 0; i < P.count; i++) { const t = (P.getY(i) + (r - 0.08) / 2) / (r - 0.08), tw = 0.75 - 0.6 * t, w = 0.55 + 0.9 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * (1 - 0.35 * t), x = P.getX(i) * w, z = P.getZ(i); P.setXYZ(i, x * Math.cos(tw) - z * Math.sin(tw), P.getY(i), x * Math.sin(tw) + z * Math.cos(tw)); }
      bl.translate(0, (r - 0.08) / 2 + 0.08, 0.02); bl.rotateZ(k / blades * Math.PI * 2); bl.computeVertexNormals(); out.body.push(tint(bl, 0x1c1d20));
    }
    _propGeo.set(key, mergeColored(out.body));
  }
  const m = new THREE.Mesh(_propGeo.get(key), AIR_PAINT); m.castShadow = true;
  return m;
}
function seats(out, list, y, sc = 1) { for (const [x, z] of list) { put(out, B(0.44 * sc, 0.12, 0.46 * sc), SEAT, x, y, z); put(out, B(0.44 * sc, 0.6 * sc, 0.1), SEAT, x, y + 0.32 * sc, z - 0.24 * sc, -0.18); } }

// ---- the propeller types: one routine, sized by the spec ----
const PROPS = {
  high: { L: 8.3, span: 11.0, fw: 0.56, fh: 0.62, cy: 1.38, wing: 'high', chord: 1.63, tip: 1.15, strut: true, gear: 'tri', propD: 1.9, blades: 2 },
  low: { L: 7.4, span: 9.6, fw: 0.54, fh: 0.58, cy: 1.2, wing: 'low', chord: 1.6, tip: 1.25, dihedral: 0.105, gear: 'tri', propD: 1.85, blades: 2 },
  utility: { L: 11.5, span: 15.9, fw: 0.82, fh: 0.88, cy: 1.95, wing: 'high', chord: 2.0, tip: 1.3, strut: true, gear: 'tri', propD: 2.7, blades: 3, pod: true, long: true },
  twin: { L: 14.5, span: 18.0, fw: 0.86, fh: 0.9, cy: 2.0, wing: 'high', chord: 2.2, tip: 1.5, strut: false, gear: 'tri', propD: 2.4, blades: 4, engines: 2, long: true },
  biplane: { L: 7.6, span: 9.2, fw: 0.45, fh: 0.55, cy: 1.35, wing: 'bi', chord: 1.45, tip: 1.3, dihedral: 0.035, gear: 'tail', propD: 2.2, blades: 2, radial: true },
};
function propPlane(S, o, out, group) {
  const k = S.L / 8.3, w = S.fw, h = S.fh, cy = S.cy, C = o.color, A = o.accent ?? WHITE, props = [];
  const twin = S.engines === 2, open = S.wing === 'bi';
  // the fuselage, tail to nose
  let st = [
    { z: -4.6 * k, y: cy + 0.1 * h, w: 0.05, h: 0.12 * h / 0.62, n: 2.2 }, { z: -3.2 * k, y: cy + 0.05, w: w * 0.36, h: h * 0.42, n: 2.4 }, { z: -1.3 * k, y: cy, w: w * 0.82, h: h * 0.82, n: 2.8 },
    { z: -0.3 * k, y: cy, w, h, n: 3.2 }, { z: 1.3 * k, y: cy, w, h, n: 3.2 }, { z: 2.0 * k, y: cy - 0.12 * h, w: w * 0.88, h: h * 0.74, n: 2.8 },
    ...(twin ? [{ z: 2.9 * k, y: cy - 0.2 * h, w: w * 0.6, h: h * 0.52, n: 2.4 }, { z: 3.45 * k, y: cy - 0.26 * h, w: 0.12, h: 0.12, n: 2.2 }]
      : [{ z: 3.1 * k, y: cy - 0.16 * h, w: w * (S.radial ? 0.98 : 0.74), h: h * (S.radial ? 0.92 : 0.64), n: S.radial ? 2.1 : 2.6 }, { z: 3.3 * k, y: cy - 0.16 * h, w: w * (S.radial ? 0.9 : 0.5), h: h * (S.radial ? 0.84 : 0.46), n: 2.2 }]),
  ];
  const zCabR = -1.0 * k, zCabF = 1.3 * k, zPil = 0.2 * k, zNose = 2.0 * k;
  st = withStations(st, [zCabR, zCabR + 0.08, zPil - 0.05, zPil + 0.05, zNose - 0.01, -2.2 * k, 2.55 * k, ...(S.long ? [-0.65 * k, -0.57 * k, 0.6 * k, 0.68 * k] : [])]);
  const stripeAt = (z) => (o.checker ? ((Math.floor(z / 0.32) & 1) ? 0x16171a : 0xf2c41a) : o.rainbow ? null : A);
  const cls = (z, sa, ca) => {
    if (!open) {
      if (z > zCabF && z < zNose && sa > 0.3) return GLASS;                                      // windscreen
      if (z > zCabR + 0.08 && z < zCabF && sa > 0.22 && sa < 0.86) {                             // side windows, with pillars
        if (Math.abs(z - zPil) < 0.05 || (S.long && (Math.abs(z + 0.61 * k) < 0.04 || Math.abs(z - 0.64 * k) < 0.04))) return C;
        return GLASS;
      }
    } else if (sa > 0.82 && ((z > -0.9 * k && z < -0.25 * k) || (z > 0.15 * k && z < 0.8 * k))) return 0x121315;   // two open cockpits
    if (o.rainbow && sa > -0.3 && sa < 0.18) return [0xd62828, 0xf77f00, 0xfcbf49, 0x2a9d8f, 0x277da1, 0x7b2cbf][Math.min(5, Math.floor((sa + 0.3) / 0.08))];
    if (sa > -0.16 && sa < 0.1 && z < zNose + 0.6 * k) return stripeAt(z);
    if (o.band2 != null && sa >= 0.1 && sa < 0.2 && z < zNose) return o.band2;
    if (z > 3.1 * k && !twin) return S.radial ? 0x2a2c30 : C;
    return sa < -0.8 && o.belly != null ? o.belly : C;
  };
  tube(st, cls, out, 16, [null, twin ? null : 0x121315]);
  // inside: floor, seats, the panel
  if (!open) {
    put(out, B(w * 1.7, 0.05, (zCabF - zCabR)), 0x2a2c30, 0, cy - h * 0.62, (zCabF + zCabR) / 2);
    seats(out, [[-w * 0.45, zPil + 0.45], [w * 0.45, zPil + 0.45], ...(S.long ? [[-w * 0.45, -0.3 * k], [w * 0.45, -0.3 * k], [-w * 0.45, -0.75 * k], [w * 0.45, -0.75 * k]] : [[-w * 0.45, zPil - 0.5], [w * 0.45, zPil - 0.5]])], cy - h * 0.5);
    put(out, B(w * 1.7, 0.3, 0.12), 0x1c1d20, 0, cy + h * 0.12, zCabF - 0.05); put(out, B(w * 1.8, 0.04, 0.5), C, 0, cy + h * 0.3, zCabF + 0.22, 0.25);
    for (const s of [-1, 1]) put(out, B(0.2, 0.03, 0.1), 0x1c1d20, s * w * 0.45, cy + h * 0.02, zCabF - 0.3);    // yokes
  } else for (const z of [-0.25 * k, 0.8 * k]) put(out, B(0.5, 0.2, 0.03), 0x9cc0d4, 0, cy + h + 0.08, z, -0.5);   // little windscreens
  // wings
  const half = S.span / 2, di = S.dihedral || 0.02, tips = o.tips ?? null;
  if (S.wing === 'high') {
    const yW = cy + h + 0.02, zLE = 1.35 * k;
    out.body.push(tint(wingPanel([-w, yW, zLE], S.chord, [w, yW, zLE], S.chord, 0.13, 0.13), o.wingColor ?? A));
    wings(out, [w, yW, zLE], S.chord, [half, yW + (half - w) * di, zLE - 0.15 * k], S.tip, o.wingColor ?? A, tips ?? C);
    if (S.strut) for (const s of [1, -1]) rod(out, [s * w, cy - h * 0.7, 0.75 * k], [s * half * 0.52, yW - 0.02, zLE - S.chord * 0.38], 0.035, DARK, 8, 2.6);
  } else if (S.wing === 'low') {
    const yW = cy - h * 0.72, zLE = 1.0 * k;
    wings(out, [w * 0.8, yW, zLE], S.chord, [half, yW + (half - w) * di, zLE - 0.2 * k], S.tip, o.wingColor ?? A, tips ?? C);
    out.body.push(tint(wingPanel([-w * 0.8, yW, zLE], S.chord, [w * 0.8, yW, zLE], S.chord, 0.13, 0.13), o.wingColor ?? A));
  } else {
    const yU = cy + h + 0.72, yL = cy - h * 0.7, zU = 1.55 * k, zL = 0.95 * k;
    out.body.push(tint(wingPanel([-0.6, yU, zU], S.chord, [0.6, yU, zU], S.chord, 0.11, 0.11), o.wingColor ?? A));
    wings(out, [0.6, yU, zU], S.chord, [half, yU + half * di, zU], S.tip, o.wingColor ?? A, tips ?? C, 0.11, 0.1);
    wings(out, [w * 0.8, yL, zL], S.chord, [half * 0.94, yL + half * di * 1.6, zL], S.tip, o.wingColor ?? A, tips ?? C, 0.11, 0.1);
    for (const s of [1, -1]) {
      for (const dz of [-0.25, -1.0]) rod(out, [s * half * 0.68, yL + half * 0.68 * di * 1.6 + 0.05, zL + dz], [s * half * 0.68, yU + half * 0.68 * di - 0.04, zU + dz], 0.03, DARK, 8, 2.4);   // interplane struts
      rod(out, [s * half * 0.68, yL + 0.1, zL - 0.25], [s * half * 0.68, yU, zU - 1.0], 0.012, METAL, 4);                                                                       // a bracing wire
      for (const dz of [-0.2, -0.95]) rod(out, [s * w * 0.7, cy + h * 0.8, zU + dz - 0.3], [s * 0.45, yU - 0.04, zU + dz], 0.028, DARK, 8, 2.2);                                 // cabane struts
    }
  }
  // tail
  const zT = -3.55 * k, yT = cy + 0.12;
  wings(out, [0.06, yT, zT], 1.05 * k, [1.75 * k, yT, zT - 0.3 * k], 0.62 * k, o.tailColor ?? A, null, 0.1, 0.09);
  fin(out, 0, yT + 0.05, zT + 0.25 * k, 1.5 * k, yT + 1.5 * k, zT - 0.55 * k, 0.66 * k, C, 0.09);
  put(out, B(0.06, 0.1, 0.06), 0xc8161c, 0, yT + 1.5 * k + 0.08, zT - 0.9 * k);                                 // beacon
  // engines and propellers
  if (!twin) {
    const zp = 3.3 * k + 0.02, yp = cy - 0.16 * h, pr = propeller(S.propD, S.blades, o.spinner ?? (S.radial ? METAL : C));
    pr.position.set(0, yp, zp); group.add(pr); props.push(pr);
    if (S.radial) for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; put(out, CY(0.07, 0.07, 0.3, 8), 0x55585e, Math.cos(a) * w * 0.55, yp + Math.sin(a) * h * 0.5, 3.2 * k, HALF); }
    rod(out, [w * 0.5, cy - h * 0.7, 2.4 * k], [w * 0.55, cy - h * 0.85, 1.9 * k], 0.035, 0x55585e, 8);        // exhaust
  } else for (const s of [1, -1]) {
    const x = s * half * 0.36, yW = cy + h - 0.25, zN = 1.35 * k;
    tube([{ z: zN - 2.6, y: yW, w: 0.1, h: 0.12 }, { z: zN - 1.6, y: yW, w: 0.36, h: 0.4 }, { z: zN + 0.3, y: yW - 0.02, w: 0.38, h: 0.42 }, { z: zN + 1.0, y: yW - 0.02, w: 0.26, h: 0.28 }].map((q) => ({ ...q, n: 2.4 })),
      (z, sa) => (sa < -0.5 ? DARK : (o.nacelle ?? A)), { body: { push: (g) => { g.translate(x, 0, 0); out.body.push(g); } }, glass: [] }, 12, [null, 0x121315]);
    const pr = propeller(S.propD, S.blades, METAL); pr.position.set(x, yW - 0.02, zN + 1.02); group.add(pr); props.push(pr);
  }
  // gear
  if (o.floats) {
    for (const s of [1, -1]) {
      const x = s * 1.25 * Math.max(1, k * 0.9), fl = [{ z: -2.6 * k, y: 0.42, w: 0.06, h: 0.1 }, { z: -1.2 * k, y: 0.34, w: 0.3, h: 0.3 }, { z: 1.2 * k, y: 0.34, w: 0.34, h: 0.34 }, { z: 2.6 * k, y: 0.46, w: 0.2, h: 0.2 }, { z: 3.1 * k, y: 0.58, w: 0.04, h: 0.05 }].map((q) => ({ ...q, n: 3 }));
      tube(fl, (z, sa) => (sa < -0.2 ? (o.floatBelly ?? 0x2a2c30) : (o.floatColor ?? WHITE)), { body: { push: (g) => { g.translate(x, 0, 0); out.body.push(g); } }, glass: [] }, 12, [null, null]);
      for (const z of [-0.9 * k, 1.0 * k]) { rod(out, [x, 0.62, z], [s * w * 0.8, cy - h * 0.8, z * 0.7], 0.035, DARK, 8, 2.2); rod(out, [x, 0.62, z], [-x * 0.2, cy - h * 0.9, z * 0.7], 0.02, DARK, 6); }
    }
  } else {
    const tr = (S.gear === 'tail' || o.tailwheel) ? 0 : 1, r = 0.2 * Math.max(1, k * 0.85), x = Math.max(1.15, w + 0.55) * (S.long ? 1.25 : 1), zm = tr ? 0.35 * k : 1.35 * k;
    for (const s of [1, -1]) { rod(out, [s * w * 0.6, cy - h * 0.85, zm], [s * x, r + 0.04, zm - 0.02], 0.04, o.legColor ?? DARK, 8, 2.4); wheel(out, s * x, r, zm, 0.15 * Math.max(1, k * 0.8), S.long || open ? null : (o.pants ?? C)); }
    if (tr) { rod(out, [0, cy - h * 0.7, 2.55 * k], [0, r * 0.85, 2.62 * k], 0.035, DARK, 8); wheel(out, 0, r * 0.85, 2.62 * k, 0.12, S.long ? null : (o.pants ?? C)); }
    else { rod(out, [0, cy - 0.1, -4.2 * k], [0, 0.1, -4.35 * k], 0.02, DARK, 6); wheel(out, 0, 0.09, -4.35 * k, 0.06); }
  }
  // extras
  if (S.pod || o.tank) { const tk = o.tank != null; tube([{ z: -1.9 * k, y: cy - h - 0.1, w: 0.1, h: 0.08 }, { z: -1.2 * k, y: cy - h - 0.16, w: w * (tk ? 0.8 : 0.62), h: tk ? 0.42 : 0.26 }, { z: 1.4 * k, y: cy - h - 0.16, w: w * (tk ? 0.8 : 0.62), h: tk ? 0.42 : 0.26 }, { z: 2.1 * k, y: cy - h - 0.08, w: 0.1, h: 0.08 }].map((q) => ({ ...q, n: 3 })), () => (tk ? o.tank : (o.belly ?? C)), out, 12, [null, null]); }
  if (o.booms) for (const s of [1, -1]) { rod(out, [s * 0.4, cy - h * 0.9, -0.2 * k], [s * half * 0.8, cy - h * 0.85 + half * 0.8 * di, -0.4 * k], 0.02, METAL, 6); for (let i = 1; i < 8; i++) put(out, CY(0.012, 0.02, 0.08, 5), 0x55585e, s * half * 0.1 * i, cy - h * 0.95 + half * 0.1 * i * di, -0.4 * k); }
  if (o.bar != null) { put(out, B(0.9, 0.1, 0.22), 0x1c1d20, 0, cy + h + 0.42, 0.4 * k); put(out, B(0.4, 0.09, 0.2), 0xc8161c, -0.24, cy + h + 0.47, 0.4 * k); put(out, B(0.4, 0.09, 0.2), 0x1f55c8, 0.24, cy + h + 0.47, 0.4 * k); }
  if (o.cross) { for (const s of [1, -1]) { put(out, B(0.02, 0.44, 0.14), 0xc8161c, s * (w * 0.84 + 0.012), cy - h * 0.25, -1.3 * k); put(out, B(0.02, 0.14, 0.44), 0xc8161c, s * (w * 0.84 + 0.012), cy - h * 0.25, -1.3 * k); } const yW = cy + h + 0.02 + S.chord * 0.07; for (const s of [1, -1]) { put(out, B(0.9, 0.012, 0.3), 0xc8161c, s * half * 0.6, yW + (half * 0.6 - w) * di, 1.35 * k - S.chord * 0.42); put(out, B(0.3, 0.012, 0.9), 0xc8161c, s * half * 0.6, yW + (half * 0.6 - w) * di, 1.35 * k - S.chord * 0.42); } }
  rod(out, [0, cy + h, -0.6 * k], [0, cy + h + 0.5, -0.75 * k], 0.01, DARK, 4);                                 // aerial
  return { props, seat: { x: -w * 0.45, y: cy - h * 0.3, z: zPil + 0.45 } };
}

// ---- the light business jet (also the delta and the flying wing, which share its parts) ----
function jetPlane(o, out) {
  const C = o.color, A = o.accent ?? WHITE, Wb = o.windowBand ?? 0x14161a, cy = 1.62, w = 0.8, h = 0.82;
  let st = [{ z: -7.1, y: cy + 0.5, w: 0.05, h: 0.08 }, { z: -5.6, y: cy + 0.32, w: 0.34, h: 0.4 }, { z: -3.6, y: cy + 0.08, w: 0.7, h: 0.74 }, { z: -2.0, y: cy, w, h }, { z: 2.6, y: cy, w, h }, { z: 3.7, y: cy - 0.06, w: 0.72, h: 0.72 }, { z: 4.7, y: cy - 0.22, w: 0.46, h: 0.44 }, { z: 5.5, y: cy - 0.36, w: 0.16, h: 0.16 }, { z: 5.8, y: cy - 0.4, w: 0.03, h: 0.03 }].map((q) => ({ n: 2.3, ...q }));
  const wins = [-1.7, -0.95, -0.2, 0.55, 1.3];
  st = withStations(st, [3.05, 3.9, 4.25, ...wins.flatMap((z) => [z, z + 0.42])]);
  tube(st, (z, sa, ca) => {
    if (z > 3.05 && z < 4.25 && sa > 0.28 && (z < 3.9 || sa > 0.5)) return GLASS;                // the wrapped windscreen
    if (sa > 0.2 && sa < 0.5 && wins.some((q) => z > q && z < q + 0.42)) return GLASS;
    if (o.rainbow && sa > -0.25 && sa < 0.17) return [0xd62828, 0xf77f00, 0xfcbf49, 0x2a9d8f, 0x277da1, 0x7b2cbf][Math.min(5, Math.floor((sa + 0.25) / 0.07))];
    if (o.bolt != null && Math.abs(sa - (0.02 + 0.22 * Math.sin(z * 2.4))) < 0.09 && z > -4 && z < 3.4) return o.bolt;
    if (sa > -0.12 && sa < 0.06 && z < 4.4) return Wb;
    if (sa > -0.34 && sa <= -0.12 && z < 4.4) return A;
    return sa < -0.34 && z < 4.6 ? (o.belly ?? A) : C;
  }, out, 16, [null, null]);
  put(out, B(1.4, 0.05, 5.6), 0x2a2c30, 0, cy - 0.5, 0.5);
  seats(out, [[-0.42, 3.15], [0.42, 3.15], [-0.42, 1.2], [0.42, 1.2], [-0.42, 0.1], [0.42, 0.1], [-0.42, -1.0], [0.42, -1.0]], cy - 0.38);
  put(out, B(1.3, 0.3, 0.1), 0x1c1d20, 0, cy + 0.08, 3.7);
  const yW = cy - 0.55;
  wings(out, [0.6, yW, 1.4], 2.5, [6.6, yW + 0.42, -0.9], 0.95, o.wingColor ?? A, null, 0.11, 0.09);
  out.body.push(tint(wingPanel([-0.6, yW, 1.4], 2.5, [0.6, yW, 1.4], 2.5, 0.11, 0.11), o.wingColor ?? A));
  for (const s of [1, -1]) { const g = wingPanel([0, 0, -1.0], 0.9, [0.75, 0, -1.5], 0.45, 0.08, 0.08); g.rotateZ(s > 0 ? 1.25 : Math.PI - 1.25); g.translate(s * 6.6, yW + 0.42, 0); out.body.push(tint(g, A)); }   // winglets
  fin(out, 0, cy + 0.55, -4.4, 2.3, cy + 2.75, -6.5, 1.15, C, 0.09);
  wings(out, [0.05, cy + 2.72, -6.45], 1.15, [2.5, cy + 2.78, -7.2], 0.55, A, null, 0.09, 0.08);              // the T-tail
  for (const s of [1, -1]) { pod(out, 0.42, 2.3, A, s * 1.3, cy + 0.42, -3.7); put(out, B(0.5, 0.1, 0.9), C, s * 0.95, cy + 0.4, -3.8); }
  for (const s of [1, -1]) { rod(out, [s * 1.3, yW, 0.2], [s * 1.3, 0.3, 0.2], 0.05, METAL, 8); wheel(out, s * 1.3, 0.26, 0.2, 0.17); }
  rod(out, [0, cy - 0.6, 4.3], [0, 0.22, 4.35], 0.045, METAL, 8); wheel(out, 0, 0.2, 4.35, 0.13);
  put(out, B(0.06, 0.1, 0.06), 0xc8161c, 0, cy + 2.9, -7.0);
  return { props: [], seat: { x: -0.42, y: cy - 0.2, z: 3.15 }, fin: { y: cy + 1.75, z: -5.9, w: 1.4, h: 0.9 } };
}
function deltaPlane(o, out) {
  const C = o.color ?? WHITE, A = o.accent ?? 0x1f4d9a, cy = 2.5, r = 0.92;
  let st = [{ z: -11.5, y: cy + 0.25, w: 0.1, h: 0.16 }, { z: -8, y: cy + 0.05, w: 0.7, h: 0.76 }, { z: -3, y: cy, w: r, h: r }, { z: 5.5, y: cy, w: r, h: r }, { z: 8.2, y: cy - 0.12, w: 0.68, h: 0.66 }, { z: 10.6, y: cy - 0.42, w: 0.3, h: 0.28 }, { z: 12.4, y: cy - 0.62, w: 0.03, h: 0.03 }].map((q) => ({ n: 2.2, ...q }));
  const wins = []; for (let z = -6; z < 6.5; z += 0.8) wins.push(z);
  st = withStations(st, [7.2, 8.6, ...wins.flatMap((z) => [z, z + 0.3])]);
  tube(st, (z, sa) => (z > 7.2 && z < 8.6 && sa > 0.3 ? GLASS : sa > 0.25 && sa < 0.45 && wins.some((q) => z > q && z < q + 0.3) ? GLASS : sa > 0.05 && sa < 0.16 && z < 9.5 ? A : C), out, 16, [null, null]);
  put(out, B(1.5, 0.05, 13), 0x2a2c30, 0, cy - 0.55, 0.5); seats(out, [[-0.45, 7.3], [0.45, 7.3]], cy - 0.4);
  const yW = cy - 0.62;                                                    // the ogival delta: a long sharp inner panel and a wider outer one
  wings(out, [0.5, yW, 6.5], 15.5, [2.6, yW - 0.05, -1.5], 7.4, C, null, 0.035, 0.035);
  wings(out, [2.6, yW - 0.05, -1.5], 7.4, [6.4, yW - 0.12, -7.6], 1.3, C, null, 0.035, 0.03);
  out.body.push(tint(wingPanel([-0.5, yW, 6.5], 15.5, [0.5, yW, 6.5], 15.5, 0.035, 0.035), C));
  fin(out, 0, cy + 0.7, -4.5, 5.6, cy + 3.5, -9.6, 1.5, C, 0.05); put(out, B(0.03, 0.9, 1.6), A, 0, cy + 2.4, -9.4, 0.5);
  for (const s of [1, -1]) { put(out, B(1.7, 0.75, 5.2), 0xd9dbde, s * 3.0, yW - 0.5, -5.6); for (const dx of [-0.42, 0.42]) { put(out, B(0.7, 0.55, 0.05), 0x121315, s * 3.0 + dx, yW - 0.5, -2.98); put(out, CY(0.3, 0.26, 0.5, 14), 0x55585e, s * 3.0 + dx, yW - 0.5, -8.4, HALF); } }   // two engines in a box under each wing
  for (const s of [1, -1]) { rod(out, [s * 2.2, yW, -3.2], [s * 2.2, 0.4, -3.2], 0.07, METAL, 8); for (const dz of [-0.4, 0.4]) wheel(out, s * 2.2, 0.36, -3.2 + dz, 0.26); }
  rod(out, [0, cy - 0.8, 7.6], [0, 0.3, 7.7], 0.06, METAL, 8); wheel(out, 0.14, 0.28, 7.7, 0.14); wheel(out, -0.14, 0.28, 7.7, 0.14);
  return { props: [], seat: { x: -0.45, y: cy - 0.2, z: 7.3 } };
}
function wingPlane(o, out) {
  const C = o.color ?? 0x1c1d21, A = o.accent ?? 0x2a2c31, y = 1.55;
  wings(out, [0, y, 4.2], 7.0, [3.2, y, 0.4], 3.4, C, null, 0.14, 0.09);
  wings(out, [3.2, y, 0.4], 3.4, [8.0, y + 0.1, -4.6], 1.2, C, null, 0.09, 0.07);
  tube([{ z: -1.6, y: y + 0.22, w: 0.1, h: 0.08 }, { z: 0.4, y: y + 0.38, w: 0.52, h: 0.32 }, { z: 2.4, y: y + 0.36, w: 0.5, h: 0.3 }, { z: 3.8, y: y + 0.12, w: 0.14, h: 0.08 }].map((q) => ({ n: 2.2, ...q })), (z, sa) => (z > 1.3 && sa > 0.25 ? GLASS : C), out, 16, [null, null]);
  seats(out, [[0, 2.0]], y + 0.1, 0.9);
  for (const s of [1, -1]) { put(out, B(0.9, 0.08, 1.4), A, s * 1.5, y + 0.34, -1.2, 0.08); put(out, B(0.8, 0.16, 0.05), 0x08090a, s * 1.5, y + 0.36, 1.9); rod(out, [s * 1.6, y - 0.2, 0.3], [s * 1.6, 0.26, 0.3], 0.05, METAL, 8); wheel(out, s * 1.6, 0.24, 0.3, 0.16); }
  rod(out, [0, y - 0.2, 3.3], [0, 0.2, 3.35], 0.04, METAL, 8); wheel(out, 0, 0.2, 3.35, 0.12);
  return { props: [], seat: { x: 0, y: y + 0.3, z: 2.0 } };
}

export const LIGHTPLANE_TYPES = ['high', 'low', 'utility', 'twin', 'biplane', 'jet', 'delta', 'wing'];
const _cache = new Map();
export function buildLightPlane(o = {}) {
  const type = LIGHTPLANE_TYPES.includes(o.type) ? o.type : 'high', opts = { color: 0xd93b2f, ...o };
  const key = JSON.stringify(Object.entries({ ...opts, type }).sort());
  const group = new THREE.Group();
  let hit = _cache.get(key);
  if (!hit) {
    const out = { body: [], glass: [] }, scratch = new THREE.Group();
    const info = type === 'jet' ? jetPlane(opts, out) : type === 'delta' ? deltaPlane(opts, out) : type === 'wing' ? wingPlane(opts, out) : propPlane(PROPS[type], opts, out, scratch);
    hit = { body: mergeColored(out.body), glass: out.glass.length ? mergeColored(out.glass) : null, info, propAt: scratch.children.map((p) => ({ geo: p.geometry, pos: p.position.clone() })) };
    _cache.set(key, hit);
  }
  const body = new THREE.Mesh(hit.body, AIR_PAINT); body.castShadow = true; group.add(body);
  if (hit.glass) group.add(new THREE.Mesh(hit.glass, PLANE_GLASS));
  const props = hit.propAt.map((p) => { const m = new THREE.Mesh(p.geo, AIR_PAINT); m.position.copy(p.pos); m.castShadow = true; group.add(m); return m; });
  group.userData.pilotSeat = hit.info.seat; group.userData.finLogo = hit.info.fin || null; group.userData.planeType = type;
  return { group, prop: props[0] || null, props };
}
