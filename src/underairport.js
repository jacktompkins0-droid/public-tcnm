// underairport.js — THE HANGAR BELOW: something to build and explore under the plaza at the three big airports that
// have no Lower Level (San Antonio, Telluride, Aspen; Galveston Island and Austin have lowerlevel.js there).
//
//   In the terminal: a glass lift against the security wall in the airside hall, just south of the Sky Playground.
//   Hall (6.4 m under the terminal, beneath the gate hall: 36 x 28 m, 5.4 m high): a walk down the middle;
//     north side  the MODEL HANGAR workshop: four workbenches, each with a kit (modelkits.js). Press E at a bench for
//                 each step; the model grows on the bench from the nose back; the finished model goes in your backpack.
//     south side  the JETWAY MODEL AIRPORT (storeextras.js's 1:150 layout, jets taking off and landing) and, in the
//                 hangar bay at the far end, a full-size red biplane (gfx/lightplane.js) you can walk round.
// In the airport's own frame (bigairports.js: x away from the runway toward the curb, z along the terminal):
//   buildUnderAirport({ scene, hub, at }) -> { amenities, rides, update(dt, viewer), built, floors, where }
// It has the same shape as buildLowerLevel's result, so main.js keeps both in its lowerFx list.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addBlocker, addInterior, WALKABLES } from './world.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { CHAR_MAT } from './gfx/human.js';
import { buildPlaneLayout } from './storeextras.js';
import { buildLightPlane } from './gfx/lightplane.js';
import { MODEL_KITS } from './modelkits.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const FLOOR = 0.3;
const DEPTH = 6.4;                                         // the hall's frame under the plaza
const HALL = { x0: 0, x1: 36, z0: -14, z1: 14, H: 5.4 };
const WALK = 4;                                            // the walk is z -4..4
const TERRAZZO = 0xd9d5cc, WHITE = 0xf1f0ec, STEEL = 0x4a4f57, CHROME = 0xc9ced4, HANGAR = 0x1f4d7a;
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL = new THREE.MeshBasicMaterial({ vertexColors: true });
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0x9fb8c4, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0, envMapIntensity: 0.12, side: THREE.DoubleSide, depthWrite: false });
const SHADOW_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });

export const UNDER_HUBS = ['hub_sa', 'hub_telluride', 'hub_aspen'];

// a frame to build in: a group turned by th about the hall's (ox, oz), with merged-part lists and a blocker that knows the world
function makeFrame(parent, ox, oz, th, toWorld, yaw, baseY) {
  const group = new THREE.Group(); group.position.set(ox, 0, oz); group.rotation.y = th; parent.add(group);
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;
  const S = [], lights = [], ceil = [], glass = [], roof = [];
  const c = Math.cos(th), s = Math.sin(th);
  const toHall = (x, z) => [ox + x * c + z * s, oz - x * s + z * c];
  const F = {
    group, detail, S, lights, ceil, glass, roof, toHall,
    toW: (x, z) => { const [hx, hz] = toHall(x, z); return toWorld(hx, hz); },
    P: (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => S.push({ geo, color, x, y, z, ry, rx, rz }),
    box: (w, h, d, color, x, y, z, ry = 0) => S.push({ geo: B(w, h, d), color, x, y, z, ry }),
    block: (x, z, hw, hl, top, bot = -0.4) => { const [wx, wz] = F.toW(x, z); addBlocker(wx, wz, yaw + th, hw, hl, baseY + top, baseY + bot); },
    finish() {
      if (S.length) { const m = new THREE.Mesh(mergeParts(S), PART_MAT); m.receiveShadow = true; group.add(m); }
      if (roof.length) { const m = new THREE.Mesh(mergeParts(roof), PART_MAT); m.castShadow = true; group.add(m); }
      if (lights.length) group.add(new THREE.Mesh(mergeParts(lights), GLOW));
      if (ceil.length) group.add(new THREE.Mesh(mergeParts(ceil), CEIL));
      if (glass.length) { const g = new THREE.Mesh(mergeParts(glass), GLASS); g.renderOrder = 2; g.userData.noAO = true; group.add(g); }
    },
  };
  F.lightsArr = lights;
  return F;
}
const LOOK = (i) => ({ shirt: [0x2563c9, 0xc0392b, 0x2e7d46, 0xf2c12e, 0x8e44ad, 0xe0e0e0, 0x1d2738, 0xff6fb5][i % 8], pants: [0x35415c, 0x2b2b30, 0x5b4632, 0x46587a][i % 4],
  skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][(i * 3) % 4], hair: [0x2b1d14, 0x5a3a22, 0xd9b26a, 0x111111][(i * 5) % 4], long: i % 3 === 1 });

