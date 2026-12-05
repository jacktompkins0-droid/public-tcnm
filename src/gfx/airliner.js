// gfx/airliner.js — the airliners at the big airports, at real size, with real shapes.
// One builder makes every type from a short spec: a lofted fuselage (rounded nose, upswept tail cone,
// painted in clean bands), swept wings and tail built from an airfoil section, round engine pods with
// fans, cabin windows, doors, landing gear. Front is +z, the wheels stand on y = 0.
// The airlines are the game's own (see LIVERIES in bigairports.js). No real airline's paint or name.
import * as THREE from 'three';
import { mergeParts } from '../util.js';

export const AIR_PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.18 });
const GLASS = 0x10151c, GREY = 0xd5d9de, DARK = 0x2a2d33, TYRE = 0x15161a, METAL = 0x8d939b;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;

// join geometries that already carry their colours
export function mergeColored(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); col.set(g.attributes.color.array, o); o += g.attributes.position.count * 3; g.dispose(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

// a smooth tube through round stations [{ z, r, y, sx }] (tail first), painted face by face: paint(zMid, sinA, cosA)
function loftTube(st, paint, seg = 30) {
  const n = st.length, P = [], idx = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) {
    const a = k / seg * Math.PI * 2;
    P.push(Math.cos(a) * st[i].r * (st[i].sx || 1), st[i].y + Math.sin(a) * st[i].r, st[i].z);
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
    const a = i * seg + k, b = i * seg + (k + 1) % seg, c = a + seg, d = b + seg;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
  const out = g.toNonIndexed(), cnt = out.attributes.position.count, col = new Float32Array(cnt * 3), c = new THREE.Color();
  let f = 0;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
    const a = (k + 0.5) / seg * Math.PI * 2;
    c.set(paint((st[i].z + st[i + 1].z) / 2, Math.sin(a), Math.cos(a), i));
    for (let v = 0; v < 6; v++) { col[f * 3] = c.r; col[f * 3 + 1] = c.g; col[f * 3 + 2] = c.b; f++; }
  }
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.dispose();
  return out;
}
export function tint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

// a wing panel: an airfoil section lofted from the root to the tip. Leading edges at le0 and le1 ([x, y, z]),
// chords c0 and c1 (running back, -z), thickness as a share of the chord.
const FOIL = [[0, 0], [0.015, 0.3], [0.08, 0.47], [0.28, 0.5], [0.6, 0.34], [1, 0.02], [1, -0.02], [0.6, -0.24], [0.28, -0.38], [0.08, -0.36], [0.015, -0.22]];
export function wingPanel(le0, c0, le1, c1, t0 = 0.12, t1 = 0.1) {
  const m = FOIL.length, P = [], idx = [];
  for (const [le, c, t] of [[le0, c0, t0], [le1, c1, t1]]) for (const [u, v] of FOIL) P.push(le[0], le[1] + v * t * c, le[2] - u * c);
  for (let k = 0; k < m; k++) { const a = k, b = (k + 1) % m, c = a + m, d = b + m; idx.push(a, c, b, b, c, d); }
  for (let k = 1; k < m - 1; k++) { idx.push(m, m + k + 1, m + k); idx.push(0, k, k + 1); }     // tip and root caps
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx);
  // which way round the faces go depends on which way the panel runs: make them face outward
  const dx = le1[0] - le0[0], dy = le1[1] - le0[1];
  if (dx < 0 || (dx === 0 && dy < 0)) g.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]]));
  g.computeVertexNormals();
  return g;
}

