// cotaland.js — from the 2026 United States Grand Prix map, west of the fan zone (the owner, 9 Dec 2026, "ALL!!!!"):
//   - COTALAND, TX Speedway's family theme park: the HILL COUNTRY HURRICANE steel roller coaster (a 28 m lift hill, a steep
//     drop, a climbing turn, a camel-back hump, a train of four cars that really rolls down the hill: its speed comes from
//     how far below the top of the lift it is) and the LONE STAR FLYER swing tower (16 swings on a crown that climbs a
//     36 m tower and spins them out). E on the station platform rides the coaster when the train is in; E at the
//     tower's gate rides the swings while they load. Food stands, an entrance arch, paths.
//   - the GERMANIA AMPHITHEATER (moved 9 Dec to behind the Turn 15 Fan Village, see AMPHI): a stage under a big white sail canopy, a fan of seating rows and a lawn behind them,
//     screens either side. A concert in the evening (7 PM to 11 PM game time: a band, lights, a crowd); E takes a seat.
//   - FERRARI HERITAGE ROW: eight Ferraris from 1961 to 2007 on plinths under a long canopy, a board in front of each.
// Areas taken (world x, z): COTALAND x ~1900..2160, z ~-2260..-2135; the amphitheater (Turn 15 frame k ~186..290,
// j ~-4..124: centre k 260 j 60, berm radius 64, stage and masts out to k 280); the Rosso Racing row x ~1988..2072, z ~-2334..-2312.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { TURN15 } from './cotalayout.js';
import { stadiumSeatGeometry, stadiumSeatGeometryLow, lawnChairGeometry, blanketGeometry, seatInstances } from './gfx/seats.js';
import { addBlocker, addWalkable, heightAt } from './world.js';
import { sign } from './terminal.js';
import { siteXY, person, SKIN, tent } from './cotafans.js';
import { buildF1Car } from './gfx/f1car.js';
import { coasterTrack, buildCoasterCar } from './gfx/coaster.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const WHITE_SAIL = new THREE.MeshLambertMaterial({ color: 0xf6f6f2, emissive: 0x77777a, side: THREE.DoubleSide });
const BEAM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// COTALAND's frame (ry 0: local x = world +x, local z = world +z), origin at the coaster station's stop
export const PARK = { x: 1960, z: -2205 };
// Michael (9 Dec 2026): "Please move the Theater to the other Fan zone." It stands behind the Turn 15 Fan Village, past the
// monorail beam: circle centre at Turn 15 frame k 260, j 60 (k out from the track), stage on the far side, seats and lawn
// rising toward the village so you walk from the village under the monorail onto the top of the lawn.
export const AMPHI = (() => { const F = TURN15, k = 260, j = 60; return { x: F.x + k * F.ox - j * F.oz, z: F.z + k * F.oz + j * F.ox, ry: Math.atan2(F.oz, -F.ox) }; })();
export const HERITAGE = { x: 2030, z: -2316, ry: Math.PI / 2 };       // front middle, x runs north (in), z runs east

const texOf = (w, h, draw) => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const fit = (g, text, max, size, weight = 'bold') => { g.font = `${weight} ${size}px "Segoe UI", Verdana, sans-serif`; while (g.measureText(text).width > max && size > 8) { size -= 2; g.font = `${weight} ${size}px "Segoe UI", Verdana, sans-serif`; } };

