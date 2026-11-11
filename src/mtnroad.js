// mtnroad.js — the mountain road from Eagle Pass Summit to Durango, and the driverless electric bus that runs on it.
// The mountains here are far too rough to lay a road across by itself, so it does what real mountain roads do:
// it shares the railway's valley. It runs 30 m to one side of the main line from Eagle Pass, at the railway's own
// easy grade, then swings west below the Durango & Silverton's turning loop to end at the foot of Main Avenue
// behind the Durango depot.
//   planMtnRoad(main, others)  before the land is shaped: where it runs and how high (a track-like table the ground
//                              is graded to, like a railway's, but narrower)
//   buildMtnRoad(scene, plan, env)  afterwards: the asphalt, the lines, guard rails where the ground falls away,
//                              bridge decks where it crosses a gully, the two bus stops and the bus
// You can drive it (the table is handed to the car game as one more road) or take the bus (E at a stop).
import * as THREE from 'three';
import { OpenTrack, TrackTable } from './track.js';
import { mergeParts, PART_MAT } from './util.js';

const SIDE = -30;                 // which side of the main line, and how far (m)
const HALF = 3.6;                 // half the width of the asphalt
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function planMtnRoad(main, others, ends) {
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  const L = main.L, s0 = main.closestS(ends.from[0], ends.from[1]), s1 = main.closestS(ends.leave[0], ends.leave[1]);
  const fwd = ((s1 - s0) % L + L) % L, dir = fwd < L / 2 ? 1 : -1, len = dir > 0 ? fwd : L - fwd;
  const raw = [];
  // beside the main line
  for (let d = 30; d <= len; d += 8) {
    const s = ((s0 + dir * d) % L + L) % L;
    main.posAt(s, P); main.tanAt(s, T);
    const il = 1 / (Math.hypot(T.x, T.z) || 1);
    raw.push([P.x + T.z * il * SIDE, P.y, P.z - T.x * il * SIDE]);
  }
  // then on to Durango: a few points by hand, eased in with a spline
  const last = raw[raw.length - 1], prev = raw[raw.length - 4];
  const way = [prev, last, ...ends.via.map(([x, z, y]) => [x, y, z])];
  for (let i = 1; i < way.length - 1; i++) {
    const p0 = way[i - 1], p1 = way[i], p2 = way[i + 1], p3 = way[Math.min(way.length - 1, i + 2)];
    const n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[2] - p1[2]) / 8));
    for (let k = 1; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
      raw.push([f(0), f(1), f(2)]);
    }
  }
  // where it crosses another track on the level, it takes that track's height
  for (const p of raw) {
    let best = null;
    for (const t of others) { const q = t.nearest(p[0], p[2], 14); if (q && Math.abs(q.y - p[1]) < 6 && (!best || q.d < best.d)) best = q; }
    if (best) p[1] = best.y;
  }
  // smooth the heights along the road (several passes of a short average), keeping the ends
  for (let pass = 0; pass < 6; pass++) { const y = raw.map((p) => p[1]); for (let i = 1; i < raw.length - 1; i++) { const a = Math.max(0, i - 3), b = Math.min(raw.length - 1, i + 3); let sum = 0; for (let k = a; k <= b; k++) sum += y[k]; raw[i][1] = sum / (b - a + 1); } }
  const table = new OpenTrack(raw, Math.max(256, raw.length * 4), false, { polyline: { x: raw.map((p) => p[0]), y: raw.map((p) => p[1]), z: raw.map((p) => p[2]) } });
  TrackTable.allOpen.pop();                    // (a road is not a railway: no rails are laid on it, no train may take it)
  table.name = 'mtn-road';
  table.__road = true;
  return { table, pts: raw };
}

