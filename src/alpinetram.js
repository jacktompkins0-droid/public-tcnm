// alpinetram.js — the Blue Pink Racing Tram: an aerial tramway (cabins hung from a cable on steel towers) between
// Telluride Regional and Aspen Mountain Regional, 5.7 km over the mountains.
//
// It was five white boxes sliding one metre above the ground in a straight line, through whatever stood
// in the way, with no track under them (and its update was never called, so they did not move). A railway
// across that country would need a carved bed, bridges and crossings. A cable car needs none: it goes over
// the rails, the roads and the valleys, which is why real mountain airports and towns are linked this way.
//
//   buildAlpineTram(scene, [stationA, stationB]) -> { update(dt, viewer), getSpots(), stations, towers, report }
// stationA / stationB = { x, z, name }: where the two stations stand (bigairports.js puts each beside its
// terminal). Everything else is worked out from the land: a tower about every 260 m, moved along the line
// if it would stand on a railway or in a building, and tall enough that the cable clears the ground, the
// rails and every roof under it by 9 m.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, meshHeightAt, railsNear, BLOCKERS, addBlocker, addWalkable } from './world.js';

const STEEL = 0x8f979f, DARK = 0x2a2e33, CABIN = 0xf2f4f5, BAND = 0xc8102e, GLASS = 0x86b7cf, CONCRETE = 0xb9b6ae;
const SPACING = 260;        // metres between towers
const CLEAR = 9;            // the cable's lowest point is at least this far above anything under it
const GAUGE = 3.2;          // half the distance between the outbound and the homebound cable
const HANG = 4.6;           // cable down to the cabin floor
const STATION_Y = 5.2;      // the cable's height above the platform inside a station
const SPEED = 9;            // m/s along the cable (a detachable gondola runs at 5 to 7; this one is brisk)
const CABINS = 5;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);

// a part running from point a to point b (a cable span, a brace): a box of the given thickness, already turned
function beam(parts, ax, ay, az, bx, by, bz, w, color) {
  _a.set(ax, ay, az); _b.set(bx, by, bz);
  const len = _a.distanceTo(_b);
  if (len < 0.01) return;
  const g = B(w, w, len);
  _m.lookAt(_a, _b, _up); _q.setFromRotationMatrix(_m);
  _m.compose(_a.clone().add(_b).multiplyScalar(0.5), _q, _s);
  g.applyMatrix4(_m);
  parts.push({ geo: g, color });
}

function inBuilding(x, z, pad) {
  for (const k of BLOCKERS) {
    const dx = x - k.cx, dz = z - k.cz;
    const lx = dx * k.cos - dz * k.sin, lz = dx * k.sin + dz * k.cos;
    if (Math.abs(lx) < k.halfW + pad && Math.abs(lz) < k.halfL + pad) return k;
  }
  return null;
}

// the highest thing under the point (x, z): the ground, a railway (with a train on it), or a roof
function topUnder(x, z) {
  let y = heightAt(x, z);
  for (const r of railsNear(x, z, 8)) y = Math.max(y, r.y + 5.5);
  const k = inBuilding(x, z, 4);
  if (k && Number.isFinite(k.topY)) y = Math.max(y, k.topY);
  return y;
}