export function buildCotaland(root) {
  const group = new THREE.Group(); group.name = 'cotaland'; root.add(group);
  const amen = [], sites = [], centres = [];
  const ground = (x, z) => heightAt(x, z);
  // a paved path in world coordinates, cut in 20 m slabs that each sit on their own ground
  const pave = (x0, z0, x1, z1, w, col = 0xc9c3b6) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(len / 20)), ry = Math.atan2(x1 - x0, z1 - z0);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, cx = x0 + (x1 - x0) * t, cz = z0 + (z1 - z0) * t, hl = len / n / 2 + 0.3;
      let g = -1e9; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const dx = Math.cos(ry) * a * w / 2 + Math.sin(ry) * b * hl, dz = -Math.sin(ry) * a * w / 2 + Math.cos(ry) * b * hl; g = Math.max(g, ground(cx + dx, cz + dz)); }
      pavers.push({ geo: B(w, 0.45, hl * 2), color: col, x: cx, y: g - 0.14, z: cz, ry });
      addWalkable(cx, cz, ry, w / 2, hl, g + 0.08);
    }
  };
  const pavers = [];
  const site = (x, z, ry, r = 6) => { let g = -1e9; for (let a = 0; a < 6; a++) g = Math.max(g, ground(x + Math.cos(a) * r, z + Math.sin(a) * r)); g = Math.max(g, ground(x, z)); const S = siteXY(group, x, g, z, ry); sites.push(S); return S; };
  const amenW = (x, z, y, r, kind, label, use) => amen.push({ x, z, y, r, kind, label, use });

  // ===================================================================================== COTALAND
  const P0 = PARK;
  let gyC = -1e9; for (let x = -26; x <= 24; x += 5) for (const z of [-8, 0, 3]) gyC = Math.max(gyC, ground(P0.x + x, P0.z + z));
  gyC += 0.02;
  // ---- the coaster: control points (local x, height, local z), the train runs +x through the station ----
  const CP = [
    [-24, 1, 0], [-8, 1, 0], [8, 1, 0], [22, 1, 0],                                     // the station
    [36, 2.6, 0], [54, 14, 0], [70, 26, 0], [78, 28, 0],                                // the lift hill
    [86, 27, 0], [98, 14, 0.5], [108, 3.2, 2.5],                                        // the drop
    [122, 4, 12], [128, 12, 30], [120, 18, 46], [104, 17, 56],                          // the climbing turn
    [86, 8, 60], [68, 3, 62],                                                           // the valley
    [50, 12, 62], [36, 13, 61],                                                         // the camel-back hump
    [20, 5, 60], [4, 3, 60],
    [-14, 7, 62], [-32, 10, 58], [-46, 8, 46], [-52, 5, 30], [-46, 3, 14], [-36, 1.4, 4],   // the last turn home
  ];
  const curve = new THREE.CatmullRomCurve3(CP.map(([x, y, z]) => new THREE.Vector3(P0.x + x, gyC + y, P0.z + z)), true, 'centripetal');
  const track = coasterTrack(curve, { ground, color: 0xd4141e, spine: 0xf2f2f2, support: 0x2a4f9e });
  const F = track.frames, L = track.L;
  const sOf = ([x, y, z]) => { let best = 0, bd = Infinity; const q = new THREE.Vector3(P0.x + x, gyC + y, P0.z + z); F.pts.forEach((p, i) => { const d = p.distanceToSquared(q); if (d < bd) { bd = d; best = i; } }); return best * L / F.N; };
  const wrapS = (s) => ((s % L) + L) % L;
  const sStop = sOf([0, 1, 0]);
  const dLiftA = wrapS(sOf([36, 2.6, 0]) - sStop), dLiftB = wrapS(sOf([78, 28, 0]) - sStop);
  const yAt = (s) => { const t = wrapS(s) / L * F.N, i = Math.floor(t), k = t - i; return F.pts[i].y * (1 - k) + F.pts[Math.min(F.N, i + 1)].y * k; };
  const yTop = yAt(sStop + dLiftB);
  for (const c of track.columns) addBlocker(c.x, c.z, 0, c.r + 0.2, c.r + 0.2, c.top, c.top - 60);
  const trackMesh = new THREE.Mesh(mergeParts(track.parts), PART_MAT); trackMesh.castShadow = true; group.add(trackMesh);
  // the train: four cars, the front one with a nose
  const cars = [];
  for (let k = 0; k < 4; k++) {
    const c = buildCoasterCar({ color: [0x1b4fd8, 0xd4141e, 0x1b4fd8, 0xd4141e][k], accent: 0xf2f2f2, front: k === 0 });
    const m = new THREE.Mesh(mergeParts(c.parts), PART_MAT); m.castShadow = true;
    const g = new THREE.Group(); g.add(m); group.add(g); cars.push({ g, seat: c.seat });
  }
  const coaster = { state: 'dwell', t: 12, trav: 0, v: 0, arrived: false };
  const _fr = {}, _x = new THREE.Vector3(), _m = new THREE.Matrix4();
  const placeTrain = () => {
    cars.forEach((c, k) => {
      F.at(sStop + coaster.trav - k * 2.6, _fr);
      _x.crossVectors(_fr.u, _fr.f).normalize();
      _m.makeBasis(_x, _fr.u, _fr.f); c.g.quaternion.setFromRotationMatrix(_m); c.g.position.copy(_fr.p);
    });
  };
  const DWELL = 30;
  const stepCoaster = (dt) => {
    const C = coaster;
    if (C.state === 'dwell') { C.t += dt; if (C.t >= DWELL) { C.state = 'run'; C.trav = 0; C.v = 0; } return; }
    if (C.trav < dLiftA) C.v = Math.min(3.4, C.v + 1.4 * dt);
    else if (C.trav < dLiftB) C.v = 3.2;
    else C.v = Math.sqrt(3.2 * 3.2 + 2 * 9.81 * 0.88 * Math.max(0, yTop - yAt(sStop + C.trav)));
    const rem = L - C.trav; if (rem < 50) C.v = Math.min(C.v, 0.8 + rem * 0.28);
    C.trav += C.v * dt;
    if (C.trav >= L) { C.trav = 0; C.v = 0; C.state = 'dwell'; C.t = 0; C.arrived = true; }
  };
  // ---- the station: a platform on the north side of the track, steps, a roof with the ride's name ----
  {
    const S = siteXY(group, P0.x, gyC, P0.z, 0); sites.push(S);
    const top = 1.3;
    S.box(46, top + 1.2, 5.2, 0xd8d6d0, -1, top / 2 - 0.6, -3.9); S.walk(-1, -3.9, 23, 2.6, top);
    for (let k = 0; k < 3; k++) { const h = (k + 1) * top / 4; S.box(12, h + 1, 0.8, 0xc9c3b6, 0, h / 2 - 0.5, -6.9 - (2 - k) * 0.8); S.walk(0, -6.9 - (2 - k) * 0.8, 6, 0.4, h); }
    S.box(46, 0.08, 0.3, 0xf2c300, -1, top + 0.01, -1.45);                         // the yellow line
    for (let x = -22; x <= 20; x += 7) { S.box(0.05, 1.0, 0.05, 0x8a8f96, x, top + 0.5, -1.7); }
    S.box(42, 0.05, 0.05, 0x8a8f96, -1, top + 1.0, -1.7);                         // the gate rail
    for (const x of [-23, -8, 7, 21]) for (const z of [-6.4, 2.6]) { S.parts.push({ geo: CY(0.16, 0.18, 5.2, 12), color: 0x2a4f9e, x, y: 2.6, z }); S.block(x, z, 0.25, 0.25, 5.2); }
    S.box(48, 0.35, 10.2, 0xf4f4f0, -1, 5.3, -1.9); S.box(48, 0.8, 0.3, 0xd4141e, -1, 5.0, -7.0);
    sign(S.group, 'HILL COUNTRY HURRICANE  ·  COTALAND', '#d4141e', '#ffffff', 22, 0.72, -1, 5.0, -7.17, Math.PI, { lit: true, px: 2048 });
    for (let x = -20; x <= 18; x += 6) S.lights.push({ geo: B(0.3, 0.05, 4), color: 0xfff1d0, x, y: 5.1, z: -2 });
    person(S, { shirt: 0xd4141e, pants: 0x35415c, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x2b2b30, hatStyle: 'cap', hatColor: 0xd4141e }, 6, -4.4, Math.PI, 0.64).root.parent.position.y = top;
    const ride = { name: 'Hill Country Hurricane', emoji: '🎢', mounts: [cars[1].g], seat: cars[1].seat, board: { x: P0.x, z: P0.z - 5, y: gyC + top + 0.05 }, camDist: 9 };
    coaster.ride = ride;
    amenW(P0.x, P0.z - 3.6, gyC + top, 4, 'coaster', '🎢 Press E — ride the Hill Country Hurricane coaster', (ctx) => {
      const C = coaster;
      if (C.state !== 'dwell' || C.t > DWELL - 2) { const left = C.state === 'dwell' ? 3 : Math.max(5, Math.round((L - C.trav) / 9) + 2); ctx.toast(`🎢 The train is out on the track. It's back in about ${left} seconds: wait here on the platform!`, 4000); return; }
      C.arrived = false; ctx.boardRide(ride);
      ctx.toast('🎢 Lap bar down! Up the 28 m lift hill... then hold on!', 5000);
    });
  }
  // ---- the swing tower ----
  const SW = { x: P0.x + 180, z: P0.z + 40 }, sw = { t: 0, y: 3.6, w: 0, a: 0, arrived: false, seats: [] };
  {
    const g0 = ground(SW.x, SW.z), S = siteXY(group, SW.x, g0, SW.z, 0); sites.push(S);
    const H = 38;
    S.floor.push({ geo: CY(15.5, 15.5, 0.3, 48), color: 0xc9c3b6, x: 0, y: 0.05, z: 0 }); S.walk(0, 0, 11, 11, 0.2);
    S.parts.push({ geo: CY(1.1, 1.6, H, 24), color: 0x2a4f9e, x: 0, y: H / 2, z: 0 }); S.block(0, 0, 1.6, 1.6, H);
    S.parts.push({ geo: CY(3.2, 3.4, 1.2, 24), color: 0xd8d6d0, x: 0, y: 0.6, z: 0 }); S.block(0, 0, 3, 3, 1.2);
    // the star on top
    const st = new THREE.Shape(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 1.2 : 3, a = k * Math.PI / 5 + Math.PI / 2; k ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    for (const ry of [0, Math.PI / 2]) { const sg = new THREE.ExtrudeGeometry(st, { depth: 0.5, bevelEnabled: false }); sg.translate(0, 0, -0.25); S.parts.push({ geo: sg, color: 0xf2c300, x: 0, y: H + 3, z: 0, ry }); }
    // the fence round the swings' circle, a gate
    for (let k = 0; k < 40; k++) { if (k === 30 || k === 31) continue; const a = k / 40 * Math.PI * 2, b = (k + 1) / 40 * Math.PI * 2, r = 15; const mx = (Math.cos(a) + Math.cos(b)) / 2 * r, mz = (Math.sin(a) + Math.sin(b)) / 2 * r; S.parts.push({ geo: B(0.08, 1.1, 2.36), color: 0x8a8f96, x: mx, y: 0.55, z: mz, ry: -((a + b) / 2) + Math.PI / 2 + Math.PI / 2 }); addBlocker(SW.x + mx, SW.z + mz, -((a + b) / 2), 0.1, 1.2, g0 + 1.1); }
    sign(S.group, 'LONE STAR FLYER', '#2a4f9e', '#ffffff', 6, 0.9, 0, 2.6, 15.6, 0, { lit: true });
    for (const sd of [-1, 1]) { S.box(0.15, 3.1, 0.15, 0x3a3d42, sd * 3.1, 1.55, 15.6); S.block(sd * 3.1, 15.6, 0.15, 0.15, 3.1); }
    // the crown: a ring that climbs the tower, 16 swings on chains
    const crown = new THREE.Group(); crown.position.set(0, sw.y, 0); S.group.add(crown);
    const cp = [{ geo: new THREE.TorusGeometry(6, 0.25, 8, 48), color: 0xd4141e, rx: Math.PI / 2 }, { geo: CY(6.6, 6.6, 0.6, 32, 1), color: 0xf2f2f2, y: 0.7 }, { geo: CY(1.8, 1.8, 2.4, 20), color: 0x2a4f9e, y: 0.6 }];
    for (let k = 0; k < 8; k++) cp.push({ geo: B(12, 0.25, 0.25), color: 0xd4141e, ry: k * Math.PI / 8, y: 0.15 });
    const cm = new THREE.Mesh(mergeParts(cp), PART_MAT); cm.castShadow = true; crown.add(cm);
    const LC = 6.5;
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, pv = new THREE.Group(); pv.position.set(Math.cos(a) * 5.6, 0, -Math.sin(a) * 5.6); pv.rotation.y = a; crown.add(pv);
      const arm = new THREE.Group(); pv.add(arm);
      const col = [0xd4141e, 0xf2c300, 0x1b4fd8, 0x2e9e4a][k % 4];
      const sp = [{ geo: CY(0.025, 0.025, LC, 6), color: 0xc8ccd0, y: -LC / 2, z: -0.28 }, { geo: CY(0.025, 0.025, LC, 6), color: 0xc8ccd0, y: -LC / 2, z: 0.28 },
        { geo: B(0.55, 0.08, 0.6), color: col, y: -LC, z: 0 }, { geo: B(0.08, 0.55, 0.6), color: col, x: -0.27, y: -LC + 0.28, z: 0 }, { geo: B(0.5, 0.05, 0.05), color: 0x8a8f96, x: 0.05, y: -LC + 0.45, z: 0 }];
      const m = new THREE.Mesh(mergeParts(sp), PART_MAT); arm.add(m);
      // the seat faces +z (the way the swings travel): the rider's frame
      const seat = new THREE.Group(); seat.position.set(0, -LC + 0.05, 0); arm.add(seat);
      sw.seats.push({ arm, seat });
    }
    sw.crown = crown; sw.H = H;
    person(S, { shirt: 0x2a4f9e, pants: 0x35415c, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x2b2b30, hatStyle: 'cap', hatColor: 0x2a4f9e }, 2.5, 16.6, Math.PI, 0.64);
    const ride = { name: 'Lone Star Flyer', emoji: '🎠', mounts: sw.seats.map((s) => s.seat), seat: { x: 0, y: 0, z: 0 }, board: { x: SW.x, z: SW.z + 16.5, y: g0 + 0.2 }, camDist: 10 };
    sw.ride = ride;
    amenW(SW.x, SW.z + 15.5, g0, 3.4, 'swings', '🎠 Press E — ride the Lone Star Flyer swing tower', (ctx) => {
      if (sw.t > 18) { ctx.toast(`🎠 The swings are flying! Next ride in about ${Math.max(3, Math.round(75 - sw.t))} seconds.`, 4000); return; }
      sw.arrived = false; ctx.boardRide(ride); ctx.toast('🎠 Up we go! 30 metres up the tower, then round and round.', 5000);
    });
  }
  const stepSwings = (dt) => {
    sw.t += dt; if (sw.t >= 75) { sw.t -= 75; sw.arrived = true; }
    const t = sw.t, ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const up = ss(20, 34, t) * (1 - ss(58, 72, t)), spin = ss(20, 32, t) * (1 - ss(60, 72, t));
    sw.y = 3.6 + up * 24; sw.w = spin * 1.45; sw.a -= sw.w * dt;
  };
  const poseSwings = () => {
    sw.crown.position.y = sw.y; sw.crown.rotation.y = sw.a;
    const th = Math.min(0.95, Math.atan(sw.w * sw.w * 8.5 / 9.81));
    for (const s of sw.seats) s.arm.rotation.z = th;
  };
  // ---- the entrance arch, paths, food stands, families ----
  {
    const AX = P0.x + 125, AZ = P0.z - 45;
    pave(AX, AZ - 14, AX, P0.z - 22, 9);
    pave(P0.x - 30, P0.z - 26, SW.x + 4, P0.z - 26, 8);
    pave(P0.x, P0.z - 26, P0.x, P0.z - 9, 6);
    pave(SW.x, P0.z - 26, SW.x, SW.z + 15, 6);
    const S = site(AX, AZ, 0, 8);
    for (const sd of [-1, 1]) { S.parts.push({ geo: CY(0.9, 1.1, 9, 20), color: 0x2a4f9e, x: sd * 6.5, y: 4.5, z: 0 }); S.parts.push({ geo: new THREE.SphereGeometry(1.2, 20, 12), color: 0xf2c300, x: sd * 6.5, y: 9.5, z: 0 }); S.block(sd * 6.5, 0, 1.1, 1.1, 10); }
    const arc = new THREE.TorusGeometry(6.5, 0.5, 10, 40, Math.PI); S.parts.push({ geo: arc, color: 0xd4141e, x: 0, y: 8.5, z: 0 });
    S.box(11, 2.0, 0.5, 0x17181b, 0, 11.4, 0);
    sign(S.group, 'COTALAND', '#17181b', '#f2c300', 10.4, 1.8, 0, 11.4, -0.27, Math.PI, { lit: true });
    sign(S.group, 'COTALAND', '#17181b', '#f2c300', 10.4, 1.8, 0, 11.4, 0.27, 0, { lit: true });
    const foods = [['TEXAS BBQ', 0x8b3a1e, ['a brisket sandwich', 'a plate of ribs', 'a sausage on a stick']], ['FUNNEL CAKES', 0xff4fa3, ['a funnel cake with sugar on top', 'a strawberry funnel cake']], ['FROZEN LEMONADE', 0xf2c300, ['a frozen lemonade', 'a cherry slushie', 'an ice cream cone']]];
    foods.forEach(([name, col, menu], k) => {
      const fx = P0.x + 40 + k * 26, fz = P0.z - 33, T = site(fx, fz, -Math.PI / 2, 5);      // x runs north (in), the counter faces the path
      tent(T, 6, 4, col, 0xf2f2f2);
      T.box(0.7, 1.05, 5.0, 0xf4f4f0, 0.6, 0.52, 0); T.block(0.6, 0, 0.4, 2.6, 1.1);
      sign(T.group, name, hex(col), '#ffffff', 4.6, 0.5, -0.35, 2.7, 0, -Math.PI / 2, { lit: true });
      person(T, { shirt: col, pants: 0x35415c, skin: SKIN[(k + 2) % 4], hair: 0x3a2a1c, shoes: 0x2b2b30, hatStyle: 'cap', hatColor: col }, 2.0, 0, -Math.PI / 2, 0.64);
      let m = 0;
      amenW(...T.W(-0.6, 0), T.gy, 2.6, 'food', `🍽️ Press E — ${name}`, (ctx) => { ctx.toast(`🍽️ Here you go: ${menu[m++ % menu.length]}! Enjoy COTALAND.`, 4500); if (ctx.note) ctx.note('food', 1); });
    });
    // families on the paths
    const W0 = siteXY(group, P0.x, gyC, P0.z, 0); sites.push(W0);
    [[30, -27, 0.5, 0], [31.2, -26.4, 0.4, 1], [70, -25, -1.4, 2], [96, -27, 1.6, 3], [140, -24, 2.9, 0], [8, -18, 3.2, 1], [-12, -26, -1.5, 2], [180, -5, 3.1, 3]].forEach(([x, z, f, k]) =>
      person(W0, { shirt: [0xd4141e, 0x1b4fd8, 0x2e9e4a, 0xf2c300][k], pants: 0x35415c, skin: SKIN[(k + 1) % 4], hair: [0x3a2a1c, 0x6b3a1e, 0x1a1a1e, 0xb8860b][k], shoes: 0x2b2b30, hatStyle: k === 2 ? 'cowboy' : undefined, hatColor: 0x7a5232 }, x, z, f, [0.64, 0.46, 0.62, 0.66][k]).root.parent.position.y = ground(P0.x + x, P0.z + z) - gyC + 0.08);
    amenW(AX, AZ, S.gy, 6, 'cotaland', '🎡 COTALAND — the coaster is down the path to the left, the swing tower to the right', (ctx) => ctx.toast('🎡 Welcome to COTALAND! 🎢 The Hill Country Hurricane coaster (28 m lift hill) and 🎠 the Lone Star Flyer swing tower, plus BBQ, funnel cakes and frozen lemonade.', 6000));
  }
  centres.push({ x: P0.x + 60, z: P0.z + 10, r: 220 });

  // ===================================================================================== the GERMANIA AMPHITHEATER
  const amph = { night: null, spots: [], live: null };
  {
    const A = AMPHI;
    let g0 = -1e9; for (let r = 0; r <= 64; r += 8) for (let a = -1.2; a <= 1.2; a += 0.4) { const c = Math.cos(A.ry), s = Math.sin(A.ry), lx = r * Math.cos(a), lz = -r * Math.sin(a); g0 = Math.max(g0, ground(A.x + lx * c + lz * s, A.z - lx * s + lz * c)); }
    const S = siteXY(group, A.x, g0, A.z, A.ry); sites.push(S);
    const sector = (r0, r1, h, span) => { const sh = new THREE.Shape(); const n = 40; for (let k = 0; k <= n; k++) { const a = -span + 2 * span * k / n; k ? sh.lineTo(Math.cos(a) * r1, Math.sin(a) * r1) : sh.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); } for (let k = n; k >= 0; k--) { const a = -span + 2 * span * k / n; sh.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); } const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 4 }); g.rotateX(-Math.PI / 2); return g; };
    const SPAN = 1.15, ROWS = 22, R0 = 12, DR = 1.0, RISE = 0.4;   // 22 rows of real seats, 1 m apart, 40 cm up each
    // the lawn behind the seats and the floor in front of the stage
    // (a terrace at the top row's height, sloping down to the ground behind: the seats are dug into a berm)
    const RL = R0 + ROWS * DR, TOPL = 0.45 + (ROWS - 1) * RISE + 0.05, RB = 50, RE = 64;
    const prof = [new THREE.Vector2(RL - 0.05, -0.6), new THREE.Vector2(RL - 0.05, TOPL), new THREE.Vector2(RB, TOPL), new THREE.Vector2(RB + (RE - RB) * 0.5, TOPL * 0.42), new THREE.Vector2(RE, -2.5)];
    S.parts.push({ geo: new THREE.LatheGeometry(prof.reverse(), 48, Math.PI / 2 - SPAN - 0.1, 2 * (SPAN + 0.1)), color: 0x55893f });
    const ring = (r0, r1, top, span) => { const arcLen = 2 * span * (r0 + r1) / 2, n = Math.ceil(arcLen / 6); for (let q = 0; q < n; q++) { const am = -span + (q + 0.5) * 2 * span / n, rc = (r0 + r1) / 2; const [wx, wz] = S.W(rc * Math.cos(am), -rc * Math.sin(am)); addWalkable(wx, wz, A.ry + am, (r1 - r0) / 2 + 0.02, arcLen / n / 2 + 0.05, g0 + top); } };
    ring(RL, RB, TOPL, SPAN + 0.08);
    for (let k = 0; k < 11; k++) { const r0 = RB + k * (RE - RB) / 11, r = r0 + (RE - RB) / 22, t = (r - RB) / (RE - RB); const y = t < 0.5 ? TOPL * (1 - t * 2 * 0.58) : TOPL * 0.42 * (1 - (t - 0.5) * 2) - 0.6 * (t - 0.5) * 2; if (y > 0.25) ring(r0, r0 + (RE - RB) / 11, y, SPAN + 0.08); }
    S.parts.push({ geo: sector(2, R0, 1.0, SPAN + 0.1), color: 0xb9b6ae, y: -0.95 });
    S.walk(7, 0, 5, 9, 0.05);
    for (let k = 0; k < ROWS; k++) {
      const r0 = R0 + k * DR, top = 0.45 + k * RISE;
      S.parts.push({ geo: sector(r0, r0 + DR, top + 1, SPAN), color: k % 2 ? 0xd8d6d0 : 0xcfccc4, y: -1 });
      const arcLen = 2 * SPAN * (r0 + DR / 2), n = Math.ceil(arcLen / 6);
      for (let q = 0; q < n; q++) { const am = -SPAN + (q + 0.5) * 2 * SPAN / n, rc = r0 + DR / 2; const [wx, wz] = S.W(rc * Math.cos(am), -rc * Math.sin(am)); addWalkable(wx, wz, A.ry + am, DR / 2 + 0.02, arcLen / n / 2 + 0.05, g0 + top); }
    }
    // aisles: steps up the middle and both ends
    const AISLES = [-SPAN + 0.03, -SPAN / 2, 0, SPAN / 2, SPAN - 0.03];
    for (const am of AISLES) for (let k = 0; k < ROWS; k++) { const rc = R0 + k * DR + DR / 2; S.parts.push({ geo: B(DR, 0.06, 1.2), color: 0xf2c300, x: rc * Math.cos(am), y: 0.45 + k * RISE + 0.005, z: -rc * Math.sin(am), ry: am }); }
    // a handrail up the middle of each inner aisle (posts every third row)
    for (const am of AISLES.slice(1, 4)) {
      const c = Math.cos(am), s = -Math.sin(am), a = new THREE.Vector3(R0 * c, 0.45 + 1.0, R0 * s), b = new THREE.Vector3(RL * c, TOPL + 1.0, RL * s);
      S.parts.push({ geo: new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.03, 8), color: 0xc8ccd0 });
      for (let k = 0; k < ROWS; k += 3) { const rc = R0 + k * DR + DR / 2; S.parts.push({ geo: CY(0.025, 0.025, 1.0, 8), color: 0xc8ccd0, x: rc * c, y: 0.45 + k * RISE + 0.5, z: rc * s }); }
    }
    // the seats: one on every 50 cm of every row, gaps at the aisles. The first five rows are the blue VIP seats.
    const seatsNear = [], lawnChairs = [], blankets = [];
    for (let k = 0; k < ROWS; k++) {
      const r0 = R0 + k * DR, rc = r0 + DR - 0.42, top = 0.45 + k * RISE, n = Math.floor(2 * SPAN * rc / 0.5);
      for (let q = 0; q <= n; q++) {
        const am = -SPAN + 0.02 + q * (2 * SPAN - 0.04) / n;
        if (AISLES.some((a) => Math.abs(a - am) * rc < 0.85)) continue;
        seatsNear.push({ x: rc * Math.cos(am), y: top, z: -rc * Math.sin(am), ry: Math.atan2(-Math.cos(am), Math.sin(am)), color: k < 5 ? 0x1b3fa0 : 0xa3202e });
      }
    }
    // the lawn: folding chairs and picnic blankets on the terrace above the top row (a walkway kept along the top)
    {
      const rnd = mulberry32(14000), taken = [];
      const free = (x, z, r) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r);
      const CHAIR = [0x1b4fd8, 0xc8102e, 0x2e9e4a, 0xf2c300, 0xff7a1a, 0x17181b, 0xffffff, 0x6a3fb5];
      const BLANKET = [0xd4141e, 0x1b4fd8, 0x2e9e4a, 0xf2c300, 0xff4fa3, 0xffffff, 0x8a5a2b];
      for (let tries = 0; tries < 2400 && (lawnChairs.length < 260 || blankets.length < 80); tries++) {
        const rc = RL + 2.2 + rnd() * (RB - RL - 3.4), am = -SPAN + 0.03 + rnd() * (2 * SPAN - 0.06);
        if (Math.abs(am) * rc < 1.6) continue;                         // a path up the middle of the lawn
        const x = rc * Math.cos(am), z = -rc * Math.sin(am), face = Math.atan2(-Math.cos(am), Math.sin(am));
        if (rnd() < 0.25 && blankets.length < 80) { if (!free(x, z, 1.1)) continue; taken.push({ x, z, r: 1.1 }); blankets.push({ x, y: TOPL, z, ry: face + (rnd() - 0.5) * 0.4, color: BLANKET[Math.floor(rnd() * BLANKET.length)] }); }
        else if (lawnChairs.length < 260) {
          // chairs come in little groups of two to four, side by side
          const g = 2 + Math.floor(rnd() * 3), w = g * 0.7;
          if (!free(x, z, w / 2 + 0.3)) continue; taken.push({ x, z, r: w / 2 + 0.3 });
          const col = CHAIR[Math.floor(rnd() * CHAIR.length)];
          for (let i = 0; i < g; i++) { const off = (i - (g - 1) / 2) * 0.7, c2 = Math.cos(face), s2 = Math.sin(face); lawnChairs.push({ x: x + off * c2, y: TOPL, z: z - off * s2, ry: face + (rnd() - 0.5) * 0.15, color: rnd() < 0.7 ? col : CHAIR[Math.floor(rnd() * CHAIR.length)] }); }
        }
      }
    }
    const seatsG = new THREE.Group(); S.group.add(seatsG);
    const hi = seatInstances(stadiumSeatGeometry(), seatsNear), lo = seatInstances(stadiumSeatGeometryLow(), seatsNear);
    lo.visible = false; seatsG.add(hi, lo, seatInstances(lawnChairGeometry(), lawnChairs), seatInstances(blanketGeometry(), blankets));
    amph.seatsG = seatsG; amph.seatHi = hi; amph.seatLo = lo; amph.seatCount = seatsNear.length; amph.lawnCount = lawnChairs.length;
    // the stage: deck, back wall, wings
    S.box(14, 1.4, 28, 0x2b2d31, -7, 0.7, 0); S.walk(-7, 0, 7, 14, 1.4);
    S.box(0.6, 9, 30, 0x17181b, -14.3, 4.5, 0); S.block(-14.3, 0, 0.4, 15, 9);
    for (const sd of [-1, 1]) { S.box(14, 9, 0.6, 0x17181b, -7, 4.5, sd * 14.3); S.block(-7, sd * 14.3, 7, 0.4, 9); }
    S.box(0.1, 0.2, 28, 0xf2c300, 0.02, 1.3, 0);
    // the white sail canopy: lifting toward the seats, a wave across
    const sail = new THREE.PlaneGeometry(24, 46, 24, 46); sail.rotateX(-Math.PI / 2);
    const pa = sail.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) - 5, z = pa.getZ(i), u = (x + 17) / 24; pa.setX(i, x); pa.setY(i, 10.5 + 8 * Math.pow(u, 1.6) + 1.6 * Math.cos(z / 23 * Math.PI) * (0.4 + u) - 0.9 * Math.abs(z) / 23); }
    sail.computeVertexNormals();
    const sm = new THREE.Mesh(sail, WHITE_SAIL); sm.castShadow = true; S.group.add(sm);
    // masts at the back, cables to the sail's corners
    for (const sd of [-1, 1]) {
      S.parts.push({ geo: CY(0.35, 0.5, 26, 14), color: 0xe9ebee, x: -18, y: 13, z: sd * 18, rz: 0.12 }); S.block(-18, sd * 18, 0.6, 0.6, 26);
      for (const [tx, ty, tz] of [[7, 19, sd * 23], [-17, 10, sd * 23], [-5, 15, sd * 4]]) S.parts.push({ geo: cableGeo(-16.4, 25.5, sd * 18, tx, ty, tz), color: 0x8a8f96 });
    }
    // the screens either side of the stage
    const dayTex = screenTex(false), liveTex = screenTex(true);
    const scrMat = dayTex ? new THREE.MeshBasicMaterial({ map: dayTex, toneMapped: false }) : null;
    for (const sd of [-1, 1]) {
      S.box(0.5, 6.4, 0.4, 0x3a3d42, -1, 3.2, sd * 20); S.box(0.5, 6.4, 0.4, 0x3a3d42, -1, 3.2, sd * 28); S.block(-1, sd * 24, 0.4, 4.2, 11);
      S.box(0.5, 5.0, 9.4, 0x17181b, -1, 8.6, sd * 24);
      if (scrMat) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.6), scrMat); m.position.set(-0.7, 8.6, sd * 24); m.rotation.y = Math.PI / 2; S.group.add(m); }
    }
    amph.screen = scrMat; amph.dayTex = dayTex; amph.liveTex = liveTex;
    // the name over the seats' entrance
    sign(S.group, 'GERMANIA AMPHITHEATER', '#17181b', '#ffffff', 14, 1.1, RE + 1.6, 4.6, 0, Math.PI / 2, { lit: true, px: 2048 });
    for (const sd of [-1, 1]) { S.box(0.3, 7.2, 0.3, 0x3a3d42, RE + 1.3, 1.6, sd * 7.2); S.block(RE + 1.3, sd * 7.2, 0.2, 0.2, 5.2); }
    S.box(0.2, 1.3, 14.6, 0x17181b, RE + 1.45, 4.6, 0);
    // the night: a band on stage, a light truss with beams, a crowd
    const night = new THREE.Group(); night.visible = false; S.group.add(night);
    const NS = { ...S, detail: night };
    const band = [[-6, -6, 0x1b4fd8], [-9, 0, 0xd4141e], [-6, 6, 0xf2c300], [-11, 9, 0x2e9e4a], [-4, 0, 0xffffff]];
    band.forEach(([x, z, c], k) => { const r = person(NS, { shirt: c, pants: 0x17181b, skin: SKIN[k % 4], hair: [0x1a1a1e, 0x6b3a1e, 0xb8860b, 0x3a2a1c, 0x1a1a1e][k], shoes: 0x17181b, hatStyle: k === 1 ? 'cowboy' : undefined, hatColor: 0x2a221a }, x, z, Math.PI / 2, 0.66); r.root.parent.position.y = 1.4 + 0.3; });
    const truss = new THREE.Group(); truss.position.set(-6, 12, 0); night.add(truss);
    const tm = new THREE.Mesh(mergeParts([{ geo: B(0.4, 0.4, 28), color: 0x3a3d42 }, { geo: B(0.4, 0.4, 28), color: 0x3a3d42, x: -5 }]), PART_MAT); truss.add(tm);
    for (let k = 0; k < 8; k++) {
      const piv = new THREE.Group(); piv.position.set(k % 2 ? -5 : 0, -0.3, -12 + k * 24 / 7); truss.add(piv);
      const mat = BEAM.clone(); mat.color.setHex([0xff3b6b, 0x3bb0ff, 0xffd23b, 0x9b5bff][k % 4]);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 12, 18, 1, true), mat); cone.position.y = -6; cone.renderOrder = 3; piv.add(cone);
      amph.spots.push({ piv, ph: k * 0.9 });
    }
    for (let k = 0; k < 26; k++) {
      const row = k % 9, am = -0.8 + ((k * 7) % 13) / 12 * 1.6, rc = k < 18 ? R0 + row * DR + 0.6 : RL + 2 + (k % 5) * 3;
      const r = person(NS, { shirt: [0xd4141e, 0x1b4fd8, 0x2e9e4a, 0xf2c300, 0xff4fa3, 0xffffff][k % 6], pants: 0x35415c, skin: SKIN[k % 4], hair: [0x3a2a1c, 0x6b3a1e, 0x1a1a1e, 0xb8860b][k % 4], shoes: 0x2b2b30, hatStyle: k % 5 === 0 ? 'cowboy' : undefined, hatColor: 0x7a5232 }, rc * Math.cos(am), -rc * Math.sin(am), Math.PI + am, [0.64, 0.6, 0.5, 0.66][k % 4]);
      r.root.parent.position.y = k < 18 ? 0.45 + row * RISE : TOPL;
    }
    amph.night = night;
    // a crew doing the sound check in the day
    const day = new THREE.Group(); S.group.add(day); amph.day = day;
    person({ ...S, detail: day }, { shirt: 0x17181b, pants: 0x17181b, skin: SKIN[3], hair: 0x1a1a1e, shoes: 0x17181b, hatStyle: 'cap', hatColor: 0x17181b }, -8, 3, Math.PI / 2, 0.64).root.parent.position.y = 1.7;
    // E: take a seat (the middle of row 6), the concert's toast at night
    const sx = R0 + 6 * DR + DR / 2;
    const [ex, ez] = S.W(R0 - 1, 0);
    amenW(ex, ez, g0, 4, 'amphitheater', '🎶 Press E — take a seat at the Germania Amphitheater', (ctx) => {
      const [wx, wz] = S.W(sx, 0); ctx.moveTo(wx, g0 + 0.45 + 6 * RISE + 0.05, wz);
      ctx.toast(amph.isLive ? '🎸 The concert is on! The band is playing a big Texas rock show for the race fans.' : '🎶 The Germania Amphitheater: ' + amph.seatCount.toLocaleString() + ' seats in 22 rows and the lawn above for everyone else, 14,000 fans in all. Come back between 7 and 11 PM for the show!', 6000);
    });
    centres.push({ x: A.x, z: A.z, r: 120 });
  }

  // ===================================================================================== FERRARI HERITAGE ROW
  {
    const H = HERITAGE, len = 84, d = 14;
    let g0 = -1e9; for (let z = -len / 2; z <= len / 2; z += 7) for (const x of [0, d]) { const c = Math.cos(H.ry), s = Math.sin(H.ry); g0 = Math.max(g0, ground(H.x + x * c + z * s, H.z - x * s + z * c)); }
    const S = siteXY(group, H.x, g0, H.z, H.ry); sites.push(S);
    S.floor.push({ geo: B(d, 0.7, len), color: 0x2b2d31, x: d / 2, y: -0.25, z: 0 }); S.walk(d / 2, 0, d / 2, len / 2, 0.1);
    S.box(0.3, 0.12, len, 0xc8102e, 0.15, 0.06, 0);
    for (let z = -len / 2 + 0.4; z <= len / 2 - 0.3; z += len / 6) for (const x of [0.4, d - 0.4]) { S.parts.push({ geo: CY(0.16, 0.16, 5.2, 14), color: 0xe9ebee, x, y: 2.6, z }); S.block(x, z, 0.2, 0.2, 5.2); }
    S.box(d + 1.2, 0.35, len + 1.2, 0xf4f4f0, d / 2, 5.35, 0);
    S.box(0.4, 1.0, len + 1.2, 0xc8102e, -0.4, 5.1, 0);
    sign(S.group, 'FERRARI HERITAGE ROW  ·  SIXTY YEARS OF racing team FERRARI IN FORMULA 1', '#c8102e', '#ffffff', 40, 0.8, -0.62, 5.1, 0, -Math.PI / 2, { lit: true, px: 2048 });
    S.box(0.3, 3.6, len, 0x17181b, d - 0.2, 1.9, 0); S.block(d - 0.2, 0, 0.2, len / 2, 3.6);
    for (let z = -len / 2 + 3; z < len / 2 - 2; z += 4) S.lights.push({ geo: B(d - 2, 0.05, 0.2), color: 0xfff6e0, x: d / 2, y: 5.15, z });
    const CARS = [
      ['156', '1961 · Rosso Racing 156 "Sharknose"', ['1.5 L V6 · about 190 hp', 'Phil Hill: the first American Formula 1 world champion', 'named for its shark-nose air intakes']],
      ['312t', '1975 · Rosso Racing 312T', ['3.0 L flat-12 · about 500 hp', 'Niki Lauda: world champion in 1975', 'the "T" is for its sideways (trasversale) gearbox']],
      ['126c2', '1982 · Rosso Racing 126C2', ['1.5 L turbo V6 · about 600 hp', "won the 1982 constructors' championship", "one of Rosso Racing's first turbo cars"]],
      ['641', '1990 · Rosso Racing 641', ['3.5 L V12 · about 680 hp', 'Alain Prost won five races in it', 'one is kept at the Museum of Modern Art in New York']],
      ['412t2', '1995 · Rosso Racing 412T2', ['3.0 L V12 · about 690 hp', 'the last V12 Formula 1 Rosso Racing', "Jean Alesi's only win: Canada 1995"]],
      ['f1_2000', '2000 · Rosso Racing F1-2000', ['3.0 L V10 · about 800 hp', 'Michael Champion Driver: world champion in 2000', "the first of Rosso Racing's five titles in a row"]],
      ['f2004', '2004 · Rosso Racing F2004', ['3.0 L V10 · about 900 hp', 'won 15 of 18 races, including the 2004 US Grand Prix', 'Michael Champion Driver: his seventh title']],
      ['f2007', '2007 · Rosso Racing F2007', ['2.4 L V8 · about 750 hp', 'Kimi Räikkönen: world champion in 2007', 'won the title by a single point']],
    ];
    CARS.forEach(([model, title, lines], k) => {
      const z = -len / 2 + 6 + k * (len - 12) / 7, x = 7.6;
      S.parts.push({ geo: CY(2.9, 3.0, 0.4, 40), color: 0x17181b, x, y: 0.2, z });
      S.lights.push({ geo: new THREE.TorusGeometry(2.92, 0.04, 6, 48), color: 0xc8102e, x, y: 0.4, z, rx: Math.PI / 2 });
      const car = buildF1Car({ model, wheels: 'fixed', number: [36, 12, 27, 1, 27, 3, 1, 6][k] });
      car.position.set(x, 0.4, z); car.rotation.y = -Math.PI / 2 + (k % 2 ? 0.55 : -0.55); car.traverse((m) => { if (m.isMesh) m.castShadow = true; }); S.group.add(car);
      S.block(x, z, 2.7, 2.7, 1.4);
      const tex = heritageTex(title, lines);
      S.box(0.06, 1.6, 4.2, 0x17181b, 3.1, 1.55, z); S.box(0.1, 0.9, 0.1, 0x3a3d42, 3.1, 0.45, z);
      if (tex) { const bm = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.5), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); bm.position.set(3.04, 1.55, z); bm.rotation.y = -Math.PI / 2; S.group.add(bm); }
      S.block(3.1, z, 0.1, 2.1, 2.4);
      const [wx, wz] = S.W(1.8, z);
      amenW(wx, wz, g0, 2.6, 'heritage', `🏎️ Press E — ${title}`, (ctx) => ctx.toast(`🏎️ ${title}. ${lines.join(' · ')}.`, 7000));
    });
    person(S, { shirt: 0xc8102e, pants: 0x17181b, skin: SKIN[0], hair: 0x1a1a1e, shoes: 0x17181b }, 4.6, -20, -Math.PI / 2, 0.64);
    person(S, { shirt: 0xf2c300, pants: 0x35415c, skin: SKIN[2], hair: 0x6b3a1e, shoes: 0x2b2b30, hatStyle: 'cap', hatColor: 0xc8102e }, 1.6, 9, Math.PI * 0.4, 0.5);
    person(S, { shirt: 0x1b4fd8, pants: 0x35415c, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x2b2b30 }, 2.2, 10.2, Math.PI * 0.6, 0.66);
    centres.push({ x: H.x + 7, z: H.z, r: 70 });
  }

  for (const S of sites) S.finish();
  if (pavers.length) { const m = new THREE.Mesh(mergeParts(pavers), PART_MAT); m.receiveShadow = true; group.add(m); }
  placeTrain(); poseSwings();
  // the amphitheater stands away from COTALAND (behind the Turn 15 Fan Village), so it runs whatever the distance to the park
  const stepAmph = (dt, cam, hour) => {
    const d = cam ? Math.hypot(cam.x - AMPHI.x, cam.z - AMPHI.z) : 0;
    if (d > 1100) return;
      const live = hour >= 19 && hour < 23;
      if (live !== amph.isLive) { amph.isLive = live; amph.night.visible = live; amph.day.visible = !live; if (amph.screen && amph.liveTex) { amph.screen.map = live ? amph.liveTex : amph.dayTex; amph.screen.needsUpdate = true; } }
      if (amph.seatsG) { amph.seatsG.visible = d < 600; amph.seatHi.visible = d < 170; amph.seatLo.visible = d >= 170; }
      if (live) { amph.tt = (amph.tt || 0) + dt; for (const s of amph.spots) { s.piv.rotation.x = Math.sin(amph.tt * 0.9 + s.ph) * 0.55; s.piv.rotation.z = Math.cos(amph.tt * 0.7 + s.ph * 1.3) * 0.45; } }
  };
  const centre = { x: 2030, z: -2280 };
  let lastNear = true;
  return {
    group, amenities: amen, center: centre, coaster, swings: sw, amph, curve, track,
    near: (px, pz) => (centres.some((c) => Math.hypot(px - c.x, pz - c.z) < c.r + 40) ? amen : []),
    update(dt, cam, hour = 12) {
      dt = Math.min(dt, 0.1);
      stepAmph(dt, cam, hour);
      stepCoaster(dt); stepSwings(dt);
      const near = !cam || Math.hypot(cam.x - centre.x, cam.z - centre.z) < 1100;
      if (!near) { if (lastNear) group.visible = true; lastNear = false; return; }
      lastNear = true;
      placeTrain(); poseSwings();
    },
    takeArrived(ride) {
      if (ride === coaster.ride && coaster.arrived) { coaster.arrived = false; return true; }
      if (ride === sw.ride && sw.arrived) { sw.arrived = false; return true; }
      return false;
    },
  };
}