// the bus: low floor, big windows, no driver's cab, the same at both ends. Front is +z.
function busParts() {
  const W = 0xf2f0ea, G = 0x1f8a70, GL = 0x23303a, parts = [];
  parts.push({ geo: B(2.5, 0.5, 9.6), color: 0x2a2d31, y: 0.55 });                  // the floor pan
  parts.push({ geo: B(2.5, 0.75, 9.8), color: W, y: 1.1 });                          // lower body
  parts.push({ geo: B(2.52, 0.14, 9.82), color: G, y: 1.5 });                        // the green line
  parts.push({ geo: B(2.42, 1.15, 9.5), color: GL, y: 2.15 });                       // the glass, all round
  parts.push({ geo: B(2.5, 0.3, 9.8), color: W, y: 2.86 });                          // roof
  parts.push({ geo: B(1.9, 0.22, 6.2), color: 0x3a3f45, y: 3.1 });                   // the batteries and cooler on top
  for (const z of [-4.86, 4.86]) for (const x of [-1.2, 1.2]) parts.push({ geo: B(0.12, 2.0, 0.12), color: W, x, y: 1.9, z });
  for (const z of [-2.4, 0, 2.4]) for (const x of [-1.24, 1.24]) parts.push({ geo: B(0.06, 1.2, 0.14), color: W, x, y: 2.15, z });
  for (const z of [-4.92, 4.92]) { parts.push({ geo: B(1.5, 0.16, 0.06), color: 0xf7f3d0, y: 1.2, z }); parts.push({ geo: B(1.7, 0.3, 0.06), color: 0x101214, y: 2.62, z }); }
  parts.push({ geo: B(0.06, 1.9, 1.5), color: 0x2b3944, x: 1.26, y: 1.65, z: 0.2 });   // the doors
  for (const z of [-3.1, 3.1]) for (const x of [-1.16, 1.16]) { const g = new THREE.CylinderGeometry(0.46, 0.46, 0.3, 14); g.rotateZ(Math.PI / 2); parts.push({ geo: g, color: 0x151515, x, y: 0.46, z }); }
  for (let k = 0; k < 4; k++) for (const x of [-0.7, 0.7]) { parts.push({ geo: B(0.9, 0.1, 0.5), color: 0x2a6f8a, x, y: 1.25, z: -3.3 + k * 2 }); parts.push({ geo: B(0.9, 0.55, 0.1), color: 0x2a6f8a, x, y: 1.55, z: -3.55 + k * 2 }); }
  return parts;
}

