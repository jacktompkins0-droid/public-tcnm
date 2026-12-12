// paddockbus.js — the PADDOCK SHUTTLE: a bus from the main paddock at TX Speedway to the Turn 15 Paddock (cota-paddock3.js).
//
// The owner asked for it on 9 Dec 2026 ("You are able to take a bus from the main paddock to here ... The bus runs in the
// Marshall's area to get across TX Speedway"). The main paddock is in the infield and the Turn 15 Paddock is outside the lap, so
// the bus goes under the track through the drivers' tunnel (driverrides.js) and then round the outside of the lap on the
// marshals' walkway (cotasafety.js): in through its own gate by the Turn 1 braking zone, back along the main straight and
// on round Turns 20 to 16, out through its own gate just past the Turn 15 hairpin, and across to the building.
//
//   main paddock stop: just outside the paddock's north-east corner (a 104..130, n 116, westbound), a shelter and a board
//   the route out:     west round a little loop, east along n 132, down into the drivers' tunnel (its middle line), out on
//                      the fan zone side, round a turning loop past the tunnel's guard hut, north between the Turn 1
//                      grandstand and the monorail station, through the gate at lap s 470, then the walkway (lat 0.5 m in
//                      from its middle, clear of the marshals' posts) all the way back round to s 7176, out through the gate
//                      at s 7160, and across the grass on its own road to the Turn 15 Paddock's back door
//   Turn 15 stop:      behind the building (TURN15 j -210, k 60..100, heading out from the track), a loop round an island
// Two buses run the route on one timetable, half a cycle apart, stopping 40 s at each end. They pass each other once each
// way on the walkway; the one going out to Turn 15 pulls over into a passing bay there (worked out from the timetable).
// You ride in a seat by the right-hand windows (a paddock pass or BONO / the All-Lounge Pass to get on), the live race
// on the screen at the front (racefeed.js), and get off at the other end.
//
//   buildPaddockBus(scene, o) -> { buses, stops, update(dt, cam), near(px, pz), takeArrived(ride), riding(ride), tv(texture),
//                                  check(), path: { out, back }, meet }
//   o: { cota (cotaFx: race, safety, extras), heightAt, addBlocker, access(owns) -> bool, refuse(owns) -> words }
import * as THREE from 'three';
import { buildRoadCar } from './gfx/roadcar.js';
import { makeRig, dressRig } from './gfx/human.js';
import { at as A, TURN15, lapNear } from './cotalayout.js';
import { makePath, pointAt, sAtTime, TUNNEL_TRAFFIC } from './driverrides.js';
import { BUS_GATES } from './cotasafety.js';
import { mergeParts, PART_MAT } from './util.js';
import { sign } from './terminal.js';

const DWELL = 40, WALK_V = 20, IN_LANE = 0.5;   // s at each end; m/s on the walkway; the bus runs this far in from the walkway's middle (to the track)
const BAY_SHIFT = 3.3, BAY_SIDE = -1;           // how far the bus going out pulls over at the passing bay, and to which side (-1: its left, toward the track)
const RED = 0xc8102e, WHT = 0xf4f4f2, BLK = 0x17181b;
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (r, h, n = 16) => new THREE.CylinderGeometry(r, r, h, n);