export function buildAlpineTram(scene, ends) {
  const [A, Z] = ends;
  const total = Math.hypot(Z.x - A.x, Z.z - A.z);
  const ux = (Z.x - A.x) / total, uz = (Z.z - A.z) / total;      // along the line, A to Z
  const nx = uz, nz = -ux;                                        // to the right of it
  const yaw = Math.atan2(ux, uz);
  const at = (s, side = 0) => [A.x + ux * s + nx * side, A.z + uz * s + nz * side];

  // ---- where the towers stand --------------------------------------------------------------------
  // A ropeway's towers stand on the high points, and the cable hangs across the valleys between them.
  // Take the land's profile every 10 m (with whatever stands on it), lift it by the room a cabin needs,
  // and stretch a string over it from station to station: where the string touches, a tower goes.
  // Long spans then get a tower in between wherever the ground comes within 75 m of the cable.
  const moved = [];
  const STEP = 10, N = Math.round(total / STEP);
  const prof = [];
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * total, [x, z] = at(s);
    prof.push({ s, x, z, top: topUnder(x, z) });
  }
  const need = (q) => q.top + CLEAR + HANG + 3.5;                  // where the cable must at least be over q
  const first = { s: 0, station: true }, last = { s: total, station: true };
  for (const p of [first, last]) {
    const [x, z] = at(p.s); p.x = x; p.z = z; p.ground = meshHeightAt(x, z);
    p.y = p.ground + STATION_Y;
  }
  const PORTAL = 50;                                               // a tower this far out of each station lifts the cable clear at once
  const portalY = (sp) => { const q = prof[Math.round(sp / STEP)]; return q.top + CLEAR + HANG + 3.5; };
  const hull = [{ s: 0, y: first.y }, { s: PORTAL, y: portalY(PORTAL), keep: true }];
  const cross = (o, a, c) => (a.s - o.s) * (c.y - o.y) - (a.y - o.y) * (c.s - o.s);
  const iP = Math.round(PORTAL / STEP), sP2 = total - PORTAL;
  for (let i = iP + 1; i <= N - iP; i++) {
    const q = i === N - iP ? { s: sP2, y: portalY(sP2), keep: true } : { s: prof[i].s, y: need(prof[i]) };
    while (hull.length >= 3 && !hull[hull.length - 1].keep && cross(hull[hull.length - 2], hull[hull.length - 1], q) >= 0) hull.pop();
    hull.push(q);
  }
  hull.push({ s: total, y: last.y });
  const marks = hull.slice(1, -1).map((h) => h.s);
  const groundGap = (a, b, sMid) => {                                // cable (as a straight line a to b) above the land at sMid
    const q = prof[Math.round(sMid / STEP)];
    return a.y + (b.y - a.y) * ((sMid - a.s) / (b.s - a.s)) - q.top;
  };
  (function fill(list) {                                             // break up spans longer than 450 m where a tower can reach
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i], b = list[i + 1];
      if (b.s - a.s <= 450) continue;
      let best = null;
      for (let sm = a.s + Math.max(150, (b.s - a.s) * 0.2); sm <= b.s - Math.max(150, (b.s - a.s) * 0.2); sm += STEP) {
        const gap = groundGap(a, b, sm);
        const off = Math.abs(sm - (a.s + b.s) / 2);
        if (gap < 75 && (!best || off < best.off)) best = { s: Math.round(sm / STEP) * STEP, off, y: a.y + (b.y - a.y) * ((sm - a.s) / (b.s - a.s)) };
      }
      if (best) { list.splice(i + 1, 0, { s: best.s, y: best.y }); marks.push(best.s); i--; }
    }
  })(hull);
  marks.sort((p, q) => p - q);
  const supports = [first];
  for (const s0 of marks) {
    if (s0 - supports[supports.length - 1].s < (supports.length === 1 ? 30 : 60)) continue;   // two towers side by side: keep one
    if (total - s0 < 30) continue;
    let placed = null;
    for (const off of [0, 20, -20, 40, -40, 60, -60]) {            // slide along the line until it stands clear of rails and walls
      const [x, z] = at(s0 + off);
      if (!railsNear(x, z, 14).length && !inBuilding(x, z, 6)) { placed = s0 + off; if (off) moved.push(Math.round(s0)); break; }
    }
    if (placed === null) continue;
    const [x, z] = at(placed), ground = meshHeightAt(x, z);
    supports.push({ s: placed, x, z, ground, y: Math.max(ground + 12, need(prof[Math.round(placed / STEP)])) });
  }
  supports.push(last);

  // ---- then raise towers until every span, with its sag, clears what is under it ------------------
  const sagOf = (len) => Math.min(14, len * 0.02);
  const spanY = (a, b, t) => a.y + (b.y - a.y) * t - 4 * sagOf(b.s - a.s) * t * (1 - t);
  for (let pass = 0; pass < 30; pass++) {
    let changed = false;
    for (let i = 0; i < supports.length - 1; i++) {
      const a = supports[i], b = supports[i + 1];
      let lift = 0;
      for (let k = 1; k < 40; k++) {
        const t = k / 40, q = prof[Math.round((a.s + (b.s - a.s) * t) / STEP)];
        // a point a fraction t along the span rises by (1 - t) of what a's end is raised, and t of b's
        if (a.station || b.station) continue;                      // between a station and its portal tower the cabins come down to the platform
        lift = Math.max(lift, q.top + CLEAR + HANG - spanY(a, b, t));
      }
      if (lift > 0.05) { if (!a.station) a.y += lift; if (!b.station) b.y += lift; changed = true; }
    }
    if (!changed) break;
  }
  let lowest = Infinity;
  for (let i = 0; i < supports.length - 1; i++) for (let k = 2; k < 39; k++) {
    const a = supports[i], b = supports[i + 1], t = k / 40;
    if (a.station || b.station) continue;
    lowest = Math.min(lowest, spanY(a, b, t) - HANG - prof[Math.round((a.s + (b.s - a.s) * t) / STEP)].top);
  }

  // the cable's height at any distance along the line
  function cableY(s) {
    s = Math.min(total, Math.max(0, s));
    let i = 0;
    while (i < supports.length - 2 && supports[i + 1].s < s) i++;
    const a = supports[i], b = supports[i + 1];
    return spanY(a, b, (s - a.s) / (b.s - a.s || 1));
  }

  // ---- towers, cables and stations: three merged meshes ------------------------------------------
  const parts = [];
  const local = (lx, ly, lz, p) => [p.x + nx * lx + ux * lz, ly, p.z + nz * lx + uz * lz];   // lx to the right, lz along
  for (const p of supports) {
    if (p.station) continue;
    const h = p.y - p.ground;
    parts.push({ geo: B(3.2, 1.2, 3.2), color: CONCRETE, x: p.x, y: p.ground + 0.1, z: p.z, ry: yaw });               // footing
    parts.push({ geo: C(0.36 + h * 0.004, 0.5 + h * 0.02, h - 0.6, 18), color: STEEL, x: p.x, y: p.ground + 0.6 + (h - 0.6) / 2, z: p.z });  // tapered tube mast
    parts.push({ geo: B(GAUGE * 2 + 1.6, 0.5, 0.6), color: STEEL, x: p.x, y: p.y + 0.55, z: p.z, ry: yaw });           // crossarm
    for (const side of [-1, 1]) {
      const [ax, , az] = local(side * GAUGE, 0, 0, p);
      parts.push({ geo: B(0.34, 0.5, 5.2), color: DARK, x: ax, y: p.y + 0.16, z: az, ry: yaw });                       // sheave train (the row of wheels the cable runs over)
      for (let k = -2; k <= 2; k++) {
        const [wx, , wz] = local(side * GAUGE, 0, k * 1.05, p);
        parts.push({ geo: C(0.24, 0.24, 0.1, 14), color: STEEL, x: wx, y: p.y + 0.02 - Math.abs(k) * 0.03, z: wz, rz: Math.PI / 2, ry: yaw });
      }
      const [bx, , bz] = local(side * 0.3, 0, 0, p), [cx, , cz] = local(side * (GAUGE - 0.3), 0, 0, p);
      beam(parts, bx, p.y - 2.2, bz, cx, p.y + 0.4, cz, 0.16, STEEL);                                                   // brace under the arm
    }
    for (let y = p.ground + 1.4; y < p.y - 0.8; y += 0.42) {                                                           // ladder
      const [lx2, , lz2] = local(0, 0, -0.62 - (p.y - y) / h * -0.3, p);
      parts.push({ geo: B(0.42, 0.035, 0.035), color: DARK, x: lx2, y, z: lz2, ry: yaw });
    }
    addBlocker(p.x, p.z, yaw, 1.6, 1.6, p.ground + 3);
  }
  // the two cables, in 26 m pieces that follow the sag
  for (let i = 0; i < supports.length - 1; i++) {
    const a = supports[i], b = supports[i + 1], steps = Math.max(2, Math.round((b.s - a.s) / 26));
    for (const side of [-1, 1]) for (let k = 0; k < steps; k++) {
      const s0 = a.s + (b.s - a.s) * (k / steps), s1 = a.s + (b.s - a.s) * ((k + 1) / steps);
      const [x0, z0] = at(s0, side * GAUGE), [x1, z1] = at(s1, side * GAUGE);
      beam(parts, x0, spanY(a, b, k / steps), z0, x1, spanY(a, b, (k + 1) / steps), z1, 0.06, DARK);
    }
  }
  // stations: a platform, four posts, a curved roof over the turn-round wheel, a back wall with the name band
  const stations = [];
  for (const p of [supports[0], supports[supports.length - 1]]) {
    const out = p.s === 0 ? 1 : -1;                                // which way the line leaves this station
    const g = p.ground;
    const P = (lx, ly, lz, geo, color, extra) => { const [x, , z] = local(lx, 0, lz * out, p); parts.push({ geo, color, x, y: g + ly, z, ry: yaw, ...extra }); };
    P(0, -1.3, -3, B(13, 3.4, 16), CONCRETE);                                                // platform, on a plinth that goes down into sloping ground
    P(0, 0.44, 4.6, B(13, 0.08, 0.5), 0xe2c21c);                                             // yellow edge where the cabins leave
    for (const sx of [-1, 1]) for (const lz of [-9.5, 3.5]) P(sx * 5.8, 3.3, lz, C(0.16, 0.16, 5.8, 14), STEEL);
    for (let k = 0; k <= 6; k++) {                                                           // barrel roof, in seven flat strips
      const a0 = -0.9 + (k / 7) * 1.8, a1 = -0.9 + ((k + 1) / 7) * 1.8, R = 8.2;
      const xm = Math.sin((a0 + a1) / 2) * R, ym = Math.cos((a0 + a1) / 2) * R - R * Math.cos(0.9);
      P(xm, 6.25 + ym, -3, B(R * (a1 - a0) + 0.06, 0.12, 14.4), 0x39424d, { rz: -(a0 + a1) / 2 });
    }
    P(0, 3.3, -10.4, B(12.4, 5.6, 0.25), 0xd8dbd6);                                          // back wall
    P(0, 5.3, -10.25, B(12.4, 0.9, 0.06), BAND);                                             // the line's red band
    P(0, STATION_Y + 0.25, -4.5, C(GAUGE, GAUGE, 0.3, 36), STEEL);                           // the bullwheel the cable turns round
    P(0, STATION_Y + 1.1, -4.5, C(0.3, 0.3, 1.6, 14), DARK);
    P(-5.2, 0.95, 1.5, B(0.08, 1.0, 6), DARK); P(5.2, 0.95, 1.5, B(0.08, 1.0, 6), DARK);     // side railings
    const [bx, , bz] = local(0, 0, -10.4 * out, p);
    addBlocker(bx, bz, yaw, 6.2, 0.3, g + 6);
    const [px, , pz] = local(0, 0, -3 * out, p);
    addWalkable(px, pz, yaw, 6.5, 8, g + 0.4);
    const [ex, , ez] = local(0, 0, 1.5 * out, p);
    stations.push({ x: ex, z: ez, y: g + 0.4, name: p.s === 0 ? A.name : Z.name });
  }
  const fixed = new THREE.Mesh(mergeParts(parts), PART_MAT);
  fixed.castShadow = true; fixed.receiveShadow = true;
  fixed.userData.noCull = true;
  scene.add(fixed);

  // ---- cabins: one shared shape, a rounded eight-seat gondola on a hanger arm ---------------------
  function cabinGeo() {
    const p = [];
    const prof = [[0.55, 0.0], [0.98, 0.1], [1.12, 0.45], [1.14, 1.0], [1.14, 1.95], [1.02, 2.3], [0.6, 2.45]];   // half-width at each height
    for (let i = 0; i < prof.length - 1; i++) {
      const [w0, y0] = prof[i], [w1, y1] = prof[i + 1];
      const glass = y0 >= 0.95 && y1 <= 2.0;
      const g = C(w1 * 1.18, w0 * 1.18, y1 - y0, 20);              // a rounded-square ring: a cylinder squashed along the cable
      g.scale(1, 1, 1.18);
      p.push({ geo: g, color: glass ? GLASS : i === 2 ? BAND : CABIN, y: (y0 + y1) / 2 });
    }
    p.push({ geo: C(0.66, 0.66, 0.06, 20), color: DARK, y: 0.0, sz: 1.18 });
    p.push({ geo: C(0.7, 0.7, 0.06, 20), color: 0x39424d, y: 2.46, sz: 1.18 });
    for (const a of [0.55, 2.59, 3.69, 5.73]) p.push({ geo: B(0.07, 1.05, 0.07), color: CABIN, x: Math.cos(a) * 1.31, y: 1.47, z: Math.sin(a) * 1.5 });   // window posts
    p.push({ geo: B(0.12, HANG - 2.5, 0.2), color: DARK, y: 2.46 + (HANG - 2.5) / 2 });                // hanger
    p.push({ geo: B(0.3, 0.26, 0.7), color: DARK, y: HANG - 0.02 });                                   // grip on the cable
    p.push({ geo: B(1.5, 0.05, 0.4), color: DARK, y: 0.42, z: 1.2 }); p.push({ geo: B(1.5, 0.05, 0.4), color: DARK, y: 0.42, z: -1.2 });   // ski racks / bumpers
    return mergeParts(p);
  }
  const geo = cabinGeo();
  const loop = 2 * total;                                           // out on one cable, home on the other
  const cabins = [];
  for (let i = 0; i < CABINS; i++) {
    const m = new THREE.Mesh(geo, PART_MAT);
    m.castShadow = true; m.userData.noCull = true;
    scene.add(m);
    cabins.push({ mesh: m, d: (i / CABINS) * loop });
  }
  function place(c) {
    const outbound = c.d < total, s = outbound ? c.d : loop - c.d;
    const [x, z] = at(s, outbound ? GAUGE : -GAUGE);
    c.mesh.position.set(x, cableY(s) - HANG, z);
    c.mesh.rotation.y = outbound ? yaw : yaw + Math.PI;
  }
  cabins.forEach(place);

  function update(dt, viewer) {
    // far from the line nothing can be seen moving: keep time, skip the placing
    const far = viewer && distToLine(viewer.x, viewer.z) > 3500;
    for (const c of cabins) {
      c.d = (c.d + SPEED * dt) % loop;
      if (!far) place(c);
    }
  }
  function distToLine(x, z) {
    const t = Math.min(total, Math.max(0, (x - A.x) * ux + (z - A.z) * uz));
    return Math.hypot(x - (A.x + ux * t), z - (A.z + uz * t));
  }

  function getSpots() {
    return stations.map((st, i) => ({
      x: st.x, z: st.z, r: 7, kind: 'tram', to: stations[1 - i],
      label: `🚡 Press E — ride the Blue Pink Racing Tram to ${stations[1 - i].name}`,
    }));
  }

  const report = {
    length: Math.round(total), towers: supports.length - 2, moved, lowestClearance: +lowest.toFixed(1),
    tallest: +Math.max(...supports.filter(p => !p.station).map(p => p.y - p.ground)).toFixed(1),
    heights: supports.filter(p => !p.station).map(p => Math.round(p.y - p.ground)), longestSpan: Math.round(Math.max(...supports.slice(1).map((p, i) => p.s - supports[i].s))),
  };
  return { update, cabins, stations, towers: supports, getSpots, report, cableY };
}
