// alaska-works.js — the Frontier Railroad's track gangs, and the power plant its coal trains feed.
//
//   TRACK GANGS   Half a dozen maintenance sites beside the main line, between the towns. At each one an
//                 excavator (the game's own, construction.js) digs out the lineside ditch and loads a tipper
//                 truck (gfx/roadcar.js, box: 'tipper'), which backs away down the line to tip on the spoil
//                 heap and comes back for more. A railroad-blue pickup, a stack of new ties, a few lengths of
//                 rail, cones and two of the gang in orange stand by.
//   POWER PLANT   Inside the Nenana turning loop: the boiler house with its stack, the coal shed the loop
//                 runs past, the stockpile and the conveyor up from it. The Healy Coal train's "plant" stop.
//
// WHERE: nothing is placed by hand. A site is looked for along the main line from a few set distances: the
// first spot that is far from every station, loop, siding and branch, and where the land beside the rails is
// level (so it is not on a bridge, in a cutting or over water), is taken. Everything stands on the ground it
// finds there (the lowest of its footprint, so a wheel may sit a finger deep but nothing floats), `out`
// metres from the track centre: nearer than 6 m is the train's.
//
// LAZY AND CULLED like the towns: a site is built when the camera comes within BUILD_R and hidden beyond
// HIDE_R; only shown sites are animated. Seeded: mulberry32, never Math.random.

import * as THREE from 'three';
import { buildExcavator } from './construction.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { buildShed } from './gfx/shed.js';
import { npcBodyGeo, npcArmGeo, CHAR_MAT } from './gfx/human.js';
import { mulberry32 } from './util.js';

const BUILD_R = 700, HIDE_R = 850, ANIM_R = 420;
const AT = [0.08, 0.17, 0.3, 0.41, 0.52, 0.63, 0.74, 0.86];       // where along the main line to look for a site
const BED_DROP = 0.7;                                             // the land beside the line lies this far under the rails
const EARTH = 0x4a3c2a, TIE = 0x2c2118, RAIL = 0x5a4a40, CONE = 0xe8541c, YELLOW = 0xe0a312, BLUE = 0x12305f;
const GANG = [
  { shirt: 0xe8731c, pants: 0x2b3442, skin: 0xe0b184, cap: 0xf2c21a },
  { shirt: 0xe8731c, pants: 0x3b3a3a, skin: 0xa9744f, cap: 0xf5f5f0 },
];
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 });
const _p = new THREE.Vector3(), _t = new THREE.Vector3();
const lerp = (a, b, k) => a + (b - a) * k, sstep = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

// a point `al` metres along `table` from s and `out` metres to `side` of it (as alaska-towns.js measures)
function trackPoint(table, s0, side, al, out = 0) {
  const s = Math.max(0.5, Math.min(table.L - 0.5, s0 + al));
  table.posAt(s, _p); table.tanAt(s, _t);
  const l = Math.hypot(_t.x, _t.z) || 1, tx = _t.x / l, tz = _t.z / l, nx = tz * side, nz = -tx * side;
  return { x: _p.x + nx * out, z: _p.z + nz * out, y: _p.y, tx, tz, nx, nz };
}

// ---- small merged pieces -------------------------------------------------------------------------------
function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new Float32Array(n * 3), col = new THREE.Color(color);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}
function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); C.set(g.attributes.color.array, o); o += g.attributes.position.count * 3; g.dispose(); }
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.computeBoundingSphere();
  return out;
}
const box = (w, h, d, color, x, y, z, ry = 0) => { const g = paint(new THREE.BoxGeometry(w, h, d), color); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
// a heap of earth or coal: a low rounded mound with a lumpy outline, its skirt pushed `sink` into the ground
function heap(rx, h, rz, color, rng, sink = 0.5) {
  const g = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
  const lump = []; for (let i = 0; i < 19; i++) lump.push(0.82 + rng() * 0.3); lump[18] = lump[0];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = (Math.atan2(z, x) / (Math.PI * 2) + 1) % 1 * 18, k = lerp(lump[Math.floor(a)], lump[Math.ceil(a)], a % 1);
    p.setXYZ(i, x * rx * k, Math.pow(y, 0.8) * (h + sink) - sink, z * rz * k);
  }
  g.computeVertexNormals();
  return paint(g, color);
}
function person(look) {
  const body = npcBodyGeo(look), arm = npcArmGeo(look);
  arm.translate(0.245, 1.04, 0);
  const g = new THREE.Group(), a = new THREE.Mesh(body, CHAR_MAT), b = new THREE.Mesh(arm, CHAR_MAT);
  a.castShadow = b.castShadow = true; g.add(a, b); g.scale.setScalar(1.14);
  return g;
}