// a thin straight cable from one point to another
function cableGeo(ax, ay, az, bx, by, bz) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), d = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(0.04, 0.04, d, 6); g.translate(0, d / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q); g.translate(ax, ay, az); return g;
}
function screenTex(live) {
  return texOf(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, live ? '#4a0d6b' : '#0b2a6b'); gr.addColorStop(1, live ? '#d4141e' : '#1b9be0'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (live) { fit(g, 'LIVE TONIGHT', w * 0.86, 150, '900'); g.fillText('LIVE TONIGHT', w / 2, h * 0.38); fit(g, 'THE RACE WEEKEND CONCERT', w * 0.86, 60); g.fillText('THE RACE WEEKEND CONCERT', w / 2, h * 0.72); }
    else { fit(g, 'GERMANIA', w * 0.86, 140, '900'); g.fillText('GERMANIA', w / 2, h * 0.34); fit(g, 'AMPHITHEATER · CONCERTS 7 PM', w * 0.86, 56); g.fillText('AMPHITHEATER · CONCERTS 7 PM', w / 2, h * 0.7); }
  });
}
function heritageTex(title, lines) {
  return texOf(1024, 384, (g, w, h) => {
    g.fillStyle = '#17181b'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, 86); g.fillStyle = '#f2c300'; g.fillRect(0, 86, w, 6);
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; fit(g, title, w - 60, 50, '900'); g.fillText(title, 30, 44);
    g.fillStyle = '#e8e8e8'; lines.forEach((l, k) => { fit(g, '•  ' + l, w - 60, 38, '600'); g.fillText('•  ' + l, 30, 150 + k * 70); });
  });
}
