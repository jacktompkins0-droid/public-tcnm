// wildlife.js — living animals around the TCNM world.
//
// Northwoods: deer/elk that graze beside the rails and bolt across when a train
// rolls up. Everywhere else: rabbits, foxes, coyotes, bears, sheep, horses,
// prairie dogs, and circling birds — all chunky boxy meshes (no skeletons),
// simple graze/wander/hop state machines, zero per-frame allocations.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// yaw that points local +X along world (dx, dz)
function faceYaw(dx, dz) { return Math.atan2(-dz, dx); }

// ============================== MESH BUILDERS ===============================

function deerMesh(s, antlers) {
  const BODY = 0x6f4a2c, DARK = 0x553820, ANT = 0xd9c39a;
  const parts = [
    { geo: B(1.7 * s, 0.85 * s, 0.7 * s), color: BODY, y: 1.25 * s },
    { geo: B(0.3 * s, 0.95 * s, 0.3 * s), color: BODY, x: 0.85 * s, y: 1.85 * s, rz: -0.45 },
    { geo: B(0.62 * s, 0.4 * s, 0.36 * s), color: BODY, x: 1.18 * s, y: 2.3 * s },
    { geo: B(0.28 * s, 0.22 * s, 0.24 * s), color: DARK, x: 1.5 * s, y: 2.22 * s },
    { geo: B(0.05 * s, 0.3 * s, 0.16 * s), color: BODY, x: 1.05 * s, y: 2.55 * s, z: 0.18 * s, rz: 0.4 },
    { geo: B(0.05 * s, 0.3 * s, 0.16 * s), color: BODY, x: 1.05 * s, y: 2.55 * s, z: -0.18 * s, rz: 0.4 },
    { geo: B(0.14 * s, 0.3 * s, 0.14 * s), color: DARK, x: -0.92 * s, y: 1.5 * s, rz: 0.5 },
  ];
  for (const [lx, lz] of [[0.62, 0.24], [0.62, -0.24], [-0.62, 0.24], [-0.62, -0.24]]) {
    parts.push({ geo: B(0.16 * s, 0.95 * s, 0.16 * s), color: DARK, x: lx * s, y: 0.45 * s, z: lz * s });
  }
  if (antlers) {
    for (const sgn of [1, -1]) {
      parts.push(
        { geo: B(0.06 * s, 0.72 * s, 0.06 * s), color: ANT, x: 1.0 * s, y: 2.85 * s, z: 0.18 * s * sgn, rz: 0.55 },
        { geo: B(0.05 * s, 0.4 * s, 0.05 * s), color: ANT, x: 1.14 * s, y: 3.05 * s, z: 0.26 * s * sgn, rz: -0.5 },
        { geo: B(0.05 * s, 0.34 * s, 0.05 * s), color: ANT, x: 0.88 * s, y: 3.05 * s, z: 0.2 * s * sgn, rz: 1.0 },
      );
    }
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function rabbitMesh(s = 1) {
  const FUR = 0xc9b89a, EAR = 0xd4c4a8, PINK = 0xe8a0a8;
  const parts = [
    { geo: B(0.55 * s, 0.4 * s, 0.38 * s), color: FUR, y: 0.45 * s },
    { geo: B(0.32 * s, 0.28 * s, 0.3 * s), color: FUR, x: 0.32 * s, y: 0.55 * s },
    { geo: B(0.12 * s, 0.4 * s, 0.1 * s), color: EAR, x: 0.28 * s, y: 0.9 * s, z: 0.1 * s, rz: 0.15 },
    { geo: B(0.12 * s, 0.4 * s, 0.1 * s), color: EAR, x: 0.28 * s, y: 0.9 * s, z: -0.1 * s, rz: 0.15 },
    { geo: B(0.06 * s, 0.28 * s, 0.05 * s), color: PINK, x: 0.28 * s, y: 0.88 * s, z: 0.1 * s, rz: 0.15 },
    { geo: B(0.06 * s, 0.28 * s, 0.05 * s), color: PINK, x: 0.28 * s, y: 0.88 * s, z: -0.1 * s, rz: 0.15 },
    { geo: B(0.18 * s, 0.18 * s, 0.18 * s), color: FUR, x: -0.3 * s, y: 0.45 * s }, // fluff tail
  ];
  for (const [lx, lz] of [[0.15, 0.12], [0.15, -0.12], [-0.15, 0.12], [-0.15, -0.12]]) {
    parts.push({ geo: B(0.1 * s, 0.28 * s, 0.1 * s), color: FUR, x: lx * s, y: 0.14 * s, z: lz * s });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function foxMesh(s = 1) {
  const FUR = 0xd4682a, WHITE = 0xf0e8dc, DARK = 0x2a2420;
  const parts = [
    { geo: B(1.1 * s, 0.5 * s, 0.45 * s), color: FUR, y: 0.7 * s },
    { geo: B(0.4 * s, 0.35 * s, 0.35 * s), color: FUR, x: 0.65 * s, y: 0.85 * s },
    { geo: B(0.22 * s, 0.18 * s, 0.22 * s), color: WHITE, x: 0.88 * s, y: 0.75 * s },
    { geo: B(0.08 * s, 0.22 * s, 0.12 * s), color: FUR, x: 0.55 * s, y: 1.15 * s, z: 0.12 * s, rz: 0.3 },
    { geo: B(0.08 * s, 0.22 * s, 0.12 * s), color: FUR, x: 0.55 * s, y: 1.15 * s, z: -0.12 * s, rz: 0.3 },
    { geo: B(0.55 * s, 0.28 * s, 0.18 * s), color: FUR, x: -0.7 * s, y: 0.85 * s, rz: 0.35 }, // bushy tail
    { geo: B(0.18 * s, 0.18 * s, 0.18 * s), color: WHITE, x: -0.95 * s, y: 0.95 * s },
  ];
  for (const [lx, lz] of [[0.35, 0.14], [0.35, -0.14], [-0.3, 0.14], [-0.3, -0.14]]) {
    parts.push({ geo: B(0.12 * s, 0.55 * s, 0.12 * s), color: DARK, x: lx * s, y: 0.28 * s, z: lz * s });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function coyoteMesh(s = 1) {
  // lankier desert cousin of the fox
  const FUR = 0xb8956a, DARK = 0x4a3a28, EAR = 0x9a7a52;
  const parts = [
    { geo: B(1.25 * s, 0.55 * s, 0.48 * s), color: FUR, y: 0.85 * s },
    { geo: B(0.42 * s, 0.38 * s, 0.36 * s), color: FUR, x: 0.72 * s, y: 1.05 * s },
    { geo: B(0.24 * s, 0.2 * s, 0.24 * s), color: DARK, x: 0.98 * s, y: 0.95 * s },
    { geo: B(0.1 * s, 0.28 * s, 0.14 * s), color: EAR, x: 0.62 * s, y: 1.4 * s, z: 0.12 * s, rz: 0.25 },
    { geo: B(0.1 * s, 0.28 * s, 0.14 * s), color: EAR, x: 0.62 * s, y: 1.4 * s, z: -0.12 * s, rz: 0.25 },
    { geo: B(0.5 * s, 0.22 * s, 0.16 * s), color: FUR, x: -0.75 * s, y: 0.95 * s, rz: 0.4 },
  ];
  for (const [lx, lz] of [[0.4, 0.15], [0.4, -0.15], [-0.35, 0.15], [-0.35, -0.15]]) {
    parts.push({ geo: B(0.12 * s, 0.7 * s, 0.12 * s), color: DARK, x: lx * s, y: 0.35 * s, z: lz * s });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function bearMesh(s = 1) {
  const FUR = 0x3a2a1c, NOSE = 0x1a1410;
  const parts = [
    { geo: B(1.8 * s, 1.1 * s, 1.0 * s), color: FUR, y: 1.1 * s },
    { geo: B(0.7 * s, 0.65 * s, 0.7 * s), color: FUR, x: 1.05 * s, y: 1.35 * s },
    { geo: B(0.35 * s, 0.28 * s, 0.4 * s), color: NOSE, x: 1.45 * s, y: 1.2 * s },
    { geo: B(0.22 * s, 0.22 * s, 0.12 * s), color: FUR, x: 0.95 * s, y: 1.8 * s, z: 0.28 * s },
    { geo: B(0.22 * s, 0.22 * s, 0.12 * s), color: FUR, x: 0.95 * s, y: 1.8 * s, z: -0.28 * s },
    { geo: B(0.25 * s, 0.35 * s, 0.25 * s), color: FUR, x: -0.95 * s, y: 1.2 * s },
  ];
  for (const [lx, lz] of [[0.55, 0.32], [0.55, -0.32], [-0.55, 0.32], [-0.55, -0.32]]) {
    parts.push({ geo: B(0.28 * s, 0.85 * s, 0.28 * s), color: FUR, x: lx * s, y: 0.42 * s, z: lz * s });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function sheepMesh(s = 1) {
  const WOOL = 0xf2efe6, FACE = 0x2a2420, LEG = 0x1a1814;
  const parts = [
    { geo: B(1.2 * s, 0.9 * s, 0.85 * s), color: WOOL, y: 1.0 * s },
    { geo: B(0.45 * s, 0.4 * s, 0.4 * s), color: FACE, x: 0.75 * s, y: 1.05 * s },
    { geo: B(0.12 * s, 0.18 * s, 0.1 * s), color: FACE, x: 0.7 * s, y: 1.35 * s, z: 0.14 * s },
    { geo: B(0.12 * s, 0.18 * s, 0.1 * s), color: FACE, x: 0.7 * s, y: 1.35 * s, z: -0.14 * s },
  ];
  for (const [lx, lz] of [[0.4, 0.28], [0.4, -0.28], [-0.4, 0.28], [-0.4, -0.28]]) {
    parts.push({ geo: B(0.16 * s, 0.7 * s, 0.16 * s), color: LEG, x: lx * s, y: 0.35 * s, z: lz * s });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function horseMesh(s = 1, color = 0x6e4628) {
  const DARK = 0x2a2018, MANE = 0x1a1410;
  const parts = [
    { geo: B(1.9 * s, 1.0 * s, 0.7 * s), color, y: 1.55 * s },
    { geo: B(0.45 * s, 0.9 * s, 0.4 * s), color, x: 1.0 * s, y: 2.0 * s, rz: -0.35 },
    { geo: B(0.55 * s, 0.4 * s, 0.4 * s), color, x: 1.4 * s, y: 2.35 * s },
    { geo: B(0.3 * s, 0.22 * s, 0.28 * s), color: DARK, x: 1.7 * s, y: 2.25 * s },
    { geo: B(0.2 * s, 0.55 * s, 0.12 * s), color: MANE, x: 0.85 * s, y: 2.35 * s },
    { geo: B(0.12 * s, 0.7 * s, 0.12 * s), color: MANE, x: -1.0 * s, y: 1.7 * s, rz: 0.4 },
  ];
  for (const [lx, lz] of [[0.65, 0.22], [0.65, -0.22], [-0.65, 0.22], [-0.65, -0.22]]) {
    parts.push({ geo: B(0.18 * s, 1.2 * s, 0.18 * s), color: DARK, x: lx * s, y: 0.6 * s, z: lz * s });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function prairieDogMesh(s = 1) {
  const FUR = 0xb88850, BELLY = 0xd4b890;
  const parts = [
    { geo: B(0.4 * s, 0.55 * s, 0.4 * s), color: FUR, y: 0.55 * s },
    { geo: B(0.35 * s, 0.32 * s, 0.35 * s), color: FUR, y: 1.0 * s },
    { geo: B(0.22 * s, 0.18 * s, 0.22 * s), color: BELLY, y: 0.9 * s, z: 0.12 * s },
    { geo: B(0.08 * s, 0.16 * s, 0.08 * s), color: FUR, x: 0.1 * s, y: 1.25 * s, z: 0.08 * s },
    { geo: B(0.08 * s, 0.16 * s, 0.08 * s), color: FUR, x: -0.1 * s, y: 1.25 * s, z: 0.08 * s },
  ];
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function birdMesh(color = 0x3a3a40) {
  const parts = [
    { geo: B(0.18, 0.14, 0.4), color, y: 0.05 },
    { geo: B(0.12, 0.1, 0.12), color, y: 0.08, z: 0.22 },
    { geo: B(0.05, 0.04, 0.1), color: 0xe8932c, z: 0.32 },
    { geo: B(0.55, 0.04, 0.2), color, x: -0.32, y: 0.1, rz: 0.28 },
    { geo: B(0.55, 0.04, 0.2), color, x: 0.32, y: 0.1, rz: -0.28 },
  ];
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.rotation.order = 'YXZ';
  return m;
}

// ============================== SPAWN HELPERS ===============================

function makeWanderer(scene, mesh, hx, hz, opts = {}) {
  const group = new THREE.Group();
  group.add(mesh);
  scene.add(group);
  const radius = opts.radius ?? 18;
  const speed = opts.speed ?? 1.4;
  const hopAmp = opts.hopAmp ?? 0.12;
  const hopRate = opts.hopRate ?? 2.2;
  const faceHome = opts.faceHome ?? false;
  const ang = Math.random() * Math.PI * 2;
  const a = {
    group, mesh,
    hx, hz,
    x: hx + Math.cos(ang) * radius * 0.4,
    z: hz + Math.sin(ang) * radius * 0.4,
    radius, speed, hopAmp, hopRate,
    state: 'idle',
    timer: 1 + Math.random() * 6,
    tx: 0, tz: 0,
    bob: Math.random() * 10,
    yaw: Math.random() * Math.PI * 2,
    pitch: 0,
    hop: 0,
    faceHome,
  };
  a.group.position.set(a.x, heightAt(a.x, a.z), a.z);
  a.group.rotation.y = a.yaw;
  return a;
}

function updateWanderer(a, dt) {
  a.bob += dt;
  a.timer -= dt;
  if (a.state === 'idle') {
    a.hop = Math.abs(Math.sin(a.bob * 1.4)) * a.hopAmp * 0.35;
    a.pitch = -0.08 + Math.sin(a.bob * 0.5) * 0.04;
    if (a.timer <= 0) {
      a.state = 'walk';
      const ang = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * a.radius;
      a.tx = a.hx + Math.cos(ang) * r;
      a.tz = a.hz + Math.sin(ang) * r;
      a.timer = 2 + Math.random() * 5;
      a.yaw = faceYaw(a.tx - a.x, a.tz - a.z);
    }
  } else {
    const dx = a.tx - a.x, dz = a.tz - a.z;
    const dist = Math.hypot(dx, dz) || 1;
    const step = a.speed * dt;
    if (dist <= step || a.timer <= 0) {
      a.x = a.tx; a.z = a.tz;
      a.state = 'idle';
      a.timer = 2 + Math.random() * 8;
      a.hop = 0;
      a.pitch = -0.06;
    } else {
      a.x += (dx / dist) * step;
      a.z += (dz / dist) * step;
      a.yaw = faceYaw(dx, dz);
      a.hop = Math.abs(Math.sin(a.bob * a.hopRate)) * a.hopAmp;
      a.pitch = Math.sin(a.bob * a.hopRate) * 0.12;
    }
  }
  a.group.position.set(a.x, heightAt(a.x, a.z), a.z);
  a.group.rotation.y = a.yaw;
  a.mesh.position.y = a.hop;
  a.mesh.rotation.z = a.pitch;
}

// ============================== BUILD =======================================

export function buildWildlife(scene, table) {
  const L = table.L;
  const _pos = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _w = { x: 0, z: 0 };

  // ---------- Northwoods rail-crossing deer (more herds than before) ----------
  const ZONES = [
    { frac: 0.06, deer: [{ s: 1.25, antlers: true }, { s: 1.0, antlers: false }] },
    { frac: 0.16, deer: [{ s: 1.1, antlers: false }, { s: 0.9, antlers: false }, { s: 1.2, antlers: true }] },
    { frac: 0.28, deer: [{ s: 1.3, antlers: true }, { s: 1.05, antlers: false }, { s: 0.85, antlers: false }] },
    { frac: 0.42, deer: [{ s: 1.15, antlers: false }, { s: 1.0, antlers: false }] },
    { frac: 0.55, deer: [{ s: 1.35, antlers: true }, { s: 1.1, antlers: false }, { s: 0.95, antlers: false }] },
    { frac: 0.68, deer: [{ s: 1.15, antlers: false }, { s: 1.25, antlers: true }] },
    { frac: 0.80, deer: [{ s: 1.0, antlers: false }, { s: 0.9, antlers: false }, { s: 1.15, antlers: true }] },
    { frac: 0.92, deer: [{ s: 1.1, antlers: false }, { s: 0.95, antlers: false }] },
  ];

  const herd = [];
  ZONES.forEach((zone) => {
    const s0 = zone.frac * L;
    table.posAt(s0, _pos);
    table.tanAt(s0, _tan);
    const tl = Math.hypot(_tan.x, _tan.z) || 1;
    const ax = _tan.x / tl, az = _tan.z / tl;
    const px = az, pz = -ax;
    const cx = _pos.x, cz = _pos.z;
    const n = zone.deer.length;
    zone.deer.forEach((d, di) => {
      const mesh = deerMesh(d.s, d.antlers);
      const group = new THREE.Group();
      group.add(mesh);
      scene.add(group);
      const side = di % 2 === 0 ? 1 : -1;
      const graze = 8 + Math.random() * 5;
      herd.push({
        group, mesh, cx, cz, ax, az, px, pz,
        along: (di - (n - 1) / 2) * 5.5 + (Math.random() - 0.5) * 2.5,
        graze, side,
        state: 'graze',
        timer: 2 + Math.random() * 12,
        prog: 0, speed: 0, startled: false, cool: 0,
        bob: Math.random() * 6,
        yaw: faceYaw(px * side, pz * side),
      });
    });
  });

  function worldOf(d, lat, out) {
    out.x = d.cx + d.ax * d.along + d.px * lat;
    out.z = d.cz + d.az * d.along + d.pz * lat;
  }

  function updateDeer(dt, locos, cull, px, pz, r2) {
    for (const d of herd) {
      if (cull) {
        const dx = d.cx - px, dz = d.cz - pz;
        if (dx * dx + dz * dz > r2) continue;
      }
      d.bob += dt;
      if (d.cool > 0) d.cool -= dt;
      let lat, hop = 0, pitch;

      if (d.state === 'graze') {
        lat = d.side * d.graze;
        hop = Math.abs(Math.sin(d.bob * 1.8)) * 0.03;
        pitch = -0.12 + Math.sin(d.bob * 0.6) * 0.05;
        d.timer -= dt;

        let startled = false;
        if (d.cool <= 0 && locos) {
          worldOf(d, lat, _w);
          for (const tr of locos) {
            if (Math.abs(tr.v) < 1) continue;
            const lp = tr.loco.group.position;
            const dd = (lp.x - _w.x) ** 2 + (lp.z - _w.z) ** 2;
            if (dd < 44 * 44) { startled = true; break; }
          }
        }
        if (d.timer <= 0 || startled) {
          d.state = 'cross';
          d.prog = 0;
          d.startled = startled;
          d.speed = startled ? 8.5 + Math.random() * 2.5 : 3.2 + Math.random() * 1.4;
          d.yaw = faceYaw(d.px * -d.side, d.pz * -d.side);
          d.cool = 7;
        }
      } else {
        const span = d.graze * 2;
        d.prog += (d.speed * dt) / span;
        const hops = d.startled ? 4 : 3;
        const bh = d.startled ? 0.6 : 0.42;
        if (d.prog >= 1) {
          d.prog = 1;
          d.side = -d.side;
          d.state = 'graze';
          d.timer = 7 + Math.random() * 12;
          lat = d.side * d.graze;
          pitch = -0.1;
        } else {
          lat = d.side * d.graze * (1 - 2 * d.prog);
          hop = Math.abs(Math.sin(d.prog * Math.PI * hops)) * bh;
          pitch = Math.sin(d.prog * Math.PI * hops) * 0.2;
        }
      }

      worldOf(d, lat, _w);
      d.group.position.set(_w.x, heightAt(_w.x, _w.z), _w.z);
      d.group.rotation.y = d.yaw;
      d.mesh.position.y = hop;
      d.mesh.rotation.z = pitch;
    }
  }

  // ---------- wanderers across the map ----------
  const wanderers = [];

  // Hill Country deer (San Antonio / Wimberley foothills)
  for (const [hx, hz, ant] of [
    [280, 1180, true], [340, 1220, false], [220, 1260, false],
    [400, 1140, false], [180, 1100, true], [90, 1320, false],
    [-40, 1400, true], [50, 1480, false],
  ]) {
    wanderers.push(makeWanderer(scene, deerMesh(ant ? 1.15 : 0.95, ant), hx, hz, {
      radius: 22, speed: 1.6, hopAmp: 0.18, hopRate: 2.4,
    }));
  }

  // Texas plains rabbits near Bandera / farm country
  for (const [hx, hz] of [
    [1500, -200], [1580, -280], [1420, -100], [1700, -180],
    [1250, -400], [1100, -250], [1350, -50], [1600, -350],
    [1480, 50], [1720, -80], [1380, -420], [1550, -500],
  ]) {
    wanderers.push(makeWanderer(scene, rabbitMesh(0.9 + Math.random() * 0.25), hx, hz, {
      radius: 14, speed: 2.4, hopAmp: 0.35, hopRate: 4.5,
    }));
  }

  // Desert foxes & coyotes (New Mexico high desert strip)
  for (const [hx, hz] of [
    [80, -200], [-120, -100], [200, 100], [-50, 250],
    [350, -180], [-200, 50], [100, 400], [-300, -50],
  ]) {
    wanderers.push(makeWanderer(scene, foxMesh(0.95 + Math.random() * 0.2), hx, hz, {
      radius: 28, speed: 2.0, hopAmp: 0.1, hopRate: 2.8,
    }));
  }
  for (const [hx, hz] of [
    [-100, 500], [150, 600], [-250, 350], [50, 750],
    [-400, 200], [250, 300], [-150, 800], [0, 200],
  ]) {
    wanderers.push(makeWanderer(scene, coyoteMesh(1.0 + Math.random() * 0.15), hx, hz, {
      radius: 32, speed: 2.2, hopAmp: 0.12, hopRate: 2.6,
    }));
  }

  // Northwoods bears (away from the rail a bit)
  for (const [hx, hz] of [
    [-200, -1200], [80, -1100], [-450, -1050], [-80, -1350],
    [120, -980], [-300, -1400],
  ]) {
    wanderers.push(makeWanderer(scene, bearMesh(1.05 + Math.random() * 0.2), hx, hz, {
      radius: 20, speed: 0.9, hopAmp: 0.08, hopRate: 1.6,
    }));
  }

  // More free-ranging deer in the northwoods lakes area
  for (const [hx, hz, ant] of [
    [-100, -1000, true], [40, -1080, false], [-350, -1120, false],
    [100, -1200, true], [-250, -950, false], [-50, -1300, false],
    [150, -1050, false], [-180, -1150, true],
  ]) {
    wanderers.push(makeWanderer(scene, deerMesh(ant ? 1.2 : 1.0, ant), hx, hz, {
      radius: 24, speed: 1.5, hopAmp: 0.16, hopRate: 2.3,
    }));
  }

  // Hill Country sheep flocks
  for (const [hx, hz] of [
    [60, 1050], [120, 1080], [40, 1120], [90, 1000],
    [-20, 1150], [150, 1020], [200, 1100], [30, 1200],
    [180, 980], [-60, 1080],
  ]) {
    wanderers.push(makeWanderer(scene, sheepMesh(0.9 + Math.random() * 0.2), hx, hz, {
      radius: 16, speed: 1.1, hopAmp: 0.08, hopRate: 1.8,
    }));
  }

  // Horses on Texas plains near Bandera / ranch country
  const horseColors = [0x6e4628, 0x2a2018, 0xc9a06a, 0x4a3020, 0x8a6a48];
  for (let i = 0; i < 10; i++) {
    const hx = 1450 + (Math.random() - 0.5) * 280;
    const hz = -300 + (Math.random() - 0.5) * 220;
    wanderers.push(makeWanderer(scene, horseMesh(1.0 + Math.random() * 0.15, horseColors[i % horseColors.length]), hx, hz, {
      radius: 30, speed: 2.6, hopAmp: 0.14, hopRate: 2.5,
    }));
  }

  // Prairie dogs near Cactus Flats / desert edge
  for (const [hx, hz] of [
    [300, -250], [250, -300], [350, -200], [280, -180],
    [320, -320], [220, -220], [380, -260], [260, -280],
    [340, -150], [200, -270],
  ]) {
    wanderers.push(makeWanderer(scene, prairieDogMesh(0.85 + Math.random() * 0.25), hx, hz, {
      radius: 8, speed: 1.3, hopAmp: 0.2, hopRate: 3.5,
    }));
  }

  // Aspen foothills deer
  for (const [hx, hz, ant] of [
    [-1100, 1250, true], [-1300, 1320, false], [-1200, 1450, false],
    [-1050, 1380, true], [-1400, 1280, false], [-1150, 1500, false],
  ]) {
    wanderers.push(makeWanderer(scene, deerMesh(ant ? 1.15 : 0.95, ant), hx, hz, {
      radius: 20, speed: 1.5, hopAmp: 0.15, hopRate: 2.2,
    }));
  }

  // ---------- circling birds (multiple flocks) ----------
  const flocks = [];
  const flockDefs = [
    // northwoods
    { cx: -80, cz: -1100, h: 18, n: 8, colors: [0x2a2a30, 0x3a3a40, 0x1a1a20] },
    // Bandera plains
    { cx: 1600, cz: -200, h: 14, n: 10, colors: [0x4a4a50, 0x3a3a48, 0x5a5a60] },
    // hill country
    { cx: 200, cz: 1150, h: 16, n: 7, colors: [0x2a4a2a, 0x3a5a3a, 0x1a3a1a] },
    // desert
    { cx: 50, cz: 300, h: 20, n: 6, colors: [0x8a6a40, 0x6a5030, 0x5a4828] },
    // Houston outskirts (crows)
    { cx: 2400, cz: 1200, h: 22, n: 9, colors: [0x1a1a1e, 0x2a2a30, 0x0a0a10] },
    // Galveston shore extras (mix of dark + white)
    { cx: 2800, cz: 1900, h: 12, n: 8, colors: [0xfafafa, 0xe8e8e8, 0x3a3a40] },
    // Aspen
    { cx: -1250, cz: 1380, h: 28, n: 6, colors: [0x2a2a30, 0x4a4a55] },
  ];

  for (const fd of flockDefs) {
    const birds = [];
    for (let i = 0; i < fd.n; i++) {
      const col = fd.colors[i % fd.colors.length];
      const m = birdMesh(col);
      scene.add(m);
      birds.push({
        m,
        r: 12 + Math.random() * 22,
        h: fd.h + Math.random() * 8,
        sp: (0.18 + Math.random() * 0.25) * (Math.random() < 0.5 ? 1 : -1),
        ph: Math.random() * Math.PI * 2,
        bob: Math.random() * 4,
      });
    }
    flocks.push({ cx: fd.cx, cz: fd.cz, birds });
  }

  // ---------- frame update ----------
  function update(dt, locos, px, pz) {
    const d = Math.min(dt, 0.1);
    const cull = px != null;
    const r2 = 1400 * 1400;
    updateDeer(d, locos, cull, px, pz, r2);
    for (let i = 0; i < wanderers.length; i++) {
      const a = wanderers[i];
      if (cull) {
        const dx = a.x - px, dz = a.z - pz;
        if (dx * dx + dz * dz > r2) continue;
      }
      updateWanderer(a, d);
    }
    for (let fi = 0; fi < flocks.length; fi++) {
      const f = flocks[fi];
      if (cull) {
        const dx = f.cx - px, dz = f.cz - pz;
        if (dx * dx + dz * dz > r2) continue;
      }
      for (let bi = 0; bi < f.birds.length; bi++) {
        const b = f.birds[bi];
        b.bob += d;
        const a = b.ph + b.bob * b.sp;
        b.m.position.set(
          f.cx + Math.cos(a) * b.r,
          b.h + Math.sin(b.bob * 1.5 + b.ph) * 0.6,
          f.cz + Math.sin(a) * b.r,
        );
        b.m.rotation.y = a + (b.sp > 0 ? Math.PI / 2 : -Math.PI / 2);
        b.m.rotation.z = b.sp > 0 ? 0.18 : -0.18;
      }
    }
  }

  return {
    update,
    herd,
    count: herd.length + wanderers.length + flocks.reduce((n, f) => n + f.birds.length, 0),
  };
}