export function buildMtnRoad(scene, plan, env) {
  const { heightAt, addBlocker } = env, table = plan.table, L = table.L;
  const P = new THREE.Vector3(), T = new THREE.Vector3(), group = new THREE.Group();
  scene.add(group);
  const frame = (s) => { table.posAt(s, P); table.tanAt(s, T); const il = 1 / (Math.hypot(T.x, T.z) || 1); return { x: P.x, y: P.y, z: P.z, tx: T.x * il, tz: T.z * il, rx: T.z * il, rz: -T.x * il }; };
  // ---- asphalt with a skirt each side, a dashed line down the middle, a white line each edge ----
  {
    const n = Math.round(L / 4), v = [], idx = [], col = [];
    for (let i = 0; i <= n; i++) {
      const f = frame(L * i / n);
      for (const [o, dy, c] of [[-HALF - 0.9, -1.3, 0.2], [-HALF, 0, 0.115], [HALF, 0, 0.115], [HALF + 0.9, -1.3, 0.2]]) { v.push(f.x + f.rx * o, f.y + dy, f.z + f.rz * o); col.push(c, c, c * 1.04); }
    }
    for (let i = 0; i < n; i++) { const a = i * 4, b = a + 4; for (const k of [0, 1, 2]) idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.receiveShadow = true; group.add(m);
    const parts = [];
    for (let s = 2; s < L; s += 4) {
      const f = frame(s), yaw = Math.atan2(f.tx, f.tz);
      if (Math.round(s / 4) % 3 !== 0) parts.push({ geo: B(0.16, 0.02, 2.6), color: 0xe8c94a, x: f.x, y: f.y + 0.02, z: f.z, ry: yaw });
      for (const o of [-HALF + 0.25, HALF - 0.25]) parts.push({ geo: B(0.14, 0.02, 4.05), color: 0xeeeeee, x: f.x + f.rx * o, y: f.y + 0.02, z: f.z + f.rz * o, ry: yaw });
    }
    // guard rail where the ground falls away, bridge deck and piers where it is well below
    for (let s = 3; s < L; s += 6) {
      const f = frame(s), yaw = Math.atan2(f.tx, f.tz);
      for (const sd of [-1, 1]) {
        const gx = f.x + f.rx * sd * (HALF + 4.5), gz = f.z + f.rz * sd * (HALF + 4.5), drop = f.y - heightAt(gx, gz);
        if (drop > 1.6) { const x = f.x + f.rx * sd * (HALF + 0.35), z = f.z + f.rz * sd * (HALF + 0.35); parts.push({ geo: B(0.12, 0.8, 0.12), color: 0x8a8d92, x, y: f.y + 0.3, z, ry: yaw }, { geo: B(0.08, 0.3, 6.05), color: 0xb9bcc0, x, y: f.y + 0.6, z, ry: yaw }); }
      }
      const under = f.y - heightAt(f.x, f.z);
      if (under > 2.2) {
        parts.push({ geo: B(HALF * 2 + 1.6, 0.7, 6.05), color: 0x9a9690, x: f.x, y: f.y - 0.4, z: f.z, ry: yaw });
        if (Math.round(s / 6) % 3 === 0) for (const sd of [-1, 1]) { const x = f.x + f.rx * sd * 2.6, z = f.z + f.rz * sd * 2.6, h = f.y - 0.7 - heightAt(x, z) + 1; if (h > 0.5) parts.push({ geo: B(1.1, h, 1.1), color: 0x8f8b85, x, y: f.y - 0.7 - h / 2, z, ry: yaw }); }
      }
    }
    const m2 = new THREE.Mesh(mergeParts(parts), PART_MAT); m2.castShadow = true; m2.receiveShadow = true; m2.matrixAutoUpdate = false; group.add(m2);
  }
  // ---- the two stops: a lay-by, a shelter with the name, a sign ----
  const sign = (text, w = 512, h = 96) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#1f8a70'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 54px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 54; while (g.measureText(text).width > w * 0.92 && px > 18) { px -= 3; g.font = `bold ${px}px "Segoe UI", Verdana, sans-serif`; } g.fillText(text, w / 2, h / 2 + 3); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const stops = [{ s: 14, name: 'Eagle Pass Summit', to: 'Durango' }, { s: L - 14, name: 'Durango', to: 'Eagle Pass Summit' }];
  {
    const parts = [];
    for (const st of stops) {
      const f = frame(st.s), yaw = Math.atan2(f.tx, f.tz), sd = env.stopSide ?? -1;
      const at = (o, a = 0) => [f.x + f.rx * sd * o + f.tx * a, f.z + f.rz * sd * o + f.tz * a];
      { const [x, z] = at(HALF + 2.2); parts.push({ geo: B(4.4, 0.24, 16), color: 0xb9b4a8, x, y: f.y + 0.02, z, ry: yaw }); }
      { const [x, z] = at(HALF + 3.6); for (const a of [-2.6, 2.6]) { const [px, pz] = at(HALF + 3.6, a); parts.push({ geo: B(0.14, 2.5, 0.14), color: 0x3a3f45, x: px, y: f.y + 1.4, z: pz, ry: yaw }); }
        parts.push({ geo: B(1.8, 0.12, 5.8), color: 0x1f8a70, x, y: f.y + 2.7, z, ry: yaw }, { geo: B(0.08, 1.9, 5.4), color: 0x9fc6e8, x: at(HALF + 4.4)[0], y: f.y + 1.4, z: at(HALF + 4.4)[1], ry: yaw }, { geo: B(0.5, 0.1, 3.6), color: 0x8a6a48, x: at(HALF + 4.0)[0], y: f.y + 0.6, z: at(HALF + 4.0)[1], ry: yaw });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.9), new THREE.MeshLambertMaterial({ map: sign('BUS  ·  ' + st.name.toUpperCase() + '  →  ' + st.to.toUpperCase(), 1024, 128), side: THREE.DoubleSide }));
        const [sx, sz] = at(HALF + 2.72); m.position.set(sx, f.y + 2.25, sz); m.rotation.y = yaw + Math.PI / 2 * -sd; group.add(m); }
      const [bx, bz] = at(HALF + 2.4); st.x = bx; st.z = bz; st.y = f.y + 0.14;
      if (env.addWalkable) env.addWalkable(bx, bz, yaw, 2.2, 8, f.y + 0.14);
    }
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  }
  void addBlocker;
  // ---- the bus: runs from one stop to the other and back (it is the same at both ends, so it never turns round) ----
  const bus = new THREE.Mesh(mergeParts(busParts()), PART_MAT); bus.castShadow = true; group.add(bus);
  const lamps = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.16), new THREE.MeshBasicMaterial({ color: 0xfff4c8, toneMapped: false, side: THREE.DoubleSide })); lamps.position.set(0, 1.2, 4.95); bus.add(lamps);
  const V_MAX = 21, LANE = 1.75;
  let s = stops[0].s, dirn = 1, v = 0, wait = 14, at = 0;       // at: the stop it stands at (or -1 under way)
  const place = () => {
    const f = frame(s);
    bus.position.set(f.x - f.rx * LANE * dirn, f.y + 0.02, f.z - f.rz * LANE * dirn);       // keeps to the right
    const a = frame(Math.min(L - 0.5, s + 3)), b = frame(Math.max(0.5, s - 3));
    bus.rotation.set(-Math.atan2(a.y - b.y, 6) * dirn, Math.atan2(f.tx * dirn, f.tz * dirn), 0);
  };
  place();
  const ride = {
    name: 'Durango bus', emoji: '🚌', mounts: [bus], seat: { x: -0.7, y: 0.86, z: 2.6 }, camDist: 15,
    get board() { const st = at >= 0 ? stops[at] : null; return st ? { x: st.x, z: st.z - 2 } : { x: bus.position.x, z: bus.position.z - 2 }; },
  };
  return {
    table, stops, ride, bus,
    get standingAt() { return at; },
    get next() { return stops[dirn > 0 ? 1 : 0].name; },
    leaveSoon(sec = 5) { if (at >= 0) wait = Math.min(wait, sec); },
    // how near the standing bus is (null while it is under way)
    near(x, z) { return at >= 0 ? Math.hypot(bus.position.x - x, bus.position.z - z) : null; },
    update(dt) {
      if (at >= 0) { wait -= dt; if (wait > 0) return; at = -1; }
      const goal = dirn > 0 ? stops[1].s : stops[0].s, left = Math.abs(goal - s);
      // slow for bends: look ahead and see how much the road turns
      const f0 = frame(s), f1 = frame(Math.max(0.5, Math.min(L - 0.5, s + dirn * 30)));
      const turn = Math.abs(Math.atan2(f0.tx * f1.tz - f0.tz * f1.tx, f0.tx * f1.tx + f0.tz * f1.tz));
      let want = Math.min(V_MAX, 8 + 13 / (1 + turn * 6), Math.sqrt(2 * 1.6 * Math.max(0, left - 0.2)) + 0.4);
      v += Math.max(-2.4 * dt, Math.min(1.5 * dt, want - v));
      const step = Math.min(left, v * dt);
      s += dirn * step;
      if (left - step < 0.05) { v = 0; at = dirn > 0 ? 1 : 0; dirn = -dirn; wait = 22; }
      place();
    },
    // for tests
    info: () => ({ s, v, at, dirn, L }),
    skipTo(x) { s = Math.max(1, Math.min(L - 1, x)); at = -1; v = 0; place(); },
  };
}
