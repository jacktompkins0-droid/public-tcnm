// dswildlife.js — the animals of the San Juan Mountains, beside the Durango & Silverton.
//
//   elk          herds of four to eight (one bull with antlers) in the meadows of the Animas valley
//   mule deer    two to five, all the way up the line
//   bighorn      bands of three to six on the steep ground of the High Line canyon and above Silverton
//   mountain goat two to four, white, on the high slopes toward Silverton
//   black bear   alone, or a mother with two cubs (some are cinnamon brown, as real Colorado black bears are)
//   moose        alone or a cow with a calf, down by the river
//   coyote, fox  one or two, in the open
//   marmot       colonies of two to four, each sitting up on its own rock
//   bald eagle, red-tailed hawk   gliding in circles over the canyon
//   horses and burros in the livery corral at Silverton (burros carried the ore down before the railroad came)
//
// No snakes (owner's rule). Made the way alaska-wildlife.js makes its animals, from the same shapes
// (gfx/wildlifekit.js): the line is divided into about a hundred "groups", each planned from a seed so the same animals
// stand in the same places every time. A group is built the first time the viewer is within BUILD_R and drawn only
// within SHOW_R; every shape is drawn instanced, so a herd is one or two draw calls. An animal stands only
//   in a meadow of the forest (world.js dsMeadow: no pine is planted there),
//   22 m or more from every track and road, out of the river, off every blocker (buildings, fences, trail trees),
//   away from the towns, the halts, Jack's Mansion and anything in env.keepOut,
// and along the slope rather than up it. They stand still; the birds really fly.
//
//   buildDsWildlife(env) -> { group, groups, update(dt, viewer), buildNow(), stats(), animals() }
//   env = { parent, rail, heightAt, groundAt, addBlocker, wayDist, meadow, wet, blocked, keepOut: [{ x, z, r }] }
import * as THREE from 'three';
import { mergeParts, mulberry32 } from './util.js';
import { ANIMAL_BODY as BODY, ANIMAL_MAT as MAT, animalGeometry } from './gfx/wildlifekit.js';

const BUILD_R = 700, SHOW_R = 600;

// what lives beside the line this far up it (s in metres from Durango): [kind, share]
function mix(s, hi) {
  if (hi > 0.3) return [['bighorn', 0.36], ['eagle', 0.2], ['hawk', 0.14], ['marmot', 0.12], ['muledeer', 0.1], ['goat', 0.08]];          // the High Line
  if (s < 3600) return [['muledeer', 0.28], ['elk', 0.26], ['hawk', 0.12], ['blackbear', 0.1], ['coyote', 0.1], ['fox', 0.08], ['moose', 0.06]];   // the lower valley
  if (s < 8300) return [['elk', 0.28], ['muledeer', 0.16], ['moose', 0.13], ['blackbear', 0.12], ['eagle', 0.1], ['marmot', 0.08], ['coyote', 0.08], ['fox', 0.05]];   // Cascade, Needleton
  return [['goat', 0.24], ['elk', 0.2], ['muledeer', 0.15], ['bighorn', 0.14], ['marmot', 0.15], ['eagle', 0.12]];                         // up to Silverton
}
// herd size [least, most], the shapes a herd is drawn from, how steep it will stand, how far from the line [from, to]
const HERD = {
  elk: { n: [4, 8], v: [1, 1, 2, 2, 1], lead: 0, tilt: 0.3, out: [34, 150] },
  muledeer: { n: [2, 5], v: [1, 2, 2], lead: 0, tilt: 0.38, out: [28, 130] },
  bighorn: { n: [3, 6], v: [1, 2], lead: 0, tilt: 0.95, out: [40, 240] },
  goat: { n: [2, 4], v: [0, 1], tilt: 0.95, out: [70, 280] },
  blackbear: { n: [1, 1], v: [0, 1, 2], tilt: 0.34, out: [36, 140], young: { p: 0.4, n: 2, v: 0, sc: 0.5 } },
  moose: { n: [1, 1], v: [0, 0, 1, 2], tilt: 0.25, out: [26, 60], young: { p: 0.45, n: 1, v: 2, sc: 0.56 }, river: true },
  coyote: { n: [1, 2], v: [0, 1], tilt: 0.4, out: [30, 140] },
  fox: { n: [1, 1], v: [0, 1], tilt: 0.4, out: [26, 100] },
  marmot: { n: [2, 4], v: [0], tilt: 0.8, out: [26, 120], rock: true },
};
let _rock = null;
function rockGeo() {            // a marmot's look-out rock, 1.1 m across and 0.45 m tall
  if (!_rock) {
    const g = new THREE.IcosahedronGeometry(0.55, 1), p = g.attributes.position, r = mulberry32(77);
    for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.28 * Math.abs(Math.sin(p.getX(i) * 9.1 + p.getZ(i) * 5.3 + r() * 0.2)); p.setXYZ(i, p.getX(i) * k, Math.max(-0.12, p.getY(i) * 0.82 * k), p.getZ(i) * k); }
    g.computeVertexNormals();
    _rock = mergeParts([{ geo: g, color: 0x8d8880 }]);
  }
  return _rock;
}