// a round engine pod on the z axis, front at +z: cowl, intake lip, fan, spinner, exhaust
export function enginePod(r, len, cowl, list, x, y, z) {
  const pts = [[0.55, -0.5], [0.72, -0.34], [0.94, -0.05], [1.0, 0.2], [0.98, 0.4], [0.9, 0.5], [0.8, 0.47]].map(([a, b]) => new THREE.Vector2(a * r, b * len));
  const cow = new THREE.LatheGeometry(pts, 22); cow.rotateX(HALF); cow.translate(x, y, z); list.push(tint(cow, cowl));
  const lip = new THREE.TorusGeometry(r * 0.87, r * 0.07, 8, 22); lip.translate(x, y, z + len * 0.485); list.push(tint(lip, 0xc8ccd2));
  const fan = CY(r * 0.82, r * 0.82, 0.06, 22); fan.rotateX(HALF); fan.translate(x, y, z + len * 0.33); list.push(tint(fan, 0x1b1d21));
  const spin = new THREE.ConeGeometry(r * 0.26, r * 0.5, 14); spin.rotateX(HALF); spin.translate(x, y, z + len * 0.33 + r * 0.25); list.push(tint(spin, 0xb9bec5));
  const core = CY(r * 0.5, r * 0.3, len * 0.36, 16); core.rotateX(HALF); core.translate(x, y, z - len * 0.6); list.push(tint(core, 0x6f747b));
  const plug = new THREE.ConeGeometry(r * 0.2, len * 0.3, 12); plug.rotateX(-HALF); plug.translate(x, y, z - len * 0.86); list.push(tint(plug, 0x4a4e55));
}

// the airline's name along the cabin roof line (a drawn strip on each side)
const nameTex = new Map();
function nameStrip(text, color) {
  const key = text + color;
  if (nameTex.has(key)) return nameTex.get(key);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
  const g = c.getContext('2d');
  g.font = 'italic 800 92px "Segoe UI", Verdana, sans-serif'; g.fillStyle = color; g.textBaseline = 'middle';
  const w = Math.min(1000, g.measureText(text).width);
  g.fillText(text, 8, 70, 1000);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = { mat: new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), frac: (w + 16) / 1024 };
  nameTex.set(key, m);
  return m;
}

