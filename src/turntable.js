// turntable.js — working turntable + 3-stall roundhouse for the Bandera
// engine terminal. Visuals + animation only; track/train logic is wired
// elsewhere against the exported API.
//
// Alignment convention: the turntable's three approach aprons point at world
// yaw angles 0 and ±FAN (0.39 rad), i.e. toward +Z when unrotated. The
// roundhouse's local origin is the FAN FOCAL POINT — call buildRoundhouse with
// the same x/z as the turntable center and yaw = 0 and the three stall
// centerlines line up exactly with the three aprons. Stall doors begin 19 m
// from the origin, rears end 37 m out.
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { taperBoxGeo, wedgeGeo } from './shapes.js';

const FAN = 0.39;          // angle between stall / apron centerlines (rad)
const STALL_FRONT = 19;    // distance from turntable center to the stall doors
const STALL_DEPTH = 18;    // each stall ~18 m deep

// palette
const STONE = 0x8d8d86, STONE_LT = 0xa3a39a, STONE_DK = 0x76766e;
const STEEL = 0x4f5258, STEEL_LT = 0x5d6066, RAIL = 0x8a8a92, TIE = 0x6e4a2f;
const WHITE = 0xe8e4d8, GLASS = 0x9fd8f0;
const BRICK = 0x9a4632, BRICK_LT = 0xb86a50, ROOF = 0x3f3f44;
const CONCRETE = 0xb5b3a8;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg);

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// --- turntable ---------------------------------------------------------------
export function buildTurntable(scene, { x, z, deckY, radius = 11 }) {
  const group = new THREE.Group();
  group.position.set(x, deckY, z);

  const halfL = radius - 0.3;          // bridge half-length (deck = radius*2 - 0.6)
  const rWall = radius + 0.55;         // pit ring wall centerline radius
  const rRing = halfL - 0.55;          // wheel ring rail radius on the pit floor
  const floorTop = -1.6;               // pit floor 1.6 m below deck level

  // --- static pit, rim, aprons (one merged mesh) ------------------------------
  const pit = [];
  // pit floor disc
  pit.push({ geo: CYL(radius + 0.3, radius + 0.3, 0.35, 14), color: STONE_DK, y: floorTop - 0.175 });
  // 14-sided ring wall + coping + wheel ring rail, built from chord boxes so
  // the inside of the pit is visible (chunky low-poly look, no backface holes)
  const SEG = 14;
  for (let k = 0; k < SEG; k++) {
    const a = (k + 0.5) * (Math.PI * 2 / SEG);
    const sa = Math.sin(a), ca = Math.cos(a);
    const chord = 2 * rWall * Math.sin(Math.PI / SEG) + 0.25;
    const rm = rWall * Math.cos(Math.PI / SEG);
    pit.push({ geo: B(0.5, 2.2, chord), color: STONE, x: rm * sa, y: -0.95, z: rm * ca, ry: a + Math.PI / 2 });
    pit.push({ geo: B(1.1, 0.22, chord + 0.1), color: STONE_LT, x: rm * sa, y: 0.16, z: rm * ca, ry: a + Math.PI / 2 });
    const chord2 = 2 * rRing * Math.sin(Math.PI / SEG) + 0.15;
    const rm2 = rRing * Math.cos(Math.PI / SEG);
    pit.push({ geo: B(0.32, 0.14, chord2), color: RAIL, x: rm2 * sa, y: floorTop + 0.07, z: rm2 * ca, ry: a + Math.PI / 2 });
  }
  // center pivot pier (bridge bottom rests at -1.18)
  pit.push({ geo: CYL(1.7, 2.0, 0.22, 12), color: STONE_DK, y: floorTop + 0.11 });
  pit.push({ geo: CYL(1.05, 1.3, 0.42, 12), color: STONE, y: -1.39 });
  // 12 short stub tick marks around the rim (offset so none land on an apron)
  for (let k = 0; k < 12; k++) {
    const a = k * (Math.PI / 6) + Math.PI / 12;
    const rt = radius + 2.0;
    pit.push({ geo: B(0.4, 0.16, 1.1), color: 0x5c4633, x: rt * Math.sin(a), y: 0.1, z: rt * Math.cos(a), ry: a });
  }
  // 3 approach aprons at 0 and ±FAN, facing the roundhouse stalls
  for (const a of [0, FAN, -FAN]) {
    const ra = radius + 2.85;
    const ax = ra * Math.sin(a), az = ra * Math.cos(a);
    pit.push({ geo: B(2.8, 0.34, 4.6), color: CONCRETE, x: ax, y: -0.33, z: az, ry: a });
    for (const side of [-0.95, 0.95]) {
      // rails 1.9 m apart, railhead flush with deckY like the bridge rails
      pit.push({ geo: B(0.18, 0.16, 4.6), color: RAIL, x: ax + side * Math.cos(a), y: -0.08, z: az - side * Math.sin(a), ry: a });
    }
  }
  group.add(staticMesh(pit));

  // --- rotating bridge ---------------------------------------------------------
  const bridge = new THREE.Group();
  const deckLen = radius * 2 - 0.6;
  const bp = [];
  bp.push({ geo: B(3.4, 0.9, deckLen), color: STEEL, y: -0.71 });                 // deck girder
  bp.push({ geo: B(0.28, 0.5, deckLen), color: STEEL_LT, x: -1.56, y: -0.12 });   // side girders
  bp.push({ geo: B(0.28, 0.5, deckLen), color: STEEL_LT, x: 1.56, y: -0.12 });
  const nTies = Math.max(7, Math.round(deckLen / 1.7));
  for (let i = 0; i < nTies; i++) {
    const tz = -deckLen / 2 + 0.9 + i * ((deckLen - 1.8) / (nTies - 1));
    bp.push({ geo: B(2.6, 0.1, 0.42), color: TIE, y: -0.21, z: tz });
  }
  // two rails, 1.9 m gauge, railhead at deckY (local y 0)
  bp.push({ geo: B(0.18, 0.16, deckLen - 0.2), color: RAIL, x: -0.95, y: -0.08 });
  bp.push({ geo: B(0.18, 0.16, deckLen - 0.2), color: RAIL, x: 0.95, y: -0.08 });
  // end frames + wheels riding the pit ring rail
  for (const e of [-1, 1]) {
    bp.push({ geo: B(1.6, 0.5, 1.0), color: STEEL, y: -1.15, z: e * (halfL - 0.55) });
    for (const wx of [-0.45, 0.45]) {
      bp.push({ geo: CYL(0.5, 0.5, 0.3, 10), color: 0x2c2c30, x: wx, y: -0.96, z: e * rRing, rx: Math.PI / 2 });
    }
  }
  // handrails along both deck edges
  const postN = Math.max(6, Math.round(deckLen / 2.1));
  for (let i = 0; i <= postN; i++) {
    const pz = -deckLen / 2 + 0.2 + i * ((deckLen - 0.4) / postN);
    for (const px of [-1.62, 1.62]) bp.push({ geo: B(0.07, 1.0, 0.07), color: WHITE, x: px, y: 0.24, z: pz });
  }
  for (const px of [-1.62, 1.62]) {
    bp.push({ geo: B(0.06, 0.07, deckLen - 0.3), color: WHITE, x: px, y: 0.7 });
    bp.push({ geo: B(0.05, 0.06, deckLen - 0.3), color: WHITE, x: px, y: 0.32 });
  }
  // operator hut on a little side platform, striped roof
  const hutX = 2.62, hutZ = halfL - 2.4;
  bp.push({ geo: B(2.0, 0.22, 2.4), color: STEEL_LT, x: hutX, y: -0.37, z: hutZ });
  bp.push({ geo: B(0.16, 1.3, 0.16), color: STEEL, x: 2.3, y: -0.95, z: hutZ - 0.7, rz: 0.6 });
  bp.push({ geo: B(0.16, 1.3, 0.16), color: STEEL, x: 2.3, y: -0.95, z: hutZ + 0.7, rz: 0.6 });
  bp.push({ geo: B(1.9, 2.0, 2.0), color: 0xd8c9a8, x: hutX, y: 0.74, z: hutZ });
  bp.push({ geo: B(2.0, 0.6, 2.1), color: GLASS, x: hutX, y: 1.15, z: hutZ });    // window band
  bp.push({ geo: B(0.12, 1.5, 0.7), color: 0x5b4632, x: hutX - 0.95, y: 0.49, z: hutZ }); // door faces the deck
  for (let i = 0; i < 5; i++) {
    const col = i % 2 === 0 ? 0xc94f3f : 0xf2e9d8;
    bp.push({ geo: B(2.3, 0.14, 0.5), color: col, x: hutX, y: 1.84, z: hutZ - 1.0 + i * 0.5 });
  }
  bp.push({ geo: B(0.2, 0.24, 0.2), color: 0xc94f3f, x: hutX, y: 2.0, z: hutZ }); // finial
  bridge.add(staticMesh(bp));
  group.add(bridge);
  scene.add(group);

  // player collision — static approximation: whole pit walkable at deck level,
  // hut solid at its initial (angle 0) spot
  addWalkable(x, z, 0, radius + 0.4, radius + 0.4, deckY);
  addBlocker(x + hutX, z + hutZ, 0, 1.1, 1.15, deckY + 2.1);

  // --- spin animation ----------------------------------------------------------
  const spin = { active: false, from: 0, to: 0, t: 0, dur: 1 };
  const api = {
    group,
    angle: 0,
    setAngle(a) {
      spin.active = false;
      api.angle = a;
      bridge.rotation.y = a;
    },
    spinBy(rad, seconds) {
      if (!rad) return;
      spin.from = api.angle;
      spin.to = api.angle + rad;
      spin.dur = Math.max(0.05, seconds != null ? seconds : Math.max(1.2, Math.abs(rad) / 0.3));
      spin.t = 0;
      spin.active = true;
    },
    isSpinning() { return spin.active; },
    update(dt) {
      if (!spin.active || !(dt > 0)) return;
      spin.t += dt;
      const k = clamp(spin.t / spin.dur, 0, 1);
      const e = k * k * (3 - 2 * k); // ease in-out
      api.angle = spin.from + (spin.to - spin.from) * e;
      bridge.rotation.y = api.angle;
      if (k >= 1) spin.active = false;
    },
    deckY, x, z, radius,
  };
  return api;
}