export function buildDsWildlife(env) {
  const { rail, heightAt, groundAt, wayDist, meadow, wet, blocked } = env, keepOut = env.keepOut || [];
  const group = new THREE.Group();
  group.name = 'ds-wildlife';
  env.parent.add(group);
  const rng = mulberry32(48151);
  const sil = rail.place.silverton, dur = rail.place.durango;
  const [sx, sz] = sil.town(0, 0);
  const towns = [{ x: dur.centre.x, z: dur.centre.z, r: 430 }, { x: dur.plat.x, z: dur.plat.z, r: 330 }, { x: sx, z: sz, r: 380 }, ...rail.HALTS.map((h) => { const p = rail.at(h.s); return { x: p[0], z: p[2], r: 150 }; }), ...keepOut];
  const out = (x, z) => towns.some((t) => (x - t.x) * (x - t.x) + (z - t.z) * (z - t.z) < t.r * t.r);

  // ---- plan: a group every 66 to 122 m of line ----
  const groups = [];
  for (let s = rail.SWITCH_BACK + 300; s < rail.sA - 150; s += 66 + rng() * 56) {
    const p = rail.mainAt(s), d = rail.mainDir(s), seed = Math.floor(rng() * 1e9), pick = rng(), side = rng() < 0.5 ? 1 : -1;
    if (out(p[0], p[2])) continue;
    let kind = 'muledeer', acc = 0;
    for (const [k, w] of mix(s, rail.cliffK ? rail.cliffK(s) : 0)) { acc += w; if (pick < acc) { kind = k; break; } }
    groups.push({ kind, seed, side, s, x: p[0], y: p[1], z: p[2], nx: -d.z, nz: d.x, built: null });       // (nx, nz): to the right going up, the river's side
  }
  // the livery corral at Silverton: three horses and two burros inside the fence (dstowns.js: W(-128, 66), 16 m square)
  { const [x, z] = sil.town(-128, 66); groups.push({ kind: 'corral', seed: 5150, x, y: groundAt(x, z), z, built: null }); }

  const _pos = new THREE.Vector3(), _scl = new THREE.Vector3(), _quat = new THREE.Quaternion(), _mat = new THREE.Matrix4(), _eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const counts = {};
  let blockers = 0, empty = 0;

  // a place for one animal: its ground, and the way the land runs there (so it stands along the slope)
  function stand(x, z, tilt, lim = 0.345) {
    if (!meadow(x, z, lim) || out(x, z) || wayDist(x, z, 40) < 22 || wet(x, z, 2.5) || blocked(x, z, 1.6)) return null;
    const gx = (heightAt(x + 1.5, z) - heightAt(x - 1.5, z)) / 3, gz = (heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) / 3, slope = Math.hypot(gx, gz);
    if (slope > tilt) return null;
    return { x, y: groundAt(x, z), z, slope, along: Math.atan2(-gz, gx) };
  }

  function build(G) {
    const r = mulberry32(G.seed), list = [], fly = [], rocks = [];
    const obj = new THREE.Group();
    obj.name = 'ds-' + G.kind;
    const put = (kind, s, v, sc, yaw) => list.push({ ...s, kind, v, sc, yaw: s.slope > 0.12 ? s.along + (r() < 0.5 ? 0 : Math.PI) : yaw });
    if (G.kind === 'eagle' || G.kind === 'hawk') {
      // over the river's side of the line, well above the tree tops and the canyon rim
      const n = 1 + Math.floor(r() * 2), o = 30 + r() * 70, cx = G.x + G.nx * o, cz = G.z + G.nz * o;
      let top = G.y;
      for (let a = 0; a < 8; a++) top = Math.max(top, heightAt(cx + Math.cos(a * 0.785) * 60, cz + Math.sin(a * 0.785) * 60));
      for (let i = 0; i < n; i++) fly.push({ cx: cx + (r() - 0.5) * 40, cz: cz + (r() - 0.5) * 40, rad: 24 + r() * 32, y: top + 26 + r() * 30, v: (r() < 0.5 ? -1 : 1) * (G.kind === 'eagle' ? 8 + r() * 3 : 6 + r() * 3), ph: r() * 6.283, sc: 0.95 + r() * 0.15 });
    } else if (G.kind === 'corral') {
      const yaw0 = r() * 6.283;
      [['horse', 0, -4.2, -3.6], ['horse', 2, 3.8, -4.4], ['horse', 3, 0.4, 3.9], ['burro', 0, -4.6, 3.2], ['burro', 1, 4.4, 2.6]].forEach(([kind, v, ax, az], i) => {
        const [x, z] = rail.place.silverton.town(-128 + ax, 66 + az);
        if (!blocked(x, z, 1.2)) list.push({ x, y: groundAt(x, z), z, slope: 0, kind, v, sc: 0.95 + r() * 0.1, yaw: yaw0 + i * 1.9 });
      });
    } else {
      const H = HERD[G.kind], herd = H.n[0] + Math.floor(r() * (H.n[1] - H.n[0] + 1)), young = H.young && r() < H.young.p ? H.young.n : 0;
      // the middle of the herd: tried at several distances from the line, both sides, until the ground is fit
      let c = null;
      for (let t = 0; t < 140 && !c; t++) {
        const side = H.river ? 1 : t % 2 ? -G.side : G.side, o = H.out[0] + r() * (H.out[1] - H.out[0]), al = (r() - 0.5) * (t < 60 ? 220 : 420);
        const x = G.x + G.nx * side * o - G.nz * al, z = G.z + G.nz * side * o + G.nx * al;
        const s = stand(x, z, H.tilt, t < 70 ? 0.335 : 0.355);
        if (s && (!(G.kind === 'bighorn' || G.kind === 'goat') || t > 50 || s.y - G.y > 10)) c = s;      // sheep and goats: up the side first
      }
      if (c) {
        const face = r() * 6.283, spread = herd > 1 ? 6 + herd * 1.5 : 0, gap = H.rock ? 2.2 : 3.0;
        for (let i = 0; i < herd; i++) for (let t = 0; t < 8; t++) {
          const a = r() * 6.283, d = i ? gap + r() * spread : 0, s = i ? stand(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, H.tilt, 0.35) : c;
          if (!s || list.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < gap)) continue;
          const v = i === 0 && H.lead !== undefined ? H.lead : H.v[Math.floor(r() * H.v.length)];
          if (H.rock) { rocks.push({ x: s.x, y: s.y, z: s.z, sc: 0.85 + r() * 0.4, yaw: r() * 6.283 }); s.y += 0.4 * rocks[rocks.length - 1].sc; s.slope = 0; }
          put(G.kind, s, v, 0.92 + r() * 0.16, face + (r() - 0.5) * 1.6);
          break;
        }
        for (let i = 0; i < young; i++) for (let t = 0; t < 8; t++) {                 // the young keep close to their mother
          const a = r() * 6.283, d = 2.4 + r() * 2.4, s = stand(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, H.tilt, 0.35);
          if (!s || list.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 2.0)) continue;
          put(G.kind, s, H.young.v, H.young.sc, face + (r() - 0.5) * 2);
          break;
        }
      } else empty++;
    }
    // one instanced mesh for each shape used
    const byShape = new Map();
    for (const a of list) { const key = a.kind + '|' + a.v; if (!byShape.has(key)) byShape.set(key, []); byShape.get(key).push(a); }
    for (const as of byShape.values()) {
      const mesh = new THREE.InstancedMesh(animalGeometry(as[0].kind, as[0].v), MAT, as.length), b = BODY[as[0].kind];
      as.forEach((a, i) => {
        _quat.setFromEuler(_eul.set(0, a.yaw, 0));
        mesh.setMatrixAt(i, _mat.compose(_pos.set(a.x, a.y - 0.03 - (b ? b[0] * a.sc * a.slope * 0.5 : 0), a.z), _quat, _scl.set(a.sc, a.sc, a.sc)));
        if (b && a.sc > 0.7) { env.addBlocker(a.x, a.z, a.yaw, b[0] * a.sc, b[1] * a.sc, a.y + b[2] * a.sc); blockers++; }
        counts[a.kind] = (counts[a.kind] || 0) + 1;
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = true; mesh.receiveShadow = true;
      obj.add(mesh);
    }
    if (rocks.length) {
      const mesh = new THREE.InstancedMesh(rockGeo(), MAT, rocks.length);
      rocks.forEach((a, i) => {
        _quat.setFromEuler(_eul.set(0, a.yaw, 0));
        mesh.setMatrixAt(i, _mat.compose(_pos.set(a.x, a.y, a.z), _quat, _scl.set(a.sc, a.sc, a.sc)));
        env.addBlocker(a.x, a.z, 0, 0.5 * a.sc, 0.5 * a.sc, a.y + 0.45 * a.sc); blockers++;
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = true; mesh.receiveShadow = true;
      obj.add(mesh);
    }
    let wings = null;
    if (fly.length) {
      wings = new THREE.InstancedMesh(animalGeometry(G.kind, 0), MAT, fly.length);
      wings.frustumCulled = false; wings.castShadow = true;
      obj.add(wings);
      counts[G.kind] = (counts[G.kind] || 0) + fly.length;
    }
    group.add(obj);
    G.built = { obj, list, fly, wings, rocks };
    if (fly.length) soar(G);
  }

  // the birds of one group, set on their circles (banked into the turn)
  let time = 0;
  function soar(G) {
    const { fly, wings } = G.built;
    fly.forEach((e, i) => {
      const a = e.ph + time * e.v / e.rad, dir = Math.sign(e.v);
      _quat.setFromEuler(_eul.set(0, a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2), -dir * 0.32));
      wings.setMatrixAt(i, _mat.compose(_pos.set(e.cx + Math.sin(a) * e.rad, e.y + Math.sin(time * 0.21 + e.ph) * 2.5, e.cz + Math.cos(a) * e.rad), _quat, _scl.set(e.sc, e.sc, e.sc)));
    });
    wings.instanceMatrix.needsUpdate = true;
  }

  let shown = 0;
  return {
    group, groups,
    update(dt, viewer) {
      time += dt;
      let built = false; shown = 0;
      for (const G of groups) {
        const d2 = (G.x - viewer.x) * (G.x - viewer.x) + (G.z - viewer.z) * (G.z - viewer.z);
        if (!G.built) { if (!built && d2 < BUILD_R * BUILD_R) { build(G); built = true; } else continue; }
        const vis = d2 < SHOW_R * SHOW_R;
        if (G.built.obj.visible !== vis) G.built.obj.visible = vis;
        if (vis) { shown++; if (G.built.wings) soar(G); }
      }
    },
    // build every group now (tests)
    buildNow() { for (const G of groups) if (!G.built) build(G); return this.stats(); },
    // every animal that has been placed (tests: overlap checks)
    animals() { const all = []; for (const G of groups) if (G.built) { for (const a of G.built.list) all.push({ kind: a.kind, x: a.x, y: a.y, z: a.z, sc: a.sc, s: G.s }); for (const e of G.built.fly) all.push({ kind: G.kind, x: e.cx, y: e.y, z: e.cz, fly: true, s: G.s }); } return all; },
    stats() {
      let tris = 0;
      for (const G of groups) if (G.built) G.built.obj.traverse((o) => { if (o.isInstancedMesh) tris += o.count * o.geometry.attributes.position.count / 3; });
      const planned = {};
      for (const G of groups) planned[G.kind] = (planned[G.kind] || 0) + 1;
      return { groups: groups.length, planned, built: groups.filter((G) => G.built).length, empty, shown, animals: { ...counts }, blockers, trisIfAllDrawn: tris };
    },
  };
}