// spec: { L, R, span, sweep, chord, engines: 2 | 4 | 0, engR, engLen, rear: bool (engines on the tail), tTail, tri (a third
// engine in the fin), hump (upper deck), freighter (no cabin windows), prop (propellers, straight high wing), gear, finH }
export function buildJetliner(spec, liv, tailLogo) {
  const { L, R, span } = spec;
  const gear = spec.gear ?? R * 0.78, cy = gear + R;                 // fuselage centre line above the ground
  const zN = L / 2, zT = -L / 2, noseLen = R * (spec.noseLen ?? 2.7), tailLen = L * (spec.tailLen ?? 0.27);
  const zS = zN - noseLen, zA = zT + tailLen;                        // nose shoulder, start of the tail cone
  const BODY = liv.body, BELLY = liv.belly, CHEAT = liv.cheat, TAILC = liv.tail;
  const geos = [], parts = [];
  let humpGeo = null;
  const group = new THREE.Group();

  // ---- fuselage ----
  const st = [];
  for (let i = 0; i <= 9; i++) { const t = 1 - i / 9, r = R * (1 - 0.86 * Math.pow(t, 1.45)); st.push({ z: zA - t * tailLen, r, y: cy + (R - r) * 0.72 }); }   // tail cone, swept up
  st.push({ z: (zA + zS) / 2, r: R, y: cy });
  for (let i = 0; i <= 11; i++) { const s = i / 11, r = R * Math.pow(Math.max(0.0004, 1 - Math.pow(s, 1.75)), 0.62); st.push({ z: zS + s * noseLen, r, y: cy - R * 0.3 * s * s }); }   // nose, drooping a little
  const wy = 0.2;                                                    // window line: sine of its angle above the centre
  geos.push(loftTube(st, (z, s, c) => {
    const sN = (z - zS) / noseLen;
    if (sN > 0.4 && sN < 0.66 && s > 0.3 && (s < 0.82 || sN > 0.53)) return GLASS;       // the windscreen, wrapped round the nose
    if (sN > 0.965) return 0x55585e;                                                             // the radome tip
    if (s < -0.5) return BELLY;
    if (s > -0.22 && s < 0 && z < zS + noseLen * 0.2 && z > zA - tailLen * 0.4) return CHEAT;  // the stripe under the windows
    if (z < zA - tailLen * 0.35) return TAILC;                                                   // the paint sweeps up over the tail
    return BODY;
  }));
  const tailTip = st[0];
  { const cap = new THREE.SphereGeometry(tailTip.r, 12, 8); cap.scale(1, 1, 1.6); cap.translate(0, tailTip.y, tailTip.z); geos.push(tint(cap, 0x9aa0a8)); }   // the tail cone's end (APU outlet)
  if (spec.hump) {                                                   // the upper deck of a jumbo
    const h = [], z0 = zS - L * 0.3, z1 = zS + noseLen * 0.42;
    for (let i = 0; i <= 10; i++) { const t = i / 10, e = Math.sin(Math.PI * Math.pow(t, 0.75)), r = R * (0.2 + 0.52 * Math.pow(e, 0.6)); h.push({ z: z0 + t * (z1 - z0), r, y: cy + R * 0.92 - r * 0.62 + R * 0.06 * e }); }
    humpGeo = loftTube(h, (z, s, c, i) => (i >= 7 && i <= 8 && s > 0.1 && s < 0.7 && Math.abs(c) > 0.1 ? GLASS : BODY), 24);   // (its own mesh: it reaches down into the main deck, so the cabin hides it)
  }

  // ---- cabin windows and doors ----
  const sideX = (s) => R * Math.sqrt(1 - s * s), winY = cy + R * wy;
  const win0 = zA + 1.2, win1 = zS - 0.4;
  if (!spec.freighter) {
    // each window is one pane facing out (not a box): from inside the cabin (gfx/cabin.js) you look out through it
    const pitch = spec.winPitch ?? 0.52, wq = [-1, 1].map((sd) => { const g = new THREE.PlaneGeometry(0.24, 0.34); g.rotateY(sd * HALF); return g; });
    for (let z = win0; z < win1; z += pitch) for (const sd of [-1, 1]) parts.push({ geo: wq[(sd + 1) / 2], color: GLASS, x: sd * (sideX(wy) + 0.006), y: winY, z, rz: sd * -Math.asin(wy) * 0.9 });
    if (spec.hump) for (let z = zS - L * 0.2; z < zS + noseLen * 0.02; z += pitch) for (const sd of [-1, 1]) parts.push({ geo: wq[(sd + 1) / 2], color: GLASS, x: sd * R * 0.5, y: cy + R * 1.13, z, rz: sd * -0.5 });
  }
  const doors = spec.doors ?? [zS - 1.2, zA + 2.4];
  const dh = Math.min(1.9, R * 0.95), dw = 0.86;
  for (const dz of doors) for (const sd of [-1, 1]) {
    const x = sd * (sideX(0.12) + 0.012), y = cy + R * 0.12 - 0.05;
    parts.push({ geo: B(0.03, dh, 0.045), color: 0x6a6f77, x, y, z: dz - dw / 2 }, { geo: B(0.03, dh, 0.045), color: 0x6a6f77, x, y, z: dz + dw / 2 });
    parts.push({ geo: B(0.03, 0.045, dw), color: 0x6a6f77, x: x - sd * 0.06, y: y + dh / 2, z: dz }, { geo: B(0.03, 0.045, dw), color: 0x6a6f77, x: x + sd * 0.03, y: y - dh / 2, z: dz });
    { const g = new THREE.PlaneGeometry(0.16, 0.22); g.rotateY(sd * HALF); parts.push({ geo: g, color: GLASS, x: x + sd * 0.02, y: y + dh * 0.22, z: dz }); }   // (a pane facing out: the open door seen from the cabin shows no box)
  }
  if (spec.freighter) { const dz = zS - 4.5, x = -(sideX(0.3) + 0.012); for (const [a, b, c, yy, zz] of [[0.04, 0.05, 3.4, cy + R * 0.72, dz], [0.04, 0.05, 3.4, cy - R * 0.1, dz], [0.04, R * 0.82, 0.05, cy + R * 0.31, dz - 1.7], [0.04, R * 0.82, 0.05, cy + R * 0.31, dz + 1.7]]) parts.push({ geo: B(a, b, c), color: 0x6a6f77, x, y: yy, z: zz }); }

  // ---- wings ----
  const chord = spec.chord ?? L * 0.19, tipC = chord * (spec.taper ?? 0.26), half = span / 2;
  const sweep = Math.tan((spec.sweep ?? 27) * Math.PI / 180);
  const wingZ = spec.wingZ ?? (spec.rear ? -L * 0.02 : L * 0.045) + chord * 0.45;      // leading edge at the root
  const high = !!spec.prop, wingY = high ? cy + R * 1.02 : cy - R * 0.52, dihedral = high ? 0.0 : 0.095;
  const rootX = high ? 0 : R * 0.55;
  const tipLE = (sd) => [sd * half, wingY + (half - rootX) * dihedral, wingZ - (half - rootX) * sweep];
  for (const sd of [-1, 1]) {
    geos.push(tint(wingPanel([sd * rootX, wingY, wingZ], chord, tipLE(sd), tipC, high ? 0.15 : 0.13, 0.1), GREY));
    if (!high && spec.winglet !== false) { const t = tipLE(sd); geos.push(tint(wingPanel(t, tipC, [t[0] + sd * tipC * 0.22, t[1] + tipC * 1.25, t[2] - tipC * 0.75], tipC * 0.42, 0.1, 0.08), TAILC)); }
  }
  if (!high) parts.push({ geo: B(R * 1.5, R * 0.5, chord * 1.15), color: BELLY, y: cy - R * 0.78, z: wingZ - chord * 0.5 });   // the fairing where the wings meet the body
  else parts.push({ geo: B(R * 1.3, R * 0.3, chord * 0.9), color: BODY, y: cy + R * 0.98, z: wingZ - chord * 0.5 });   // (the high wing sits on the cabin roof, clear of the headroom inside)

  // ---- engines ----
  const eR = spec.engR ?? R * 0.56, eLen = spec.engLen ?? eR * 3.3, pods = [];
  const wingAt = (f) => { const x = rootX + (half - rootX) * f; return { x, y: wingY + (x - rootX) * dihedral, z: wingZ - (x - rootX) * sweep, c: chord + (tipC - chord) * f }; };
  const props = [];
  if (spec.prop) {
    for (const sd of [-1, 1]) {
      const w = wingAt(0.3), x = sd * w.x, y = w.y - 0.25, z = w.z + 0.2;
      const nac = CY(0.42, 0.34, 3.4, 16); nac.rotateX(HALF); nac.translate(x, y, z - 0.9); geos.push(tint(nac, BODY));
      const sp = new THREE.ConeGeometry(0.3, 0.7, 14); sp.rotateX(HALF); sp.translate(x, y, z + 1.15); geos.push(tint(sp, 0x2a2d33));
      const bl = [];
      for (let k = 0; k < 6; k++) { const b = B(0.2, 1.75, 0.05); b.translate(0, 0.95, 0); b.rotateY(0.5); b.rotateZ(k * Math.PI / 3); bl.push(tint(b, 0x1d1f23)); }
      const pm = new THREE.Mesh(mergeColored(bl), AIR_PAINT); pm.position.set(x, y, z + 0.85); pm.userData.spinProp = true; group.add(pm); props.push(pm);
      const mrr = Math.max(0.46, R * 0.28), legH = y - 0.2 - mrr;
      parts.push({ geo: B(0.16, legH, 0.16), color: DARK, x, y: (y - 0.2 + mrr) / 2, z: z - 1.2 });     // the main gear folds out of the engine pod
    }
  } else if (spec.rear) {
    for (const sd of [-1, 1]) { const x = sd * (R + eR * 0.95), y = cy + R * 0.42, z = zA + eLen * 0.5; enginePod(eR, eLen, BODY, geos, x, y, z); parts.push({ geo: B(eR * 0.9, 0.22, eLen * 0.55), color: BODY, x: sd * (R + eR * 0.2), y, z }); }
  } else {
    const at = spec.engines === 4 ? [0.3, 0.56] : [0.33];
    for (const f of at) for (const sd of [-1, 1]) {
      const w = wingAt(f), x = sd * w.x, y = w.y - eR * 1.12, z = w.z + eLen * 0.18;
      enginePod(eR, eLen, spec.engColor ?? BODY, geos, x, y, z);
      const py = wingPanel([x, y + eR * 0.85, z + eLen * 0.2], eLen * 0.9, [x, w.y, w.z - w.c * 0.05], w.c * 0.55, 0.1, 0.08); geos.push(tint(py, GREY));   // the pylon
    }
  }

  // ---- tail ----
  const finH = spec.finH ?? R * 3.1, finC = spec.finC ?? chord * 0.95, finZ = zT + tailLen * 0.62, finY = cy + R * 0.86;
  const finTip = [0, finY + finH, finZ - finH * 0.75];
  { const f = wingPanel([0, 0, 0], finC, [finH, 0, -finH * 0.75], finC * 0.42, 0.1, 0.09); f.rotateZ(HALF); f.translate(0, finY, finZ); geos.push(tint(f, TAILC)); }
  const stabS = spec.stab ?? span * 0.2, stabC = finC * 0.62;
  const stabAt = spec.tTail ? [0.12, finTip[1] - 0.1, finTip[2] + stabC * 0.25] : [R * 0.5, cy + R * 0.42, zT + tailLen * 0.5];
  for (const sd of [-1, 1]) geos.push(tint(wingPanel([sd * stabAt[0], stabAt[1], stabAt[2]], stabC, [sd * stabS, stabAt[1] + (spec.tTail ? 0 : stabS * 0.1), stabAt[2] - stabS * 0.62], stabC * 0.4, 0.1, 0.09), GREY));
  if (spec.tri) { enginePod(eR, eLen * 1.15, TAILC, geos, 0, finY + eR * 0.75, finZ - finC * 0.2); }

  // ---- landing gear ----
  const wheel = (x, y, z, r, w) => parts.push({ geo: CY(r, r, w, 16), color: TYRE, x, y, z, rz: HALF }, { geo: CY(r * 0.5, r * 0.5, w + 0.02, 12), color: 0xb9bec5, x, y, z, rz: HALF });
  const nr = Math.max(0.32, R * 0.2), mr = Math.max(0.46, R * 0.28);
  const nz = zS - R * 0.3;
  parts.push({ geo: CY(0.09, 0.09, cy - R * 0.9 - nr, 10), color: METAL, y: (cy - R * 0.9 + nr) / 2, z: nz });
  for (const sd of [-1, 1]) wheel(sd * 0.26, nr, nz, nr, 0.2);
  if (!spec.prop) {
    const sets = spec.bogies ?? (R > 2.4 ? 2 : 1), mz = wingZ - chord * 0.62, mx = spec.rear ? R * 1.15 : Math.max(R * 1.05, 2.6);
    const legs = spec.engines === 4 ? [[mx, mz], [mx * 0.42, mz - chord * 0.35]] : [[mx, mz]];
    for (const [lx, lz] of legs) for (const sd of [-1, 1]) {
      parts.push({ geo: CY(0.13, 0.13, wingY - mr + 0.2, 10), color: METAL, x: sd * lx, y: (wingY + mr) / 2, z: lz });
      for (let b = 0; b < sets; b++) for (const o of [-1, 1]) wheel(sd * lx + o * 0.3, mr, lz + (b - (sets - 1) / 2) * mr * 2.25, mr, 0.28);
    }
  } else for (const sd of [-1, 1]) { const w = wingAt(0.3); for (const o of [-1, 1]) wheel(sd * w.x + o * 0.26, mr, w.z - 1.0, mr, 0.24); }
  // aerials and a beacon bump
  parts.push({ geo: B(0.05, 0.4, 0.5), color: 0xdfe2e6, y: cy + R + 0.15, z: zS - L * 0.12 }, { geo: B(0.05, 0.35, 0.4), color: 0xdfe2e6, y: cy - R - 0.12, z: zS - L * 0.3 });

  if (parts.length) geos.push(mergeParts(parts));
  const mesh = new THREE.Mesh(mergeColored(geos), AIR_PAINT);
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  group.children.unshift(group.children.pop());                      // the body first (the lights are measured from it)
  if (humpGeo) { const hm = new THREE.Mesh(humpGeo, AIR_PAINT); hm.castShadow = true; hm.receiveShadow = true; hm.name = 'hump'; group.add(hm); }

  // ---- the airline's name on the cabin, and its mark on the fin ----
  if (liv.name) {
    const nm = nameStrip(liv.name.toUpperCase(), '#' + new THREE.Color(liv.cheat).getHexString());
    const hgt = Math.min(1.5, R * 0.62), len = hgt * 8 * nm.frac, a = Math.asin(0.62);
    for (const sd of [-1, 1]) {
      const g = new THREE.PlaneGeometry(len, hgt);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * nm.frac);
      const m = new THREE.Mesh(g, nm.mat); m.rotation.y = sd * HALF; m.position.x = sd * (R + 0.03);
      const pivot = new THREE.Group(); pivot.position.set(0, cy, zS - 2.6 - len / 2 - (spec.hump ? L * 0.3 : 0)); pivot.rotation.z = sd * a;
      pivot.add(m); group.add(pivot);
    }
  }
  if (tailLogo) { const s = Math.min(finH * 0.5, finC * 0.5); tailLogo(group, finY + finH * 0.48, finZ - finC * 0.42 - finH * 0.36, s, s * 0.84, 0.14); }

  // where things are, for the game: the front left door (jet bridges), size, a window seat
  group.userData.door = { z: doors[0], y: cy + R * 0.12 - dh / 2, side: R };
  group.userData.size = { L, R, span, cy, top: finTip[1] };
  group.userData.seat = { x: 0, y: cy + R * 0.5, z: L * 0.05 };      // where the camera looks while you ride (you are hidden inside)
  // everything gfx/cabin.js needs to fit a walk-in cabin inside this body: the fuselage stations, doors, windows, wing box
  group.userData.cabin = {
    spec, L, R, cy, zS, zA, noseLen, tailLen, st, doors, dh, dw, winY, wy, win0, win1, winPitch: spec.winPitch ?? 0.52,
    wingY, wingZ, chord, rootX, high, wingTop: wingY + 0.5 * (high ? 0.15 : 0.13) * chord,
    body: BODY, cheat: CHEAT, tail: TAILC,
  };
  return group;
}