// --- roundhouse ----------------------------------------------------------------
export function buildRoundhouse(scene, { x, z, yaw }) {
  const group = new THREE.Group();
  const cw = Math.cos(yaw), sw = Math.sin(yaw);
  const F = STALL_FRONT, R = STALL_FRONT + STALL_DEPTH;
  const midR = (F + R) / 2;
  // sit the whole building on the terrain under the middle stall
  const baseY = heightAt(x + midR * sw, z + midR * cw);
  group.position.set(x, baseY, z);
  group.rotation.y = yaw;
  const toWorld = (lx, lz) => [x + lx * cw + lz * sw, z - lx * sw + lz * cw];

  const stallAngles = [-FAN, 0, FAN];
  const frontW = 2 * F * Math.sin(FAN / 2);  // ~7.4 m wide doors end
  const rearW = 2 * R * Math.sin(FAN / 2);   // ~14.3 m at the rear
  const doorW = 4.4;
  const pierW = (frontW - doorW) / 2;
  const slope = Math.atan(1 / STALL_DEPTH);  // roof drops 1 m front→rear
  const roofPlaneY = (r) => 6.175 + (midR - r) / STALL_DEPTH;          // slab center plane
  const roofTopY = (r) => roofPlaneY(r) + 0.175;

  // trapezoid slabs (roof + floor pad), pre-rotated flat with the wide end at
  // the rear (+Z); shared geos are cloned per part by mergeParts
  const roofSlab = taperBoxGeo(frontW - 0.35, 0.35, rearW - 0.1, 0.35, STALL_DEPTH + 1.5);
  roofSlab.rotateX(Math.PI / 2 + slope);
  const padGeo = taperBoxGeo(frontW - 0.3, 0.26, rearW - 0.4, 0.26, STALL_DEPTH - 0.4);
  padGeo.rotateX(Math.PI / 2);

  const parts = [];
  // four shared radial side walls with sloped wedge tops (front 6.5 m → rear 5.5 m)
  for (const b of [-1.5 * FAN, -0.5 * FAN, 0.5 * FAN, 1.5 * FAN]) {
    const sb = Math.sin(b), cb = Math.cos(b);
    parts.push({ geo: B(0.45, 6.0, STALL_DEPTH), color: BRICK, x: midR * sb, y: 2.5, z: midR * cb, ry: b });
    parts.push({ geo: wedgeGeo(0.45, 1.0, STALL_DEPTH), color: BRICK, x: midR * sb, y: 6.0, z: midR * cb, ry: b });
    if (Math.abs(b) > FAN) { // window band on the two outer walls
      parts.push({ geo: B(0.55, 1.15, STALL_DEPTH - 6), color: GLASS, x: midR * sb, y: 4.1, z: midR * cb, ry: b });
    }
  }

  for (let i = 0; i < 3; i++) {
    const a = stallAngles[i];
    const sa = Math.sin(a), ca = Math.cos(a);
    // point at radius r from the focal point, lateral offset across the stall
    const at = (r, off) => ({ x: r * sa + off * ca, z: r * ca - off * sa });

    const pc = at(midR, 0);
    parts.push({ geo: padGeo, color: CONCRETE, x: pc.x, y: 0.05, z: pc.z, ry: a });      // concrete floor
    parts.push({ geo: roofSlab, color: ROOF, x: pc.x, y: 6.175, z: pc.z, ry: a });       // dark fan roof

    // back wall + rear window band
    const pb = at(R - 0.25, 0);
    parts.push({ geo: B(rearW - 0.2, 6.0, 0.5), color: BRICK, x: pb.x, y: 2.5, z: pb.z, ry: a });
    parts.push({ geo: B(rearW - 4.5, 1.15, 0.6), color: GLASS, x: pb.x, y: 3.9, z: pb.z, ry: a });

    // front wall: two piers beside a big open arched doorway + header
    const rf = F + 0.25;
    for (const sgn of [-1, 1]) {
      const pp = at(rf, sgn * (doorW / 2 + pierW / 2));
      parts.push({ geo: B(pierW, 7.0, 0.5), color: BRICK, x: pp.x, y: 3.0, z: pp.z, ry: a });
    }
    const ph = at(rf, 0);
    parts.push({ geo: B(doorW + 0.3, 1.9, 0.5), color: BRICK, x: ph.x, y: 5.55, z: ph.z, ry: a });
    // light-brick arch trim over the opening (6 angled segments)
    for (let kSeg = 0; kSeg < 6; kSeg++) {
      const phi = 0.35 + (kSeg / 5) * (Math.PI - 0.7);
      const u = 2.35 * Math.cos(phi), v = 3.85 + 2.35 * Math.sin(phi);
      const pa = at(rf - 0.32, u);
      parts.push({ geo: B(1.05, 0.42, 0.22), color: BRICK_LT, x: pa.x, y: v, z: pa.z, ry: a, rz: phi - Math.PI / 2 });
    }

    // smoke jacks on the roof
    for (const rj of [F + 5, F + 12.5]) {
      const pj = at(rj, 0);
      const top = roofTopY(rj);
      parts.push({ geo: CYL(0.26, 0.3, 1.5, 8), color: 0x2c2c30, x: pj.x, y: top + 0.55, z: pj.z });
      parts.push({ geo: CYL(0.45, 0.45, 0.14, 8), color: 0x1f1f23, x: pj.x, y: top + 1.32, z: pj.z });
    }

    // inspection pit hint in the middle stall
    if (i === 1) {
      const pp = at(midR, 0);
      parts.push({ geo: B(1.5, 0.24, 8.5), color: 0x232327, x: pp.x, y: 0.12, z: pp.z, ry: a });
      for (const so of [-0.95, 0.95]) {
        const pe = at(midR, so);
        parts.push({ geo: B(0.2, 0.3, 8.9), color: 0x8f8f88, x: pe.x, y: 0.15, z: pe.z, ry: a });
      }
    }
  }
  group.add(staticMesh(parts));
  scene.add(group);
  roofSlab.dispose();
  padGeo.dispose();

  // Expose the world-space geometry of each stall centerline so other systems
  // (the railway museum) can park static exhibits down the middle of a stall,
  // poking out the door, without re-deriving the fan math. `door` is the front
  // (open) end, `rear` the back wall; `heading` is the yaw of a loco facing OUT.
  const stalls = stallAngles.map((a) => {
    const sa = Math.sin(a), ca = Math.cos(a);
    const w = (r) => { const [wx, wz] = toWorld(r * sa, r * ca); return { x: wx, z: wz }; };
    const door = w(F), mid = w(midR), rear = w(R);
    return { angle: a, door, mid, rear, heading: Math.atan2(door.x - rear.x, door.z - rear.z) };
  });

  // --- collision: WALLS only, door openings stay walkable -----------------------
  for (const b of [-1.5 * FAN, -0.5 * FAN, 0.5 * FAN, 1.5 * FAN]) {
    const [wx, wz] = toWorld(midR * Math.sin(b), midR * Math.cos(b));
    addBlocker(wx, wz, yaw + b, 0.35, STALL_DEPTH / 2 + 0.2, baseY + 6.5);
  }
  for (const a of stallAngles) {
    const sa = Math.sin(a), ca = Math.cos(a);
    // back wall
    {
      const r = R - 0.25;
      const [wx, wz] = toWorld(r * sa, r * ca);
      addBlocker(wx, wz, yaw + a, rearW / 2, 0.35, baseY + 5.5);
    }
    // the two door piers
    for (const sgn of [-1, 1]) {
      const off = sgn * (doorW / 2 + pierW / 2);
      const lx = (F + 0.25) * sa + off * ca, lz = (F + 0.25) * ca - off * sa;
      const [wx, wz] = toWorld(lx, lz);
      addBlocker(wx, wz, yaw + a, pierW / 2 + 0.1, 0.35, baseY + 6.5);
    }
  }

  return { group, baseY, focal: { x, z }, yaw, F, R, midR, stalls };
}