export function buildPaddockBus(scene, o) {
  const { cota, heightAt } = o, race = cota.race, safety = cota.safety, fences = cota.extras.fences, L = race.L;
  const group = new THREE.Group(); group.name = 'paddock-shuttle'; scene.add(group);
  const ground = (x, z) => fences.ground(x, z);
  // ---- the route: control points [x, z, v, flags]. flags: 1 dark (in the tunnel), 2 under the ground, 4 on the walkway
  const AN = (a, n, v = 8, f = 0) => { const [x, z] = A(a, n); return [x, z, v, f]; };
  const SL = (s, lat, v = 8, f = 0) => { const p = race.at(((s % L) + L) % L, lat); return [p.x, p.z, v, f]; };
  const F = TURN15;
  const KJ = (k, j, v = 8, f = 0) => [F.x + F.ox * k - F.oz * j, F.z + F.oz * k + F.ox * j, v, f];
  const laneLat = (s) => safety.walkLat(-1, s) + IN_LANE;            // (side -1: + is toward the track)
  const offAt = (s) => fences.offAt(-1, s);
  const G1 = BUS_GATES.find((g) => g.id === 'bx-fan'), G2 = BUS_GATES.find((g) => g.id === 'bx-t15');
  // where the catch fence's blockers cut the corner (they are straight lengths of up to 40 m), move the lane in until
  // the bus's outer side (1.6 m from its middle) is clear of them along its whole length, then smooth it over 2 samples
  const fBlk = fences.blk || [];
  const hitsFence = (x, z) => fBlk.some((k) => { const dx = x - k.cx, dz = z - k.cz; return Math.abs(dx * k.cos - dz * k.sin) < k.halfW + 0.25 && Math.abs(dx * k.sin + dz * k.cos) < k.halfL; });
  const fenceFree = (s, lat) => { for (let d = -6.5; d <= 6.5; d += 1.3) { const p = race.at(((s + d) % L + L) % L, lat - 1.6); if (hitsFence(p.x, p.z)) return false; } return true; };
  const clearLat = (s) => { let lat = laneLat(s); for (let k = 0; k < 24 && !fenceFree(s, lat); k++) lat += 0.25; return lat; };
  const walkS = [];                                                  // the walkway, from the Turn 1 gate back round to Turn 15
  for (let s = G1.s - 10; s > 0; s -= 6) walkS.push(s);
  for (let s = L; s > G2.s + 14; s -= 6) walkS.push(s);
  const lat0 = walkS.map(clearLat), lats = lat0.map((_, i) => Math.max(...lat0.slice(Math.max(0, i - 2), i + 3)));
  const walk = walkS.map((s, i) => SL(s, lats[i], WALK_V, 4));
  const laneShift = lats.reduce((m, l, i) => Math.max(m, l - laneLat(walkS[i])), 0);
  const paddockOut = [AN(117, 116, 5), AN(104, 116, 5), AN(97, 120, 5), AN(97, 128, 5), AN(104, 132, 6), AN(130, 132, 9), AN(380, 132, 12), AN(398, 128, 8), AN(410, 114, 7), AN(415, 101, 7)];
  const tunnelOut = [AN(417.5, 90, 7), AN(417.5, 82, 7), AN(417.5, 72, 8, 1), AN(417.5, 62, 12, 3), AN(547.5, -102, 12, 3), AN(547.5, -109, 8, 1), AN(547.5, -124, 7)];
  const fanSide = [AN(548, -132, 6), AN(552, -141, 6), AN(561, -145, 6), AN(569, -141, 6), AN(572, -132, 7), AN(572, -96, 9), AN(566, -80, 8), AN(554, -76, 9), AN(500, -76, 9), AN(486, -70, 7), AN(478, -56, 7),
    SL(G1.s + 4, -(offAt(G1.s) + 8), 6), SL(G1.s, -offAt(G1.s), 6), SL(G1.s - 5, laneLat(G1.s - 5) - 1.2, 7)];
  const t15In = [SL(G2.s + 7, laneLat(G2.s + 7) - 1.4, 8), SL(G2.s, -offAt(G2.s), 7), SL(G2.s - 7, -(offAt(G2.s) + 4), 7), SL(G2.s - 12, -(offAt(G2.s) + 12), 7), SL(G2.s - 20, -60, 8),
    KJ(0, -100, 9), KJ(12, -140, 9), KJ(28, -185, 9), KJ(42, -213, 7)];
  const t15Bay = [KJ(54, -210, 6), KJ(66, -210, 5), KJ(80, -210, 3)];
  const t15Loop = [KJ(80, -210, 5), KJ(92, -211, 5), KJ(99, -217, 4), KJ(96, -224, 4), KJ(86, -226, 5), KJ(70, -226, 6), KJ(58, -225, 7), KJ(46, -219, 7), KJ(40, -208, 8)];   // (round under the monorail's beam, clear of its piers)
  const rev = (a) => a.slice().reverse();
  const paddockIn = [AN(416.5, 97, 7), AN(413, 109, 7), AN(400, 116, 9), AN(140, 116, 10), AN(126, 116, 7), AN(117, 116, 4)];
  const OUT = makePath([...paddockOut, ...tunnelOut, ...fanSide, ...walk, ...t15In, ...t15Bay]);
  const BACK = makePath([...t15Loop, ...rev(t15In).slice(1), ...rev(walk), ...rev(fanSide), ...rev(tunnelOut), ...paddockIn]);
  const LEGS = [OUT, BACK], CYCLE = OUT.T + DWELL + BACK.T + DWELL;

  // ---- where a bus is at time t (s into its cycle): { leg, s, dwell: 0 at the paddock / 1 at Turn 15 / -1 moving, left }
  const phase = (t) => {
    t = ((t % CYCLE) + CYCLE) % CYCLE;
    if (t < OUT.T) return { leg: 0, s: sAtTime(OUT, t), dwell: -1, left: OUT.T - t };
    t -= OUT.T; if (t < DWELL) return { leg: 0, s: OUT.L, dwell: 1, left: DWELL - t };
    t -= DWELL; if (t < BACK.T) return { leg: 1, s: sAtTime(BACK, t), dwell: -1, left: BACK.T - t };
    t -= BACK.T; return { leg: 1, s: BACK.L, dwell: 0, left: DWELL - t };
  };
  const _a = { x: 0, z: 0, f: 0 }, _b = { x: 0, z: 0, f: 0 };
  // the passing bay: where the two buses meet on the walkway (the bus going out, leg 0, pulls over to its left, toward the track: the catch fence is on its right)
  let bayFrom = 0, bayTo = 0, bayOn = false;
  const shiftAt = (leg, s) => {
    if (leg !== 0 || !bayOn) return 0;
    const e = 30, k = Math.min(1, Math.max(0, (s - (bayFrom - e)) / e), Math.max(0, ((bayTo + e) - s) / e));
    return BAY_SHIFT * k * k * (3 - 2 * k);
  };
  const poseAt = (leg, s, out) => {
    const p = LEGS[leg];
    pointAt(p, s - 2.5, _a); pointAt(p, s + 2.5, _b); pointAt(p, s, out);
    let yaw = Math.atan2(_b.x - _a.x, _b.z - _a.z);
    if (!Number.isFinite(yaw) || (Math.abs(_b.x - _a.x) + Math.abs(_b.z - _a.z) < 1e-6)) yaw = out.yaw ?? 0;
    out.yaw = yaw;
    const sh = shiftAt(leg, s);
    if (sh) { out.x += Math.cos(yaw) * sh * BAY_SIDE; out.z -= Math.sin(yaw) * sh * BAY_SIDE; }   // (cos, -sin: the right-hand side of the way it is heading)
    return out;
  };
  const busPos = (t, out) => { const ph = phase(t); poseAt(ph.leg, ph.s, out); out.ph = ph; return out; };
  {
    // find the meeting places: step the two buses (half a cycle apart) through a whole cycle
    const pa = {}, pb = {}, meets = [];
    for (let t = 0; t < CYCLE; t += 0.25) {
      busPos(t, pa); busPos(t + CYCLE / 2, pb);
      if (Math.hypot(pa.x - pb.x, pa.z - pb.z) < 12 && pa.ph.dwell < 0 && pb.ph.dwell < 0) meets.push(pa.ph.leg === 0 ? pa.ph.s : pb.ph.s);
    }
    if (meets.length) { bayFrom = Math.min(...meets) - 60; bayTo = Math.max(...meets) + 60; bayOn = true; }
  }
  const meet = { from: bayFrom, to: bayTo };

  // ---- the road: concrete where the bus runs off the walkway (the fan zone side, the two gates, the Turn 15 road and
  // loop) and the passing bay, and the paved stops. A strip w wide along a list of world points.
  const roadParts = [];
  const strip = (pts, w, color, lift = 0.07) => {
    const pos = [], idx = [], c = new THREE.Color(color), cl = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      const nx = dz / l, nz = -dx / l, hw = (pts[i][2] ?? w) / 2;
      for (const sd of [-1, 1]) { const x = pts[i][0] + nx * hw * sd, z = pts[i][1] + nz * hw * sd; pos.push(x, (pts[i][3] ?? ground(x, z)) + lift, z); cl.push(c.r, c.g, c.b); }
      if (i) { const v = i * 2; idx.push(v - 2, v - 1, v, v - 1, v + 1, v); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    g.userData.color = color; roadParts.push(g);
  };
  const sample = (p, s0, s1, step = 3, fn = null) => { const out = [], q = { x: 0, z: 0, f: 0 }; for (let s = s0; s <= s1 + 1e-6; s += step) { poseAt(0, Math.min(s, s1), q); if (q.f & 3) continue; out.push(fn ? fn(q, s) : [q.x, q.z]); } return out; };
  {
    // the bus's own road (not on the walkway, not in the tunnel), out leg; then the Turn 15 loop on the way back
    const q = { x: 0, z: 0, f: 0 }; let run = [];
    for (let s = 0; s <= OUT.L; s += 3) {
      poseAt(0, s, q);
      const lp = lapNear(q.x, q.z), onTrackSide = lp && Math.abs(lp.lat) < offAt(lp.s) - 0.3;   // (inside the fence: the walkway is there already)
      if ((q.f & 7) || onTrackSide) { if (run.length > 1) strip(run, 6.2, 0x8e8d88); run = []; continue; }
      run.push([q.x, q.z]);
    }
    if (run.length > 1) strip(run, 6.2, 0x8e8d88);
    const loop = []; for (let s = 0; s <= 150; s += 3) { pointAt(BACK, s, q); loop.push([q.x, q.z]); } strip(loop, 6.2, 0x8e8d88);
    // the passing bay: concrete beside the walkway, and a white line along its edge
    if (bayOn) {
      const pts = [], line = [];
      for (let s = bayFrom - 30; s <= bayTo + 30; s += 4) {
        poseAt(0, s, q); const k = shiftAt(0, s) / BAY_SHIFT, yaw = q.yaw;
        if (k < 0.02) continue;
        pts.push([q.x, q.z, 3.0 * k + 0.4]); line.push([q.x + Math.cos(yaw) * (1.55 * k + 0.2) * BAY_SIDE, q.z - Math.sin(yaw) * (1.55 * k + 0.2) * BAY_SIDE, 0.14]);
      }
      // (lay it on the walkway's own level: the higher of the ground and the track, as the walkway is)
      const lev = (pts2) => pts2.map((p) => { const lp = lapNear(p[0], p[1]); return [p[0], p[1], p[2], Math.max(ground(p[0], p[1]), lp ? lp.y - 0.4 : -1e9) + 0.02]; });
      strip(lev(pts), 3, 0x9b9a94); strip(lev(line), 0.14, 0xf2f2ec, 0.09);
    }
  }
  // the stops: a glass shelter with a bench and the departures board, on the bus's right-hand side at each bay
  const stops = [];
  const parts = [], glass = [];
  const stopAt = (leg, name, dest, id) => {
    const p = poseAt(leg, LEGS[leg].L - 3.0, { x: 0, z: 0, f: 0 }), yaw = p.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
    const cx = p.x + rx * 3.3, cz = p.z + rz * 3.3, y = ground(cx, cz);
    const W = (along, side) => [cx + fx * along + rx * side, cz + fz * along + rz * side];
    const put = (geo, color, along, side, yy, list = parts) => { const [x, z] = W(along, side); list.push({ geo, color, x, y: y + yy, z, ry: yaw }); };
    put(B(3.6, 0.16, 12), 0xb9b6ae, 0, 0, 0.08);                                                    // the platform
    put(B(0.3, 0.17, 12), 0x8a8d92, 0, -1.65, 0.085);                                                // the kerb
    for (const a of [-3.8, 0, 3.8]) put(CY(0.06, 2.6), 0x3a3d42, a, 1.4, 1.46);                      // posts
    put(B(2.6, 0.12, 8.4), RED, 0, 0.6, 2.8);                                                        // the roof
    put(B(0.04, 1.9, 8), 0xffffff, 0, 1.45, 1.3, glass);                                             // the glass back
    put(B(0.45, 0.06, 5), 0x9a6a42, 0, 1.05, 0.62); for (const a of [-2.2, 2.2]) put(B(0.4, 0.44, 0.08), 0x3a3d42, a, 1.05, 0.37);   // the bench
    o.addBlocker(...W(0, 1.45), yaw, 0.15, 4, y + 2.8); o.addBlocker(...W(0, 1.05), yaw, 0.25, 2.5, y + 0.66);
    sign(group, 'PADDOCK SHUTTLE', '#c8102e', '#ffffff', 5.6, 0.62, ...((([x, z]) => [x, y + 3.2, z])(W(0, -0.68))), yaw - Math.PI / 2, { lit: true, sub: dest });
    // the departures board: a screen on a post at the front end
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    put(B(0.14, 2.2, 0.14), 0x3a3d42, 5.2, 0.6, 1.1); put(B(0.12, 0.8, 1.5), BLK, 5.2, 0.6, 2.4);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    { const [x, z] = W(5.2, 0.6 - 0.07); scr.position.set(x, y + 2.4, z); scr.rotation.y = yaw - Math.PI / 2; group.add(scr); }
    const scr2 = scr.clone(); { const [x, z] = W(5.2, 0.6 + 0.07); scr2.position.set(x, y + 2.4, z); scr2.rotation.y = yaw + Math.PI / 2; group.add(scr2); }
    const board = W(0, 0.2);
    const st = { id, name, dest, x: cx, z: cz, y, yaw, leg, end: leg === 0 ? 1 : 0, board: { x: board[0], z: board[1] }, canvas: c, tex, last: '' };
    stops.push(st); return st;
  };
  // (leg 1 ends at the main paddock, leg 0 at Turn 15; each stop is where a leg ends)
  const stopP = stopAt(1, 'Main Paddock', 'TO THE TURN 15 PADDOCK · VIA THE MARSHALS\' ROAD', 'paddock');
  const stopT = stopAt(0, 'Turn 15 Paddock', 'TO THE MAIN PADDOCK · VIA THE MARSHALS\' ROAD', 'turn15');
  { const m = new THREE.Mesh(mergeParts(roadParts.map((g) => ({ geo: g, color: g.userData.color }))), new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; group.add(m); }
  { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
    const gm = new THREE.Mesh(mergeParts(glass), new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false })); gm.renderOrder = 2; group.add(gm); }

  // ---- the buses: white with a red stripe, PADDOCK SHUTTLE on the sides, a driver and a few people on board
  const TV_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const sideTex = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 70px "Segoe UI", Verdana, sans-serif'; g.fillText('PADDOCK SHUTTLE', 470, 64);
    g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.fillText('TX Speedway · TURN 15', 880, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const SIDE_MAT = new THREE.MeshLambertMaterial({ map: sideTex, polygonOffset: true, polygonOffsetFactor: -2 });
  const person = (look, scale) => { const r = makeRig(); dressRig(r, look); r.root.scale.setScalar(scale); return r; };
  const sit = (rig, y, scale) => { for (const l of [rig.legL, rig.legR]) { l.rotation.x = -1.45; if (l.userData.knee) l.userData.knee.rotation.x = 1.45; } rig.armL.rotation.x = rig.armR.rotation.x = -0.35; rig.root.position.y = y - 1.385 * scale; };
  const buses = [0, 1].map((i) => {
    const g = buildRoadCar({ type: 'bus', color: WHT, stripe: RED, dest: ['T15', 'T15 PADDOCK'] });
    g.traverse((m) => { m.__noCull = true; m.userData.noCull = true; if (m.isMesh) m.frustumCulled = false; });
    const S = g.userData.spec, hw = S.W / 2;
    for (const sd of [-1, 1]) {                                                       // PADDOCK SHUTTLE down each side, under the windows
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.8), SIDE_MAT); m.position.set(sd * (hw + 0.012), 0.95, -0.6); m.rotation.y = sd * Math.PI / 2; g.add(m);
    }
    // the race on a screen over the aisle at the front, facing the seats
    const tv = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), TV_MAT); tv.position.set(0, 2.45, 3.6); tv.rotation.y = Math.PI; g.add(tv);
    { const m = new THREE.Mesh(B(0.96, 0.56, 0.05), new THREE.MeshLambertMaterial({ color: BLK })); m.position.set(0, 2.45, 3.63); g.add(m); }
    const ch = person({ shirt: 0x1b2a6b, pants: 0x2b2f38, skin: SKIN[(i + 2) % 4], hair: 0x2a1a10, shoes: 0x1d1d1d, hatStyle: 'cap', hatColor: RED, shortSleeve: false }, 0.64);
    sit(ch, 1.18, 0.64); ch.root.position.x = 0.75; ch.root.position.z = 4.2; g.add(ch.root);
    [[0.78, 1.35, 0], [0.78, -0.6, 1], [-0.78, -2.3, 2], [0.78, -3.4, 3]].forEach(([x, z, k]) => {
      const r = person({ shirt: [RED, 0x00a19b, 0x1b3fa0, 0xff8000][(k + i) % 4], pants: 0x35415c, skin: SKIN[(k + i + 1) % 4], hair: [0x3a2a1c, 0x6b3a1e, 0x1a1a1e, 0xb8860b][k], shoes: 0x2b2b30, hatStyle: k === 1 ? 'cap' : undefined, hatColor: 0x00a19b }, 0.62);
      sit(r, 1.05, 0.62); r.root.position.x = x; r.root.position.z = z; g.add(r.root);
    });
    group.add(g);
    const blk = o.addBlocker(0, 0, 0, hw, S.L / 2, -1e9);
    const traffic = { x: 0, z: 0 }; TUNNEL_TRAFFIC.add(traffic);
    const b = { i, g, S, blk, traffic, x: 0, z: 0, yaw: 0, y: 0, ph: null, wheels: g.userData.wheels || [], lastS: 0 };
    b.ride = {
      name: 'Paddock Shuttle', emoji: '🚌', board: { x: 0, z: 0 }, mounts: [g], quiet: true,
      seat: { x: -0.78, y: 1.05 - 0.46, z: 2.2 }, camDist: 14, eye: new THREE.Vector3(-0.78, 1.05 + 0.58, 2.25),
      canExit: () => !!(b.ph && b.ph.dwell >= 0),
    };
    return b;
  });

  // ---- every frame
  let clock = 0, riddenBy = null, arrived = null, darkK = 0, boardT = 0;
  const dark = document.createElement('div');
  dark.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:25;display:none;align-items:flex-end;justify-content:center;color:#ffd23b;font:600 20px "Segoe UI",Verdana,sans-serif;padding-bottom:18vh';
  dark.textContent = "🚌 Through the drivers' tunnel, under the main straight…";
  document.body.appendChild(dark);
  const fmt = (sec) => { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
  // seconds until a bus is next standing at the stop (0 if one is there now) and how long it stays
  const nextAt = (st) => {
    let best = Infinity, stay = 0;
    for (const b of buses) {
      const ph = b.ph; if (!ph) continue;
      if (ph.dwell === st.end) { best = 0; stay = Math.max(stay, ph.left); continue; }
      const t0 = ((clock + b.i * CYCLE / 2) % CYCLE + CYCLE) % CYCLE, at = st.end === 1 ? OUT.T : OUT.T + DWELL + BACK.T;
      const w = ((at - t0) % CYCLE + CYCLE) % CYCLE; if (w < best) best = w;
    }
    return { wait: best, stay };
  };
  const drawBoard = (st) => {
    const n = nextAt(st), line = n.wait === 0 ? `BOARDING NOW · LEAVES IN ${fmt(n.stay)}` : `NEXT SHUTTLE IN ${fmt(n.wait)}`;
    if (line === st.last) return; st.last = line;
    const g = st.canvas.getContext('2d');
    g.fillStyle = '#0b0d10'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, 512, 60); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.fillText('🚌 PADDOCK SHUTTLE', 256, 31);
    g.fillStyle = '#ffffff'; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText(st.end === 0 ? 'TO: TURN 15 PADDOCK' : 'TO: MAIN PADDOCK', 256, 104);
    g.fillStyle = n.wait === 0 ? '#3ce07a' : '#ffb000'; g.font = 'bold 36px "Consolas", monospace'; g.fillText(line, 256, 160);
    g.fillStyle = '#9aa1aa'; g.font = '24px "Segoe UI", Verdana, sans-serif'; g.fillText('Paddock pass holders · about ' + Math.round(OUT.T / 60) + ' min ride', 256, 220);
    st.tex.needsUpdate = true;
  };
  const _p = { x: 0, z: 0, f: 0 };
  const gatePts = BUS_GATES.map((gt) => { const s = race.at(gt.s, -offAt(gt.s)); return { id: gt.id, x: s.x, z: s.z }; });
  function update(dt, cam) {
    clock += dt; boardT -= dt;
    let pDark = false;
    for (const b of buses) {
      busPos(clock + b.i * CYCLE / 2, _p);
      const ph = _p.ph, under = !!(_p.f & 2), walkway = !!(_p.f & 4);
      let y = ground(_p.x, _p.z);
      if (walkway || shiftAt(ph.leg, ph.s) > 0) { const lp = lapNear(_p.x, _p.z); if (lp) y = Math.max(y, lp.y - 0.4) + 0.05; }
      const ds = ph.leg === (b.ph ? b.ph.leg : ph.leg) ? Math.abs(ph.s - b.lastS) : 0;
      b.ph = ph; b.lastS = ph.s;
      b.x = _p.x; b.z = _p.z; b.yaw = _p.yaw; b.y = under ? y - 7 : y + 0.02; b.dark = !!(_p.f & 1);
      b.g.position.set(b.x, b.y, b.z); b.g.rotation.y = b.yaw;
      for (const w of b.wheels) w.rotation.x += ds / 0.48;
      const camD = cam ? Math.hypot(cam.x - b.x, cam.z - b.z) : 0;
      b.g.visible = (camD < 1800 && (!b.dark || riddenBy === b)) || riddenBy === b;
      b.traffic.x = b.x; b.traffic.z = b.z;
      const solid = !b.dark && !under && riddenBy !== b && camD < 400;
      b.blk.cx = b.x; b.blk.cz = b.z; b.blk.cos = Math.cos(b.yaw); b.blk.sin = Math.sin(b.yaw); b.blk.topY = solid ? b.y + b.S.H : -1e9; b.blk.botY = b.y - 0.5;
      // the doors side: get on and off on the right-hand side by the front door
      b.ride.board.x = b.x + Math.cos(b.yaw) * 2.6 + Math.sin(b.yaw) * 3.2; b.ride.board.z = b.z - Math.sin(b.yaw) * 2.6 + Math.cos(b.yaw) * 3.2 - 2;
      for (const gt of gatePts) if (Math.hypot(gt.x - b.x, gt.z - b.z) < 34) safety.openGate(gt.id, 1.2);
      if (riddenBy === b && b.dark) pDark = true;
      if (riddenBy === b && ph.dwell >= 0 && b.wasMoving) arrived = { ride: b.ride, at: ph.dwell };
      b.wasMoving = ph.dwell < 0;
    }
    darkK += ((pDark ? 1 : 0) - darkK) * Math.min(1, dt * 3);
    dark.style.opacity = darkK.toFixed(2); dark.style.display = darkK > 0.01 ? 'flex' : 'none';
    for (const st of stops) if (!cam || Math.hypot(cam.x - st.x, cam.z - st.z) < 80) drawBoard(st);
  }
  // E at a stop: get on the bus standing there, or hear when the next one comes
  function near(px, pz) {
    const out = [];
    for (const st of stops) {
      if (Math.hypot(px - st.x, pz - st.z) > 9) continue;
      out.push({ x: st.x, z: st.z, y: st.y + 0.3, r: 7, kind: 'paddockbus', get label() { const n = nextAt(st); return n.wait === 0 ? `🚌 Press E — board the Paddock Shuttle to ${st.end === 0 ? 'the Turn 15 Paddock' : 'the main paddock'} (leaves in ${fmt(n.stay)})` : `🚌 Paddock Shuttle: the next bus is in ${fmt(n.wait)}`; },
        use: (c) => {
          const n = nextAt(st);
          if (n.wait > 0) { c.toast(`🚌 The next Paddock Shuttle is here in ${fmt(n.wait)}. The ride ${st.end === 0 ? 'out to Turn 15' : 'back to the main paddock'} takes about ${Math.round(OUT.T / 60)} minutes: through the drivers' tunnel and round the marshals' road.`, 6000); return; }
          if (o.access && !o.access(c.owns)) { c.toast(o.refuse ? o.refuse(c.owns) : '⛔ The Paddock Shuttle is for paddock pass holders.', 7000); return; }
          const b = buses.find((q) => q.ph && q.ph.dwell === st.end); if (!b) return;
          riddenBy = b; boardT = 1; c.boardRide(b.ride);
          c.toast(`🚌 All aboard the Paddock Shuttle to ${st.end === 0 ? 'the Turn 15 Paddock' : 'the main paddock'}! We leave in ${fmt(n.stay)}. Through the drivers' tunnel, then round the marshals' road. The race is on the screen at the front.`, 8000);
        } });
    }
    return out;
  }
  return {
    group, buses, stops, update, near, meet, path: { out: OUT, back: BACK }, cycle: CYCLE, phase,
    get clock() { return clock; }, set clock(v) { clock = v; },
    // main.js: the ride you are on has just pulled in at its stop (then you get off); is this ride one of the buses
    takeArrived(ride) { if (arrived && arrived.ride === ride) { const a = arrived; arrived = null; riddenBy = null; return a; } return null; },
    riding: (ride) => buses.some((b) => b.ride === ride),
    left(ride) { if (riddenBy && riddenBy.ride === ride) riddenBy = null; },
    tv(texture) { if (TV_MAT.map !== texture) { TV_MAT.map = texture; TV_MAT.needsUpdate = true; } },
    // (tests) the closest the two buses come to each other over a whole cycle, and where; and their route's length
    check(step = 0.25) {
      const pa = {}, pb = {}; let min = Infinity, at = null;
      for (let t = 0; t < CYCLE; t += step) { busPos(t, pa); busPos(t + CYCLE / 2, pb); const d = Math.hypot(pa.x - pb.x, pa.z - pb.z); if (d < min && !((pa.f | pb.f) & 2)) { min = d; at = { t, x: pa.x, z: pa.z, legA: pa.ph.leg, sA: pa.ph.s }; } }
      return { min, at, laneShift, outL: OUT.L, outT: OUT.T, backT: BACK.T, cycle: CYCLE, bay: meet };
    },
  };
}