// at: the hall's west-south… corner frame origin, under the airside gate hall; LIFT: where the lift stands (airport frame)
const LIFT = { x: 446.2, z: 170.4 };
export function buildUnderAirport({ scene, hub, at = { x: 412, z: 158 } }) {
  const amenities = [], rides = [];
  const c = Math.cos(hub.yaw), sn = Math.sin(hub.yaw), yaw = hub.yaw;
  const W = (lx, lz) => [hub.x + lx * c + lz * sn, hub.z - lx * sn + lz * c];
  const HW = (x, z) => W(at.x + x, at.z + z);
  const [ox, oz] = HW(0, 0);
  const SURF = heightAt(hub.x, hub.z);                                     // the ground the terminal stands on (bigairports.js gy)
  const HB = SURF - DEPTH, HY = HB + FLOOR;
  const state = { built: false, benches: [] };
  const api = { amenities, rides, update, get built() { return state.built; }, floors: { surface: SURF, lower: HY }, where: { x: ox, z: oz }, hubId: hub.id, benches: state.benches };

  function build() {
    state.built = true;
    const root = new THREE.Group(); root.name = 'hangar-below-' + hub.id; root.position.set(ox, HB, oz); root.rotation.y = yaw; scene.add(root);
    const top = new THREE.Group(); top.name = 'hangar-lift-' + hub.id; top.position.set(ox, SURF, oz); top.rotation.y = yaw; scene.add(top);   // (the terminal's frame height: its floor is at FLOOR)
    const H = makeFrame(root, 0, 0, 0, HW, yaw, HB);
    const T = makeFrame(top, 0, 0, 0, HW, yaw, SURF);
    const { x0, x1, z0, z1 } = HALL, Hh = HALL.H, len = z1 - z0, wid = x1 - x0, xm = (x0 + x1) / 2;
    const folk = [];
    const person = (F, x, y, z, ry, look, pose = 'stand', s = 1) => { const g = mergeParts(personParts(look, pose)); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); folk.push(g); };

    // ================================================================ the hall: floor, walls, ceiling, light
    H.box(wid, 0.3, len, TERRAZZO, xm, 0.15, 0);
    H.box(wid, 0.012, 2 * WALK - 1, 0xc9c4b8, xm, FLOOR + 0.006, 0);
    for (let x = x0 + 4; x < x1; x += 8) H.box(0.16, 0.014, 2 * WALK - 1, 0xb9b3a6, x, FLOOR + 0.008, 0);
    H.roof.push({ geo: B(wid + 0.6, 0.5, len + 0.6), color: 0x8e9196, x: xm, y: FLOOR + Hh + 0.25, z: 0 });
    { const m = new THREE.Mesh(B(wid + 1.2, Hh + 1.2, len + 1.2), SHADOW_ONLY); m.position.set(xm, FLOOR + Hh / 2, 0); m.castShadow = true; m.renderOrder = -1; m.userData.noAO = true; root.add(m); }
    H.ceil.push({ geo: B(wid - 0.4, 0.04, len - 0.4), color: 0xf6f5f1, x: xm, y: FLOOR + Hh - 0.02, z: 0 });
    for (let x = x0 + 3; x < x1; x += 6) for (const z of [-9, 0, 9]) H.lights.push({ geo: B(0.3, 0.05, z ? 6 : 2 * WALK - 2), color: 0xfff6e0, x, y: FLOOR + Hh - 0.05, z });
    // walls
    for (const [wx, wz, ww, wl] of [[xm, z0 - 0.15, wid + 0.6, 0.3], [xm, z1 + 0.15, wid + 0.6, 0.3], [x1 + 0.15, 0, 0.3, len], [x0 - 0.15, 0, 0.3, len]]) {
      H.box(ww, Hh, wl, WHITE, wx, FLOOR + Hh / 2, wz); H.block(wx, wz, ww / 2, wl / 2, FLOOR + Hh);
    }
    for (const z of [z0 + 0.02, z1 - 0.02]) H.box(wid, 0.6, 0.04, HANGAR, xm, FLOOR + 0.3, z);                    // a blue dado band
    // (the room's ceiling for the camera is kept 1.2 m under the real one: interiorAt counts a room for anyone whose feet
    //  are less than 1.1 m over its ceiling, and the terminal's floor is only 1 m above this hall's)
    addInterior(...HW(xm, 0), yaw, wid / 2, len / 2, HY, HY + Hh - 1.2);

    // ================================================================ the lift: a glass shaft in the terminal's airside hall, down to the hall
    // (no stair well: the terminal's floor stays whole). In the terminal it stands against the security wall just
    // south of the Sky Playground (terminalextras.js), clear of the shops; in the hall it is in the north-east corner.
    const LX = LIFT.x - at.x, LZ = LIFT.z - at.z;                                                       // the lift in the hall's frame
    T.glass.push({ geo: B(2.2, 3.2, 2.2), color: 0xffffff, x: LX, y: FLOOR + 1.6, z: LZ }); T.box(2.4, 0.25, 2.4, HANGAR, LX, FLOOR + 3.3, LZ);
    for (const [dx, dz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) T.box(0.12, 3.3, 0.12, STEEL, LX + dx, FLOOR + 1.65, LZ + dz);
    T.box(2.2, 0.04, 2.2, 0x3a3f46, LX, FLOOR + 0.02, LZ);
    T.block(LX, LZ, 1.15, 1.15, FLOOR + 3.3);
    sign(T.group, 'THE HANGAR BELOW  ↓', '#1f4d7a', '#ffffff', 2.6, 0.5, LX - 1.18, FLOOR + 2.75, LZ, -Math.PI / 2, { lit: true, px: 1024, sub: 'Lift · build a model plane' });
    sign(T.group, 'THE HANGAR BELOW  ↓', '#1f4d7a', '#ffffff', 2.6, 0.5, LX, FLOOR + 2.75, LZ - 1.18, Math.PI, { lit: true, px: 1024, sub: 'Lift · build a model plane' });
    H.glass.push({ geo: B(2.2, Hh, 2.2), color: 0xffffff, x: LX, y: FLOOR + Hh / 2, z: LZ }); H.block(LX, LZ, 1.15, 1.15, FLOOR + Hh);
    sign(H.group, 'LIFT', '#1f4d7a', '#ffffff', 1.2, 0.4, LX - 1.18, FLOOR + 2.6, LZ, -Math.PI / 2, { lit: true, px: 512, sub: 'Up to the gates' });
    { const [lx, lz] = HW(LX - 2.0, LZ), [hx, hz] = HW(LX - 2.0, LZ);
      amenities.push({ x: lx, z: lz, y: SURF + FLOOR, r: 1.6, kind: 'underlift', hubId: hub.id, label: '🛗 Press E — lift down to the Hangar Below', use: (ctx) => { ctx.moveTo(hx, HY, hz); ctx.toast('🛗 *ding* The Hangar Below: build a model plane, watch the model airport, walk round a real biplane.', 5500); } });
      amenities.push({ x: hx, z: hz, y: HY, r: 1.6, kind: 'underlift', hubId: hub.id, label: '🛗 Press E — lift up to the gates', use: (ctx) => { ctx.moveTo(lx, SURF + FLOOR, lz); ctx.toast('🛗 *ding* Back up by the gates.', 4000); } }); }
    // the terminal's floor and the apron are walkables at the surface: tell them they do not hold up anyone down here
    for (const w of WALKABLES) {
      if (w.under != null || Math.abs(w.topY - SURF) > 0.6) continue;
      const hit = [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [xm, 0]].some(([x, z]) => { const [wx, wz] = HW(x, z), dx = wx - w.cx, dz = wz - w.cz; return Math.abs(dx * w.cos - dz * w.sin) <= w.halfW + 0.5 && Math.abs(dx * w.sin + dz * w.cos) <= w.halfL + 0.5; });
      if (hit) w.under = SURF - 1.5;
    }
    sign(H.group, 'THE HANGAR BELOW', '#1f4d7a', '#ffffff', 5.0, 0.7, x1 - 0.17, FLOOR + 3.6, 0, -Math.PI / 2, { lit: true, sub: 'Model Hangar workshop ← · → Model airport · Biplane' });

    // ================================================================ north side: the MODEL HANGAR workshop
    // four benches across the north half, the workers' side toward the walk; a pegboard of tools and a lamp on each
    const benchX = [7, 14, 21, 28], BZ = 8.2, BTOP = FLOOR + 0.9;
    H.box(26, 0.02, 9.4, 0x6b7a8a, 17.5, FLOOR + 0.012, 9.0);                               // a grey workshop floor
    sign(H.group, 'MODEL HANGAR  ·  BUILD A PLANE', '#1f4d7a', '#f2c12e', 8, 0.8, 17.5, FLOOR + 3.4, z1 - 0.17, Math.PI, { lit: true, sub: 'Pick a bench, press E for each step. Keep what you build!' });
    for (let i = 0; i < benchX.length; i++) {
      const bx = benchX[i], kit = MODEL_KITS[i];
      H.box(2.6, 0.06, 1.1, 0xb8875a, bx, BTOP - 0.03, BZ);
      for (const [dx, dz] of [[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]]) H.box(0.06, BTOP - 0.06 - FLOOR, 0.06, STEEL, bx + dx, (BTOP - 0.06 + FLOOR) / 2, BZ + dz);
      H.box(2.5, 0.04, 1.0, 0x4a4f57, bx, FLOOR + 0.25, BZ);                                    // the shelf underneath
      H.box(0.3, 0.2, 0.4, [0xd4141e, 0x2e7d46, 0x2a5bd7, 0xf2c12e][i], bx - 0.9, FLOOR + 0.37, BZ + 0.1);   // the kit's box under it
      H.block(bx, BZ, 1.35, 0.6, BTOP + 0.1);
      H.box(2.6, 1.2, 0.04, 0xd9c9a4, bx, BTOP + 0.9, BZ + 0.6);                                // pegboard
      for (let k = 0; k < 7; k++) H.box(0.04, 0.22 + (k % 3) * 0.06, 0.03, [0xd4141e, 0x2b2f36, 0xf2c12e][k % 3], bx - 1.0 + k * 0.33, BTOP + 0.85, BZ + 0.57);
      H.P(CY(0.08, 0.12, 0.12, 16), 0x2b2f36, bx + 1.0, BTOP + 0.06, BZ + 0.35); H.P(CY(0.015, 0.015, 0.5, 8), STEEL, bx + 1.0, BTOP + 0.35, BZ + 0.35);
      H.lights.push({ geo: CY(0.12, 0.08, 0.06, 16), color: 0xfff4dc, x: bx + 0.85, y: BTOP + 0.6, z: BZ + 0.2 });
      H.P(CY(0.2, 0.18, 0.06, 18), 0x1f4d7a, bx, FLOOR + 0.62, BZ - 1.0); H.P(CY(0.03, 0.03, 0.6, 10), STEEL, bx, FLOOR + 0.3, BZ - 1.0);   // a stool
      H.block(bx, BZ - 1.0, 0.22, 0.22, FLOOR + 0.65);
      sign(H.group, `${kit.name.toUpperCase()}  ·  ${kit.steps.length} STEPS`, '#17181b', '#ffffff', 2.5, 0.28, bx, BTOP + 1.65, BZ + 0.57, Math.PI, { lit: true, px: 1024 });
      // the model on the bench: the real builder made small, its materials cut by a plane that moves back step by step
      const model = new THREE.Group();
      const plane = buildLightPlane(kit.spec).group; plane.scale.setScalar(kit.scale); plane.updateMatrixWorld(true);
      const bbox = new THREE.Box3().setFromObject(plane);                                       // (in the model's frame: plane has no parent yet)
      model.add(plane); model.position.set(bx - 0.1, BTOP, BZ - 0.05); model.rotation.y = -Math.PI / 2; H.detail.add(model);    // nose west
      const clip = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      plane.traverse((m) => { if (m.isMesh) { m.material = Array.isArray(m.material) ? m.material.map((q) => { const n = q.clone(); n.clippingPlanes = [clip]; return n; }) : (() => { const n = m.material.clone(); n.clippingPlanes = [clip]; return n; })(); } });
      const bench = { i, kit, model, clip, zmin: bbox.min.z, zmax: bbox.max.z, step: 0 };
      state.benches.push(bench);
      setStep(bench, 0);
      const [ax, az] = HW(bx, BZ - 1.4);
      amenities.push({ x: ax, z: az, y: HY, r: 1.3, kind: 'modelkit', hubId: hub.id, get label() { return bench.step >= kit.steps.length ? `🛠️ Press E — start another ${kit.name}` : `🛠️ Press E — ${kit.name}: step ${bench.step + 1} of ${kit.steps.length}`; },
        use: (ctx) => buildStep(bench, ctx) });
      if (i === 1 || i === 3) person(H, bx + 0.5, FLOOR, BZ - 1.0, 0, LOOK(i * 5 + 2), 'stand', i === 3 ? 0.62 : 1);
    }

    // ================================================================ south side: the model airport and the biplane
    // the layout's own frame turned so its +x (away from the walk) is the hall's -z
    {
      const S = makeFrame(root, 0, 0, Math.PI / 2, HW, yaw, HB);
      const host = { group: S.group, P: S.P, box: S.box, block: S.block, lights: S.lights, ceil: S.ceil, glass: S.glass };
      const lay = buildPlaneLayout({ x0: WALK + 0.8, x1: WALK + 6.2, z0: 2, z1: 18 }, host);
      S.finish();
      state.layout = lay;
      for (const sp of lay.spots || []) { const [wx, wz] = S.toW(sp.x, sp.z); amenities.push({ x: wx, z: wz, y: HY, r: sp.r || 3, kind: 'modelairport', hubId: hub.id, label: sp.label, use: sp.use }); }
    }
    // the hangar bay at the far end: a red biplane at full size on the floor, chocks, a rope round it, a ladder and a toolbox
    {
      const px = 28, pz = -9.2;
      H.box(14, 0.02, 9.2, 0x8a8f96, px, FLOOR + 0.012, pz); for (let k = 0; k < 2; k++) H.box(14, 0.014, 0.12, 0xf2c12e, px, FLOOR + 0.02, pz + (k ? 4.5 : -4.5));
      const bi = buildLightPlane({ type: 'biplane', color: 0xd4141e, accent: 0xf2f2f2 });
      bi.group.position.set(px, FLOOR + 0.02, pz); bi.group.rotation.y = Math.PI / 2; H.detail.add(bi.group);
      bi.group.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      const box = new THREE.Box3().setFromObject(bi.group);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, x = px + Math.cos(a) * 5.4, z = pz + Math.sin(a) * 4.2; if (z < z0 + 0.6) continue; H.P(CY(0.035, 0.035, 0.95, 10), CHROME, x, FLOOR + 0.475, z); H.P(CY(0.16, 0.16, 0.03, 16), CHROME, x, FLOOR + 0.015, z); }
      H.block(px, pz, 5.0, 4.0, FLOOR + 1.0);
      H.box(0.6, 0.5, 0.4, 0xd4141e, px + 6.3, FLOOR + 0.25, pz + 3.4); H.block(px + 6.3, pz + 3.4, 0.35, 0.25, FLOOR + 0.6);   // toolbox
      sign(H.group, 'RED BIPLANE  ·  1:1', '#d4141e', '#ffffff', 2.2, 0.4, px - 5.9, FLOOR + 1.2, pz + 3.0, Math.PI / 2, { lit: true, px: 768 });
      const [ax, az] = HW(px - 6.2, pz + 3.0);
      amenities.push({ x: ax, z: az, y: HY, r: 2.0, kind: 'underbiplane', hubId: hub.id, label: '🛩️ A real open-cockpit biplane, 7.6 m long: walk all the way round it',
        use: (ctx) => ctx.toast('🛩️ A two-seat open-cockpit biplane with a round radial engine, about 7.6 m long with wings 9.2 m across. People learned to do loops in planes like this one!', 7000) });
      person(H, px - 3.5, FLOOR, pz + 4.6, 2.6, LOOK(3)); person(H, px + 3.0, FLOOR, pz + 4.7, -2.6, LOOK(10), 'stand', 0.6);
      void box;
    }
    // benches and planters along the walk
    for (const x of [10, 24]) for (const sz of [-1, 1]) { H.box(1.8, 0.45, 0.5, 0x8a6a48, x, FLOOR + 0.225, sz * (WALK - 0.6)); H.block(x, sz * (WALK - 0.6), 0.95, 0.3, FLOOR + 0.5); }
    person(H, 10, FLOOR + 0.45 - 0.45, -(WALK - 0.6), 0, LOOK(6), 'sit');
    if (folk.length) { const fm = new THREE.Mesh(mergeColored(folk), CHAR_MAT); fm.castShadow = true; H.detail.add(fm); }
    H.finish(); T.finish();
  }

  // reveal the model down to the plane: step 0 shows nothing, the last step all of it (from the nose back)
  function setStep(b, k) {
    b.step = k;
    const f = Math.min(1, k / b.kit.steps.length), t = b.zmax - f * (b.zmax - b.zmin + 0.02) - (k >= b.kit.steps.length ? 1 : 0);
    // the plane is set in the model's own frame: keep everything with local z >= t (in world space, through the matrix)
    b.model.updateMatrixWorld(true);
    const m = b.model.matrixWorld, n = new THREE.Vector3(0, 0, 1).transformDirection(m), p = new THREE.Vector3(0, 0, t).applyMatrix4(m);
    b.clip.setFromNormalAndCoplanarPoint(n, p);
  }
  function buildStep(b, ctx) {
    const R = typeof window !== 'undefined' && window.TCNM && window.TCNM.renderer; if (R) R.localClippingEnabled = true;
    const N = b.kit.steps.length;
    if (b.step >= N) { setStep(b, 0); ctx.toast(`🛠️ A new ${b.kit.name} kit is on the bench. Press E for step 1.`, 4000); return; }
    const k = b.step + 1; setStep(b, k);
    if (k < N) { ctx.toast(`🛠️ Step ${k} of ${N}: ${b.kit.steps[k - 1]}.`, 4000); return; }
    ctx.give(b.kit.id);
    ctx.toast(`🎉 Step ${N} of ${N}: ${b.kit.steps[N - 1]}. Your ${b.kit.name} is finished! It is in your backpack.`, 7000);
  }

  function update(dt, viewer) {
    if (!state.built) { if (viewer && Math.hypot(viewer.x - ox, viewer.z - oz) < 600) build(); return; }
    if (state.layout && state.layout.update) {
      const near = viewer && Math.hypot(viewer.x - ox, viewer.z - oz) < 120 && viewer.y < SURF + 30;
      state.layout.update(dt, near, viewer);
    }
    for (const b of state.benches) if (b.dirty) { b.dirty = false; setStep(b, b.step); }
  }
  return api;
}