// ---- finding the sites ---------------------------------------------------------------------------------
function findSites(env) {
  const { tracks } = env, main = tracks.lay.main, keep = [];
  for (const a of Object.values(tracks.at || {})) keep.push([a.x, a.z, 300]);
  for (const [k, t] of Object.entries(tracks.lay)) {
    if (t === main) continue;
    for (let s = 0; s <= t.L; s += 20) { t.posAt(s, _p); keep.push([_p.x, _p.z, k === 'whittier' ? 120 : 90]); }
  }
  const level = (s, side) => {
    for (const al of [-44, -30, -15, 0, 15]) for (const out of [6.5, 9.5, 12.5, 15.5]) {
      const q = trackPoint(main, s, side, al, out);
      if (Math.abs(env.groundAt(q.x, q.z) - (q.y - BED_DROP)) > 0.3) return false;
    }
    return true;
  };
  const sites = [];
  AT.forEach((f, i) => {
    const rng = mulberry32(4317 + i * 97), first = rng() < 0.5 ? 1 : -1;
    for (let d = 0; d <= 700; d += 25) {
      const s = main.L * f + d;
      if (s > main.L - 80) break;
      main.posAt(s, _p);
      const x = _p.x, z = _p.z;
      if (keep.some(([kx, kz, r]) => (kx - x) * (kx - x) + (kz - z) * (kz - z) < r * r)) continue;
      const side = level(s, first) ? first : level(s, -first) ? -first : 0;
      if (!side) continue;
      sites.push({ id: 'gang-' + (sites.length + 1), s, side, x, z, rng, built: null });
      break;
    }
  });
  return sites;
}

