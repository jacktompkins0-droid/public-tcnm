// jackroad.js — Jack's road and the red driverless minivan.
// The road runs up the Durango & Silverton's valley floor, 13 m to the house side of the track, from the west end
// of Durango (just past the last building on the track side of Main Avenue) to the foot of the hill at Jack's Station (about 2 km). The valley floor is already level
// there, so nothing is graded: the asphalt simply lies on it.
// The minivan has no driver. It shuttles between the two stops by itself; stand anywhere beside the road and
// call it and it comes to you; once aboard, A sends it to Durango and D to Jack's Station.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, railsNear } from './world.js';

const OFF = 13, HALF = 3.0, LANE = 1.45;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const RED = 0xd3101c, WHITE = 0xf6f6f2, LBLUE = 0x7fd0f5, DARK = 0x15171b;

// a sleek one-box minivan: the side outline swept across the width with rounded edges. Front is +z.
function buildVan() {
  const g = new THREE.Group(), W = 1.96;
  const sh = new THREE.Shape();
  sh.moveTo(-2.3, 0.34);
  sh.lineTo(-2.46, 0.5); sh.quadraticCurveTo(-2.52, 0.95, -2.42, 1.25);
  sh.quadraticCurveTo(-2.3, 1.66, -1.7, 1.72);
  sh.quadraticCurveTo(-0.4, 1.8, 0.55, 1.7);
  sh.quadraticCurveTo(1.3, 1.5, 1.9, 1.06);
  sh.quadraticCurveTo(2.42, 0.92, 2.5, 0.62);
  sh.lineTo(2.44, 0.38); sh.lineTo(2.2, 0.32); sh.lineTo(-2.3, 0.34);
  const body = new THREE.ExtrudeGeometry(sh, { depth: W - 0.26, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.13, bevelSegments: 4, curveSegments: 14 });
  body.translate(0, 0, -(W - 0.26) / 2); body.rotateY(-Math.PI / 2);
  const bm = new THREE.Mesh(body, new THREE.MeshPhongMaterial({ color: RED, emissive: 0x3a0306, specular: 0xffffff, shininess: 90 })); bm.castShadow = true; g.add(bm);
  // the glass: one dark band right round, a little proud of the body
  const gl = new THREE.Shape();
  gl.moveTo(-2.18, 1.1); gl.quadraticCurveTo(-2.2, 1.5, -1.75, 1.63); gl.quadraticCurveTo(-0.4, 1.72, 0.6, 1.66); gl.quadraticCurveTo(1.3, 1.5, 1.84, 1.13); gl.lineTo(-2.18, 1.1);
  const glass = new THREE.ExtrudeGeometry(gl, { depth: W + 0.012, bevelEnabled: false, curveSegments: 14 });
  glass.translate(0, 0.035, -(W + 0.012) / 2); glass.rotateY(-Math.PI / 2);
  const gm = new THREE.Mesh(glass, new THREE.MeshPhongMaterial({ color: 0x06080b, specular: 0xd8e8ff, shininess: 160 })); g.add(gm);
  const parts = [];
  parts.push({ geo: B(W + 0.02, 0.11, 4.3), color: WHITE, y: 0.66, z: -0.05 });                       // the white band along each side
  parts.push({ geo: B(W + 0.025, 0.035, 4.3), color: LBLUE, y: 0.75, z: -0.05 });                     // a light blue line over it
  parts.push({ geo: B(W - 0.1, 0.16, 4.7), color: DARK, y: 0.3 });                                    // the dark sill
  for (const s of [-1, 1]) for (const p of [-0.55, 0.75]) parts.push({ geo: B(0.02, 0.62, 0.07), color: RED, x: s * (W / 2 + 0.008), y: 1.38, z: p });   // door pillars across the glass
  parts.push({ geo: B(0.9, 0.05, 1.5), color: WHITE, y: 1.79, z: -0.4 }); parts.push({ geo: B(0.26, 0.052, 1.5), color: LBLUE, y: 1.79, z: -0.4 });        // the stripe over the roof
  { const pod = new THREE.CylinderGeometry(0.2, 0.26, 0.12, 20); parts.push({ geo: pod, color: DARK, y: 1.83, z: 0.75 }); parts.push({ geo: new THREE.CylinderGeometry(0.21, 0.21, 0.03, 20), color: LBLUE, y: 1.9, z: 0.75 }); }   // the sensor on the roof
  for (const z of [-1.55, 1.6]) for (const s of [-1, 1]) {
    const t = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 22); t.rotateZ(Math.PI / 2); parts.push({ geo: t, color: 0x121212, x: s * (W / 2 - 0.12), y: 0.36, z });
    const h = new THREE.CylinderGeometry(0.22, 0.22, 0.27, 16); h.rotateZ(Math.PI / 2); parts.push({ geo: h, color: 0xc9ccd2, x: s * (W / 2 - 0.115), y: 0.36, z });
    const c = new THREE.CylinderGeometry(0.08, 0.08, 0.28, 12); c.rotateZ(Math.PI / 2); parts.push({ geo: c, color: RED, x: s * (W / 2 - 0.11), y: 0.36, z });
  }
  const pm = new THREE.Mesh(mergeParts(parts), PART_MAT); pm.castShadow = true; g.add(pm);
  const lamp = (w, h, color, y, z) => { const m = new THREE.Mesh(B(w, h, 0.05), new THREE.MeshBasicMaterial({ color, toneMapped: false })); m.position.set(0, y, z); g.add(m); };
  lamp(1.6, 0.06, 0xfff6dc, 0.86, 2.47); lamp(1.7, 0.06, 0xff2a2a, 1.0, -2.49);                       // a light bar across each end
  g.traverse((o) => { if (o.isMesh) { o.userData.noCull = true; o.__noCull = true; } });
  return g;
}