// the seven types at the big airports (lengths and spans in metres, close to the real kinds of aeroplane)
export const JET_TYPES = [
  { typeName: 'Airliner', cruise: 95, spec: { L: 37.6, R: 1.95, span: 35.8, engines: 2, engR: 1.12 } },
  { typeName: 'Widebody', cruise: 100, spec: { L: 57, R: 2.95, span: 60, engines: 2, engR: 1.7, sweep: 31, chord: 11.5 } },
  { typeName: 'Regional Jet', cruise: 88, spec: { L: 29, R: 1.42, span: 23.2, rear: true, tTail: true, engR: 0.72, engLen: 3.0, sweep: 24, finH: 4.4, winPitch: 0.5 } },
  { typeName: 'Jumbo', cruise: 102, spec: { L: 68, R: 3.25, span: 62, engines: 4, engR: 1.3, hump: true, sweep: 35, chord: 13.5, finH: 9.6 } },
  { typeName: 'Cargo Freighter', cruise: 90, spec: { L: 52, R: 2.75, span: 50, engines: 2, engR: 1.5, freighter: true, sweep: 30, chord: 10 } },
  { typeName: 'Turboprop Airliner', cruise: 72, spec: { L: 26.5, R: 1.38, span: 27, prop: true, tTail: true, sweep: 2, chord: 2.7, taper: 0.6, finH: 4.3, gear: 1.25, winPitch: 0.55 } },
  { typeName: 'TriJet', cruise: 98, spec: { L: 47, R: 2.55, span: 44, engines: 2, tri: true, engR: 1.25, sweep: 32, chord: 9, finH: 8.6 } },
];