// ---- one track gang ------------------------------------------------------------------------------------
function buildGang(site, env) {
  const main = env.tracks.lay.main, g = new THREE.Group(), rng = site.rng;
  g.name = 'alaska-' + site.id;
  const at = (al, out) => trackPoint(main, site.s, site.side, al, out);
  // the ground under a footprint (the lowest corner, so nothing floats)
  const foot = (q, hw, hl) => {
    let y = env.groundAt(q.x, q.z);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) y = Math.min(y, env.groundAt(q.x + q.tx * hl * a + q.nx * hw * b, q.z + q.tz * hl * a + q.nz * hw * b));
    return y;
  };
  const along = (q) => Math.atan2(q.tx, q.tz), outward = (q) => Math.atan2(q.nx, q.nz);

  // the excavator: 12.6 m out, its arm reaching away from the rails to the ditch
  const E = at(0, 12.6), exc = buildExcavator();
  exc.position.set(E.x, foot(E, 1.8, 2.2), E.z); exc.rotation.y = outward(E);
  exc.userData.operated = true;                       // (construction.js's own demo and operator leave it alone)
  g.add(exc);
  env.addBlocker(E.x, E.z, 0, 2.6, 2.6, exc.position.y + 3.2);

  // the tipper: loads beside the excavator, backs 34 m down the line to the heap, tips, comes back
  const truck = buildRoadCar({ type: 'truck', color: YELLOW, box: 'tipper', lod: true, cabin: false });
  const load = new THREE.Mesh(heap(0.95, 0.55, 1.7, EARTH, rng, 0.1), MAT); load.position.set(0, 1.5, -1.55); load.castShadow = true;
  truck.add(load); g.add(truck);
  const T0 = -3.6, T1 = -38, TOUT = 7.6;
  const setTruck = (al) => { const q = at(al, TOUT); truck.position.set(q.x, foot(q, 1.2, 3.4), q.z); truck.rotation.y = along(q); };
  setTruck(T0);

  // the spoil heap the truck tips on, and the fresh earth beside the ditch
  const parts = [];
  const local = (q, y) => new THREE.Matrix4().makeTranslation(q.x, y, q.z);
  const put = (geo, q, y, yaw = 0) => { if (yaw) geo.rotateY(yaw); geo.applyMatrix4(local(q, y)); parts.push(geo); };
  const H = at(T1 - 8.5, TOUT + 1.2); put(heap(4.2, 2.0, 3.4, EARTH, rng), H, env.groundAt(H.x, H.z));
  const D = at(4.6, 17.2); put(heap(2.4, 1.0, 1.9, EARTH, rng), D, env.groundAt(D.x, D.z));
  // new ties, stacked five wide and four high on bearers, and three lengths of rail on the ground
  const S = at(13, 9.4), sy = foot(S, 1.4, 1.4), syaw = along(S);
  for (const bx of [-0.9, 0.9]) put(box(0.2, 0.12, 2.5, TIE, 0, 0.06, bx), S, sy, syaw);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) if (r < 3 || c < 3) put(box(0.23, 0.17, 2.6, TIE, (c - 2) * 0.27, 0.12 + 0.09 + r * 0.18, 0, r % 2 ? 0.02 : -0.015), S, sy, syaw + Math.PI / 2);
  const R = at(27, 8.2), ry = foot(R, 0.5, 6);
  for (let i = 0; i < 3; i++) put(box(0.14, 0.16, 11.9, RAIL, (i - 1) * 0.3, 0.08, 0), R, ry, along(R));
  // cones along the edge of the train's ground
  for (const al of [-44, -30, -16, -2, 12, 26]) { const q = at(al, 6.1), y = env.groundAt(q.x, q.z); const c = paint(new THREE.CylinderGeometry(0.035, 0.15, 0.62, 10), CONE); c.translate(0, 0.33, 0); put(c, q, y); put(box(0.36, 0.035, 0.36, 0x1c1c1e, 0, 0.018, 0), q, y); const w = paint(new THREE.CylinderGeometry(0.075, 0.105, 0.14, 10), 0xf2f2ee); w.translate(0, 0.4, 0); put(w, q, y); }
  const still = new THREE.Mesh(merge(parts), MAT); still.castShadow = still.receiveShadow = true; g.add(still);
  env.addBlocker(S.x, S.z, 0, 1.5, 1.5, sy + 0.95);
  env.addBlocker(H.x, H.z, 0, 3.2, 3.2, env.groundAt(H.x, H.z) + 1.6);

  // the gang's pickup, in the railroad's blue, and two of the gang
  const P = at(21.5, 12.4), pick = buildRoadCar({ type: 'pickup', color: BLUE, static: true, lod: true, cabin: false });
  pick.position.set(P.x, foot(P, 1.0, 2.9), P.z); pick.rotation.y = along(P) + Math.PI; g.add(pick);
  env.addBlocker(P.x, P.z, 0, 1.6, 1.6, pick.position.y + 1.9);
  const folk = [[7.5, 8.6, 0.4], [16.8, 12.2, -1.9]].map(([al, out, turn], i) => { const q = at(al, out), m = person(GANG[i]); m.position.set(q.x, env.groundAt(q.x, q.z), q.z); m.rotation.y = outward(q) + turn; g.add(m); return m; });

  // ---- the work: one cycle is 52 s -------------------------------------------------------------------
  //   0-22  the excavator digs three bucketfuls and swings each across into the truck
  //   22-31 the truck backs down the line     31-37 it tips     37-46 it drives back     46-52 the excavator waits, arm tucked
  const eu = exc.userData, toTruck = (() => { const q = at(T0 - 1.5, TOUT); return Math.atan2(q.x - E.x, q.z - E.z) - exc.rotation.y; })();
  const swing = ((toTruck + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  let clock = rng() * 52, wheelTurn = 0, lastAl = T0;
  function update(dt) {
    clock = (clock + dt) % 52;
    const c = clock;
    let slew = 0, dig = 0, full = false, al = T0, loaded = 0;
    if (c < 21) {
      const k = (c % 7) / 7;                           // one bucketful: dig 0-.4, swing .4-.6, dump .6-.75, swing back .75-1
      dig = k < 0.4 ? Math.sin(k / 0.4 * Math.PI) : 0;
      slew = k < 0.4 ? 0 : k < 0.6 ? sstep((k - 0.4) / 0.2) : k < 0.75 ? 1 : 1 - sstep((k - 0.75) / 0.25);
      full = k > 0.3 && k < 0.68;
      loaded = Math.min(1, (Math.floor(c / 7) + (k > 0.68 ? 1 : 0)) / 3);
    } else if (c < 22) loaded = 1;
    else if (c < 31) { al = lerp(T0, T1, sstep((c - 22) / 9)); loaded = 1; }
    else if (c < 37) { al = T1; loaded = 1 - sstep((c - 32) / 3.5); }
    else if (c < 46) al = lerp(T1, T0, sstep((c - 37) / 9));
    eu.house.rotation.y = slew * swing;
    eu.boom.rotation.x = lerp(-0.6, -0.22, dig);
    eu.stick.rotation.x = lerp(0.85, 1.45, dig);
    eu.bucket.rotation.x = slew > 0.9 ? 0.1 : lerp(0.55, 1.1, dig);
    eu.load.visible = full;
    load.visible = loaded > 0.02; load.scale.set(1, Math.max(0.05, loaded), 1);
    load.rotation.x = c >= 31 && c < 37 ? -0.5 * Math.sin(Math.min(1, (c - 31) / 6) * Math.PI) : 0;
    if (al !== lastAl) {
      setTruck(al);
      wheelTurn += (al - lastAl) / 0.45; lastAl = al;
      for (const w of truck.userData.wheels) w.rotation.x = wheelTurn;
    }
    folk[0].rotation.y += Math.sin(c * 0.6) * 0.002;   // (the look-out shifts his weight)
  }
  update(0);
  return { g, update };
}

// the middle of a balloon loop's round part (the circle through three points of it), and the point of it farthest from the neck
function loopCentre(t) {
  const P = [0.4, 0.5, 0.6].map((f) => { t.posAt(t.L * f, _p); return [_p.x, _p.z, _p.y]; });
  const [[ax, az], [bx, bz, by], [cx, cz]] = P, d = 2 * (ax * (bz - cz) + bx * (cz - az) + cx * (az - bz));
  if (Math.abs(d) < 1e-6) return null;
  const a2 = ax * ax + az * az, b2 = bx * bx + bz * bz, c2 = cx * cx + cz * cz;
  const x = (a2 * (bz - cz) + b2 * (cz - az) + c2 * (az - bz)) / d, z = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  return { x, z, r: Math.hypot(bx - x, bz - z), fx: bx, fz: bz, railY: by };
}

// ---- the power plant inside the Nenana loop ---------------------------------------------------------------
function buildPlant(env) {
  const L = env.tracks.loops && env.tracks.loops.nenana;
  if (!L) return null;
  const t = L.track;
  const C = loopCentre(t);
  if (!C) return null;
  const cx = C.x, cz = C.z, railY = C.railY, far = C.r, ux = (C.fx - cx) / far, uz = (C.fz - cz) / far;      // u: from the middle to the far side of the loop
  if (far < 55) return null;
  const g = new THREE.Group(); g.name = 'alaska-power-plant';
  const gy = (x, z) => env.groundAt(x, z), rng = mulberry32(1967);
  const yaw = Math.atan2(ux, uz);
  // the boiler house in the middle, its long side across the loop
  const hall = buildShed({ w: 46, d: 26, eave: 17, roof: 'flat', wall: 0xb9c0c6, trim: BLUE, roofColor: 0x70777e, seed: 67, windows: { sill: 11, h: 2.2 }, doors: [{ side: 'front', at: -12, w: 5, h: 5.2, kind: 'roller' }, { side: 'front', at: 9, w: 2.4, h: 2.6, kind: 'glass' }] });
  let base = 1e9; for (const [a, b] of [[23, 13], [23, -13], [-23, 13], [-23, -13], [0, 0]]) base = Math.min(base, gy(cx + uz * a + ux * b, cz - ux * a + uz * b));
  hall.group.position.set(cx, base - 0.05, cz); hall.group.rotation.y = yaw; g.add(hall.group);
  env.addBlocker(cx, cz, yaw, 23.4, 13.4, base + 20);
  const parts = [];
  // the stack: a tapered concrete chimney with a dark cap and two red bands, behind the hall
  const SX = cx - ux * 21, SZ = cz - uz * 21, sy = gy(SX, SZ) - 0.4;
  const stack = paint(new THREE.CylinderGeometry(1.5, 2.5, 52, 24, 1, true), 0xb4b2ab); stack.translate(SX, sy + 26, SZ); parts.push(stack);
  for (const [y, c, h] of [[51.2, 0x2a2a2c, 1.8], [44, 0xa52a22, 2.2], [36, 0xa52a22, 2.2]]) { const r = 1.5 + (52 - y) / 52 + 0.06; const b = paint(new THREE.CylinderGeometry(r - 0.03, r + 0.02, h, 24, 1, true), c); b.translate(SX, sy + y, SZ); parts.push(b); }
  const foot = paint(new THREE.CylinderGeometry(3.1, 3.3, 1.6, 24), 0x8f8d86); foot.translate(SX, sy + 0.6, SZ); parts.push(foot);
  env.addBlocker(SX, SZ, 0, 3.2, 3.2, sy + 52);
  // the stockpile between the hall and the far side of the loop, and the covered conveyor up from it to the hall
  const PX = cx + ux * 36, PZ = cz + uz * 36, py = gy(PX, PZ);
  const pile = heap(13, 5.2, 9, 0x121214, rng, 0.8); pile.rotateY(yaw + Math.PI / 2); pile.translate(PX, py, PZ); parts.push(pile);
  env.addBlocker(PX, PZ, 0, 9, 9, py + 4);
  const c0 = new THREE.Vector3(cx + ux * 30, py + 3.2, cz + uz * 30), c1 = new THREE.Vector3(cx + ux * 13.2, base + 15, cz + uz * 13.2), len = c0.distanceTo(c1);
  const conv = paint(new THREE.BoxGeometry(2.2, 1.9, len), 0x8b939a); conv.lookAt(c1.clone().sub(c0)); conv.translate((c0.x + c1.x) / 2, (c0.y + c1.y) / 2, (c0.z + c1.z) / 2); parts.push(conv);
  for (const k of [0.3, 0.68]) { const x = lerp(c0.x, c1.x, k), z = lerp(c0.z, c1.z, k), top = lerp(c0.y, c1.y, k) - 0.9, y0 = gy(x, z) - 0.3; for (const s of [-0.8, 0.8]) parts.push(box(0.28, top - y0, 0.28, 0x596168, x + uz * s, (top + y0) / 2, z - ux * s, yaw)); }
  // the coal shed beside the loop's far side, where the hoppers are emptied: open-sided, 9 m from the rails
  const UX = cx + ux * (far - 10.5), UZ = cz + uz * (far - 10.5), uy = Math.min(gy(UX, UZ), railY - BED_DROP);
  const shed = buildShed({ w: 30, d: 8, eave: 7.5, roof: 'gable', rise: 1.6, wall: 0x9aa2a8, trim: BLUE, roofColor: 0x6d747b, seed: 68, doors: [{ side: 'front', at: 0, w: 6, h: 5, kind: 'roller' }] });
  shed.group.position.set(UX, uy - 0.05, UZ); shed.group.rotation.y = yaw; g.add(shed.group);
  env.addBlocker(UX, UZ, yaw, 15.3, 4.3, uy + 9);
  const m = new THREE.Mesh(merge(parts), MAT); m.castShadow = m.receiveShadow = true; g.add(m);
  // a slow light on top of the stack
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); lamp.position.set(SX, sy + 52.6, SZ); g.add(lamp);
  return { g, x: cx, z: cz, r: far + 20, update(dt, clock) { lamp.visible = clock % 2.4 < 1.5; } };
}