export function buildJackRoad(scene, rail, env = {}) {
  const group = new THREE.Group(); group.name = 'jack-road'; scene.add(group);
  // (5 Dec 2026) the road used to begin at 612, beside the depot, and ran under the depot and through the seven brick
  // blocks on the track side of Main Avenue (the town was built larger after the road). It now begins past the hotel
  // at the head of the avenue, which is what the note at the top of this file always said.
  const S0 = env.s0 ?? 860, S1 = env.s1 ?? rail.jackS - 56, STEP = 3;
  // the centre line
  const pts = [];
  // (where the valley floor drops away, at the gorge the railway crosses on its trestle, the road keeps its level
  // and goes over on a timber bridge of its own; it never goes down to the line that runs along the gorge's floor)
  for (let s = S0; s <= S1 + 0.01; s += STEP) {
    const p = rail.at(s), d = rail.dirAt(s); const x = p[0] + d.z * OFF, z = p[2] - d.x * OFF;
    let low = 1e9; for (const o of [OFF - HALF - 1, OFF, OFF + HALF + 1]) low = Math.min(low, heightAt(p[0] + d.z * o, p[2] - d.x * o));
    const deck = low < p[1] - 2.2;
    pts.push({ x, z, y: deck ? p[1] - 0.66 : heightAt(x, z) + 0.06, deck });
  }
  for (let pass = 0; pass < 4; pass++) for (let i = 1; i < pts.length - 1; i++) pts[i].y = (pts[i - 1].y + pts[i].y * 2 + pts[i + 1].y) / 4;
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const L = cum[cum.length - 1];
  const frame = (s) => { s = Math.max(0, Math.min(L, s)); let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = pts[lo], b = pts[hi], t = (s - cum[lo]) / ((cum[hi] - cum[lo]) || 1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, tx, tz, rx: tz, rz: -tx }; };     // r: toward the house side (the left of the way up, away from the track)
  const sNear = (x, z) => { let best = 0, bd = 1e18; for (let i = 0; i < pts.length; i++) { const d = (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } } return { s: cum[best], d: Math.sqrt(bd) }; };

  // ---- the asphalt, its lines, a turning circle at each end ----
  {
    const v = [], col = [], idx = [], n = pts.length;
    for (let i = 0; i < n; i++) { const f = frame(cum[i]);
      for (const [o, dy, c] of [[-HALF - 0.7, -0.8, 0.19], [-HALF, 0, 0.12], [HALF, 0, 0.12], [HALF + 0.7, -0.8, 0.19]]) { v.push(f.x + f.rx * o, f.y + dy, f.z + f.rz * o); const k = 1 - Math.max(0, Math.min(1, (cum[i] - 150) / 40)); col.push(c + (0.56 - c) * k, c + (0.52 - c) * k, c * 1.04 + (0.44 - c * 1.04) * k); } }   // (the first 150 m out of Durango is a gravel road: the old town has no asphalt)
    for (let i = 0; i < n - 1; i++) { const a = i * 4, b = a + 4; for (const k of [0, 1, 2]) idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.receiveShadow = true; m.userData.noCull = true; group.add(m);
    const lv = [], li = [], lc = [];
    const strip = (s0, s1, o, w, c) => { const a = frame(s0), b = frame(s1), k = lv.length / 3;
      lv.push(a.x + a.rx * (o - w), a.y + 0.025, a.z + a.rz * (o - w), a.x + a.rx * (o + w), a.y + 0.025, a.z + a.rz * (o + w), b.x + b.rx * (o - w), b.y + 0.025, b.z + b.rz * (o - w), b.x + b.rx * (o + w), b.y + 0.025, b.z + b.rz * (o + w));
      for (let q = 0; q < 4; q++) lc.push(c[0], c[1], c[2]); li.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); };
    for (let s = 171; s < L - 3; s += 3) { strip(s, s + 3, -HALF + 0.22, 0.07, [0.93, 0.93, 0.93]); strip(s, s + 3, HALF - 0.22, 0.07, [0.93, 0.93, 0.93]); if (Math.round(s / 3) % 3 !== 2) strip(s, s + 3, 0, 0.07, [0.91, 0.79, 0.29]); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lv, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3)); lg.setIndex(li);
    const lm = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); lm.userData.noCull = true; group.add(lm);
  }

  // ---- the timber bridge(s): a deck, a rail each side, bents down to the ground (none standing on a track) ----
  {
    const parts = [], TIMBER = 0x6a4a2c, TIMBER_D = 0x4f3620;
    for (let i = 0; i < pts.length - 1; i++) {
      const under = pts[i].y - heightAt(pts[i].x, pts[i].z);
      if (!(pts[i].deck || under > 1.0)) continue;
      const f = frame(cum[i] + STEP / 2), yaw = Math.atan2(f.tx, f.tz), len = cum[i + 1] - cum[i] + 0.05;
      parts.push({ geo: B(HALF * 2 + 1.8, 0.5, len), color: TIMBER_D, x: f.x, y: f.y - 0.3, z: f.z, ry: yaw });
      if (env.addWalkable && under > 1.0) env.addWalkable(f.x, f.z, yaw, HALF + 0.9, len / 2 + 0.05, f.y);
      for (const sd of [-1, 1]) { const x = f.x + f.rx * sd * (HALF + 0.7), z = f.z + f.rz * sd * (HALF + 0.7);
        parts.push({ geo: B(0.14, 0.14, len), color: TIMBER, x, y: f.y + 1.0, z, ry: yaw }); parts.push({ geo: B(0.12, 0.1, len), color: TIMBER, x, y: f.y + 0.55, z, ry: yaw }); parts.push({ geo: B(0.16, 1.05, 0.16), color: TIMBER_D, x, y: f.y + 0.5, z, ry: yaw }); }
      if (i % 3 === 0 && under > 2.5) {                               // a bent every 9 m
        let clear = true;
        for (const sd of [-1, 1]) { const bx = f.x + f.rx * sd * (HALF + 0.4), bz = f.z + f.rz * sd * (HALF + 0.4); if (railsNear(bx, bz, 5.5).some((q) => q.y < f.y - 3)) clear = false; }
        if (railsNear(f.x, f.z, 5.5).some((q) => q.y < f.y - 3)) clear = false;
        if (clear) {
          const gy = Math.min(heightAt(f.x + f.rx * (HALF + 0.4), f.z + f.rz * (HALF + 0.4)), heightAt(f.x - f.rx * (HALF + 0.4), f.z - f.rz * (HALF + 0.4))) - 0.5, h = f.y - 0.5 - gy;
          for (const sd of [-1, 0, 1]) parts.push({ geo: B(0.32, h, 0.32), color: TIMBER, x: f.x + f.rx * sd * (HALF + 0.4), y: gy + h / 2, z: f.z + f.rz * sd * (HALF + 0.4), ry: yaw });
          for (let y = gy + 4; y < f.y - 2; y += 6) parts.push({ geo: B(HALF * 2 + 1.4, 0.2, 0.2), color: TIMBER_D, x: f.x, y, z: f.z, ry: yaw + Math.PI / 2 * 0 });
          parts.push({ geo: B(HALF * 2 + 2, 0.35, 0.4), color: TIMBER_D, x: f.x, y: f.y - 0.7, z: f.z, ry: yaw });
        }
      }
    }
    if (parts.length) { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; m.userData.noCull = true; group.add(m); const m2 = m.clone(); m2.rotation.y += Math.PI; m2.userData.noCull = true; group.add(m2); }
  }

  // ---- the two stops: a paved bay on the house side, a small red and white shelter, a name board ----
  const sign = (text, old) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const q = c.getContext('2d'); q.fillStyle = old ? '#e8dcc0' : '#f6f6f2'; q.fillRect(0, 0, 1024, 128); q.fillStyle = old ? '#3a2a1a' : '#d3101c'; q.fillRect(0, 0, 1024, 14); q.fillRect(0, 114, 1024, 14); q.font = old ? 'bold 62px Georgia' : 'bold 60px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(text, 512, 66); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t }); };
  const stops = [{ s: 9, name: 'Durango', to: "Jack's Station" }, { s: L - 9, name: "Jack's Station", to: 'Durango' }];
  {
    const parts = [];
    for (const st of stops) {
      const f = frame(st.s), yaw = Math.atan2(f.tx, f.tz), at = (o, a = 0) => [f.x + f.rx * o + f.tx * a, f.z + f.rz * o + f.tz * a];
      const old = st.name === 'Durango';                  // Durango is an 1880s town: its stop is a plank walk and a shingled wooden shelter, nothing modern
      const WOOD = 0x8a6a42, WOOD_D = 0x5f4526, SHINGLE = 0x4a3b30;
      if (old) {
        { const [x, z] = at(HALF + 2); parts.push({ geo: B(4, 0.2, 14), color: WOOD, x, y: f.y + 0.04, z, ry: yaw }); for (let k = -6; k <= 6; k += 1.0) { const [px, pz] = at(HALF + 2, k); parts.push({ geo: B(4, 0.205, 0.05), color: WOOD_D, x: px, y: f.y + 0.04, z: pz, ry: yaw }); } }
        for (const a of [-2.4, 2.4]) for (const o of [HALF + 1.9, HALF + 3.7]) { const [px, pz] = at(o, a); parts.push({ geo: B(0.18, 2.5, 0.18), color: WOOD_D, x: px, y: f.y + 1.35, z: pz, ry: yaw }); }
        { const [x, z] = at(HALF + 2.8); const r1 = B(2.6, 0.1, 5.8); r1.rotateZ(0.32); parts.push({ geo: r1, color: SHINGLE, x, y: f.y + 2.85, z, ry: yaw }); parts.push({ geo: B(0.14, 0.14, 5.8), color: WOOD_D, x: at(HALF + 1.9)[0], y: f.y + 2.55, z: at(HALF + 1.9)[1], ry: yaw }); }
        { const [x, z] = at(HALF + 3.72); parts.push({ geo: B(0.08, 1.5, 5.0), color: WOOD, x, y: f.y + 0.95, z, ry: yaw }); }
        { const [x, z] = at(HALF + 3.2); parts.push({ geo: B(0.5, 0.08, 3.2), color: WOOD_D, x, y: f.y + 0.62, z, ry: yaw }); for (const a of [-1.4, 1.4]) { const [px, pz] = at(HALF + 3.2, a); parts.push({ geo: B(0.4, 0.5, 0.08), color: WOOD_D, x: px, y: f.y + 0.38, z: pz, ry: yaw }); } }
        { const [x, z] = at(HALF + 1.86); const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.55), sign("STAGE TO JACK'S STATION", true)); m.position.set(x, f.y + 2.25, z); m.rotation.y = yaw - Math.PI / 2; m.userData.noCull = true; group.add(m); const m2 = m.clone(); m2.rotation.y += Math.PI; m2.userData.noCull = true; group.add(m2); }
        // the road ends here in a gravel turning loop
        { const e = frame(0); parts.push({ geo: new THREE.CylinderGeometry(8.5, 8.5, 0.1, 36), color: 0x9a8f7c, x: e.x, y: e.y - 0.03, z: e.z }); parts.push({ geo: new THREE.CylinderGeometry(2.2, 2.2, 0.16, 24), color: 0x5f7a45, x: e.x, y: e.y + 0.03, z: e.z }); }
      } else {
        { const [x, z] = at(HALF + 2); parts.push({ geo: B(4, 0.2, 14), color: 0xc9c9c4, x, y: f.y + 0.04, z, ry: yaw }); parts.push({ geo: B(0.3, 0.21, 14), color: RED, x: at(HALF + 0.15)[0], y: f.y + 0.045, z: at(HALF + 0.15)[1], ry: yaw }); }
        for (const a of [-2.4, 2.4]) { const [px, pz] = at(HALF + 3.4, a); parts.push({ geo: B(0.12, 2.5, 0.12), color: RED, x: px, y: f.y + 1.35, z: pz, ry: yaw }); }
        { const [x, z] = at(HALF + 2.9); parts.push({ geo: B(2.2, 0.12, 5.6), color: WHITE, x, y: f.y + 2.66, z, ry: yaw }); parts.push({ geo: B(2.3, 0.06, 5.7), color: RED, x, y: f.y + 2.58, z, ry: yaw }); parts.push({ geo: B(0.5, 0.07, 5.6), color: LBLUE, x, y: f.y + 2.73, z, ry: yaw }); }
        { const [x, z] = at(HALF + 3.4); parts.push({ geo: B(0.5, 0.1, 3.2), color: WOOD, x: at(HALF + 3.1)[0], y: f.y + 0.6, z: at(HALF + 3.1)[1], ry: yaw });
          const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.58), sign('RED MINIVAN  \u00b7  ' + st.name.toUpperCase() + '  \u2192  ' + st.to.toUpperCase())); m.position.set(x, f.y + 2.2, z); m.rotation.y = yaw - Math.PI / 2; m.userData.noCull = true; group.add(m); const m2 = m.clone(); m2.rotation.y += Math.PI; m2.userData.noCull = true; group.add(m2); }
        { const e = frame(L), c = new THREE.CylinderGeometry(8.5, 8.5, 0.1, 36); parts.push({ geo: c, color: 0x1f2023, x: e.x, y: e.y - 0.03, z: e.z });
          parts.push({ geo: new THREE.CylinderGeometry(2.2, 2.2, 0.16, 24), color: 0x4f8a52, x: e.x, y: e.y + 0.03, z: e.z }); parts.push({ geo: new THREE.CylinderGeometry(2.35, 2.35, 0.1, 24), color: WHITE, x: e.x, y: e.y + 0.02, z: e.z }); }
      }
      const [bx, bz] = at(HALF + 2); st.x = bx; st.z = bz; st.y = f.y + 0.14;
      if (env.addWalkable) env.addWalkable(bx, bz, yaw, 2, 7, f.y + 0.14);
    }
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; m.userData.noCull = true; group.add(m);
  }

  // ---- the minivan ----
  const van = buildVan(); van.rotation.order = 'YXZ'; scene.add(van);
  const V_MAX = 24;
  let s = stops[1].s, dirn = -1, v = 0, wait = 20, at = 1, goal = stops[0].s, called = false, face = -1, spin = 0;
  const place = () => {
    const f = frame(s);
    van.position.set(f.x - f.rx * LANE * face, f.y + 0.02, f.z - f.rz * LANE * face);                 // keeps to the right of the way it is going
    const a = frame(s + 2.5), b = frame(s - 2.5);
    van.rotation.y = Math.atan2(f.tx * face, f.tz * face) + spin; van.rotation.x = -Math.atan2(a.y - b.y, 5) * face;
  };
  place();
  const ride = {
    name: 'red minivan', emoji: '🚐', mounts: [van], seat: { x: 0, y: 0.1, z: -0.2 }, camDist: 10, jackVan: true,
    get board() { const f = frame(s); return { x: f.x + f.rx * (HALF + 2) * 1, z: f.z + f.rz * (HALF + 2) - 2 }; },
  };
  let calledT = 0, arrived = false;
  const setGoal = (g) => { goal = Math.max(stops[0].s, Math.min(stops[1].s, g)); const d = goal > s ? 1 : -1; if (Math.abs(goal - s) < 0.5) return; if (d !== dirn) v = 0; face = d; dirn = d; at = -1; wait = 0; arrived = false; };
  return {
    group, van, ride, stops, length: L, frameAt: frame,
    get standingAt() { return at; },
    // true once after it reaches a stop or the place it was called to
    takeArrived() { const a = arrived; arrived = false; return a; },
    get stopped() { return v < 0.05; },
    get next() { return stops[at === 0 ? 1 : 0].name; },
    // how near the minivan is when it is standing still (null while it is moving)
    near(x, z) { return v < 0.3 ? Math.hypot(van.position.x - x, van.position.z - z) : null; },
    // how far (x, z) is from the road, and whether the van could be called there
    roadNear(x, z) { const r = sNear(x, z); return r.d < 16 ? r : null; },
    leaveSoon(sec = 4) { if (at >= 0) { wait = Math.min(wait, sec); called = false; } },
    info() { return { called }; },
    // come to the road beside (x, z) and wait there
    call(x, z) { const r = sNear(x, z); called = true; calledT = 0; setGoal(r.s); },
    // aboard: go to one end or the other
    sendTo(k) { called = false; setGoal(stops[k].s); },
    update(dt, aboard) {
      if (at >= 0 || (v === 0 && Math.abs(goal - s) < 0.5)) {
        if (called) {                                              // called: it waits for you (a minute and a half), then takes you to the farther end
          calledT += dt;
          if (aboard) { called = false; setGoal(stops[1].s - s > s - stops[0].s ? stops[1].s : stops[0].s); }
          else if (calledT > 90) { called = false; wait = 0; }
          return;
        }
        wait -= dt; if (wait > 0) return;
        if (at >= 0) setGoal(stops[at === 0 ? 1 : 0].s); else setGoal(stops[1].s);
      }
      const left = Math.abs(goal - s);
      const f0 = frame(s), f1 = frame(s + dirn * 28), turn = Math.abs(Math.atan2(f0.tx * f1.tz - f0.tz * f1.tx, f0.tx * f1.tx + f0.tz * f1.tz));
      const want = Math.min(V_MAX, 9 + 15 / (1 + turn * 5), Math.sqrt(2 * 2.0 * Math.max(0, left - 0.2)) + 0.4);
      v += Math.max(-3 * dt, Math.min(2 * dt, want - v));
      const step = Math.min(left, v * dt);
      s += dirn * step;
      if (left - step < 0.05) { v = 0; s = goal; arrived = true; at = Math.abs(s - stops[0].s) < 0.5 ? 0 : Math.abs(s - stops[1].s) < 0.5 ? 1 : -1; wait = at >= 0 ? 25 : 1e9; if (at < 0 && !called) wait = 8; }
      place();
    },
    info: () => ({ s, v, at, dirn, goal, L, called }),
  };
}