export function buildAlaskaWorks(env) {
  const group = new THREE.Group();
  group.name = 'alaska-works';
  env.parent.add(group);
  const sites = findSites(env), clear = sites.map((s) => { const q = trackPoint(env.tracks.lay.main, s.s, s.side, -14, 11); return { x: q.x, z: q.z, r: 46 }; });
  let plant = null, plantTried = false, plantAt = null, clock = 0;
  const L = env.tracks.loops && env.tracks.loops.nenana;
  if (L) { const C = loopCentre(L.track); if (C) { plantAt = { x: C.x, z: C.z }; clear.push({ x: C.x, z: C.z, r: 68 }); } }
  const api = {
    group, sites: clear, gangs: sites, spots: {}, get plant() { return plant; },
    update(dt, viewer) {
      clock += dt;
      let todo = null, best = BUILD_R * BUILD_R;
      for (const s of sites) {
        const d2 = (s.x - viewer.x) * (s.x - viewer.x) + (s.z - viewer.z) * (s.z - viewer.z);
        if (!s.built) { if (d2 < best) { best = d2; todo = s; } continue; }
        const show = d2 < HIDE_R * HIDE_R;
        if (s.built.g.visible !== show) s.built.g.visible = show;
        if (show && d2 < ANIM_R * ANIM_R) s.built.update(Math.min(dt, 0.1));
      }
      if (todo) { todo.built = buildGang(todo, env); group.add(todo.built.g); }
      if (plantAt) {
        const d2 = (plantAt.x - viewer.x) * (plantAt.x - viewer.x) + (plantAt.z - viewer.z) * (plantAt.z - viewer.z);
        if (!plant && !plantTried && d2 < 1300 * 1300 && !todo) { plantTried = true; plant = buildPlant(env); if (plant) group.add(plant.g); }
        if (plant) { const show = d2 < 1500 * 1500; if (plant.g.visible !== show) plant.g.visible = show; if (show) plant.update(dt, clock); }
      }
    },
  };
  return api;
}
