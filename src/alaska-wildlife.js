// alaska-wildlife.js — the animals beside the Frontier Railroad, and the northern lights.
//
//   moose      alone or a cow with a calf, in the open valley floors the whole length of the line
//   brown bear alone, or a sow with two cubs: the Kenai, the Susitna valley, Denali
//   caribou    herds of five to nine on the open tundra from Broad Pass north
//   Dall sheep bands of three to six, white, up on the mountain sides above the trees
//   bald eagle one or two, gliding in circles; always some over the two ports
//
// Nothing is built until the player comes near. The line is divided into about fifty "groups" (a herd, a bear, a
// pair of eagles), each planned from a seed so the same animals stand in the same places every time. A group is
// built the first time the viewer is within BUILD_R of it and drawn only within SHOW_R. Each kind of animal is one
// merged shape (a few spheres and tapered tubes, smooth shaded) drawn instanced: a herd is one or two draw calls.
// An animal stands where no spruce can grow (alaskaForest() is 0 there), clear of every track, out of the sea, and
// along the slope rather than up it, so no foot hangs in the air. They stand still (legs that slid without
// stepping would look worse than an animal that is grazing); the eagles really fly.
//
// The northern lights are three curtains far off in the northern sky, one draw call, drawn only at night.
//
// Fetched lazily by alaska-boot.js (BUILDOUT.wildlife):
//   buildAlaskaWildlife(env) -> { group, update(dt, viewer), setNight(k), stats(), groups, buildNow() }
//   env = { parent, tracks, addBlocker, groundAt }

import * as THREE from 'three';
import { mergeParts, mulberry32 } from './util.js';
import { ANIMALS, ANIMAL_BODY as BODY } from './gfx/wildlifekit.js';
import { ALASKA_SEA_Y, ALASKA_ORIGIN, alaskaForest, alaskaSnow } from './alaska.js';

const BUILD_R = 800, SHOW_R = 700;
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });      // smooth shaded (the shared PART_MAT is faceted)

// the animals' shapes are shared with the Durango & Silverton's (gfx/wildlifekit.js)
const MAKE = { moose: ANIMALS.moose, bear: ANIMALS.bear, caribou: ANIMALS.caribou, sheep: ANIMALS.sheep, eagle: ANIMALS.eagle };

// ---------------------------------------------------------------- the northern lights
function auroraMesh() {
  const pos = [], uv = [], ph = [], idx = [], N = 72;
  [[-0.62, 0.42, 2500, 560, 0.0], [0.05, 0.5, 2900, 700, 2.1], [0.7, 0.4, 2650, 620, 4.3]].forEach(([az, span, R, y0, phase]) => {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = az + (t - 0.5) * 2 * span, r = R + 260 * Math.sin(t * 9 + phase), y = y0 + 90 * Math.sin(t * 5 + phase * 2);
      for (const v of [0, 1]) { pos.push(Math.sin(a) * r, y + v * 760, Math.cos(a) * r); uv.push(t, v); ph.push(phase); }
      if (i < N) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aPh', new THREE.Float32BufferAttribute(ph, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'attribute float aPh; varying vec2 vUv; varying float vPh; void main() { vUv = uv; vPh = aPh; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uK; varying vec2 vUv; varying float vPh;
      void main() {
        float u = vUv.x * 46.0 + vPh;
        float rays = 0.55 + 0.45 * sin(u * 3.1 + uTime * 0.33 + 2.0 * sin(u * 0.7 + uTime * 0.19));
        rays *= 0.65 + 0.35 * sin(u * 11.0 - uTime * 0.47);
        float band = smoothstep(0.0, 0.1, vUv.y) * pow(1.0 - vUv.y, 1.7);
        float ends = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x) * (0.55 + 0.45 * sin(vUv.x * 7.0 + uTime * 0.06 + vPh));
        vec3 col = mix(vec3(0.12, 1.0, 0.42), vec3(0.5, 0.22, 0.85), smoothstep(0.3, 0.95, vUv.y));
        gl_FragColor = vec4(col * rays * band * ends * uK * 0.6, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, fog: false, toneMapped: false,
  });
  const m = new THREE.Mesh(g, mat);
  m.name = 'alaska-northern-lights'; m.frustumCulled = false; m.renderOrder = 2; m.visible = false;
  return m;
}

// ---------------------------------------------------------------- where they live
const OZ = ALASKA_ORIGIN[2];
// what lives beside the line at a point this far north (metres from Anchorage): [kind, share]
function mix(rz) {
  if (rz < -3000) return [['moose', 0.3], ['bear', 0.25], ['sheep', 0.25], ['eagle', 0.2]];          // the Kenai
  if (rz < 1500) return [['moose', 0.5], ['sheep', 0.25], ['bear', 0.1], ['eagle', 0.15]];           // Turnagain Arm, Anchorage
  if (rz < 3400) return [['moose', 0.5], ['bear', 0.3], ['eagle', 0.2]];                             // the Susitna valley
  if (rz < 6200) return [['caribou', 0.45], ['bear', 0.2], ['sheep', 0.2], ['moose', 0.15]];         // Broad Pass, Denali, Healy
  return [['moose', 0.45], ['caribou', 0.4], ['eagle', 0.15]];                                       // the interior
}

export function buildAlaskaWildlife(env) {
  const { tracks, groundAt } = env, main = tracks.lay.main, tables = Object.values(tracks.lay);
  const group = new THREE.Group();
  group.name = 'alaska-wildlife';
  env.parent.add(group);
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  const rng = mulberry32(90210);

  // ---- plan: one group every 150 to 320 m of line, clear of the stations; always eagles over the two ports ----
  const groups = [];
  const stations = Object.values(tracks.at);
  for (let s = 520; s < main.L - 200; s += 150 + rng() * 170) {
    main.posAt(s, P); main.tanAt(s, T);
    const seed = Math.floor(rng() * 1e9), pick = rng(), side = rng() < 0.5 ? 1 : -1;
    if (stations.some((a) => Math.hypot(a.x - P.x, a.z - P.z) < (a.id === 'anchorage' ? 470 : 300))) continue;
    let kind = 'moose', acc = 0;
    for (const [k, w] of mix(P.z - OZ)) { acc += w; if (pick < acc) { kind = k; break; } }
    const l = Math.hypot(T.x, T.z) || 1;
    groups.push({ kind, seed, side, x: P.x, z: P.z, y: P.y, nx: T.z / l, nz: -T.x / l, built: null });
  }
  for (const id of ['seward', 'whittier']) {
    const a = tracks.at[id];
    groups.push({ kind: 'eagle', seed: id.length * 7717, side: id === 'seward' ? -a.side : 1, x: a.x, z: a.z, y: a.y, nx: a.dir.z, nz: -a.dir.x, built: null, port: true });
  }

  const geos = new Map();
  const geoOf = (kind, v) => { const key = kind + v; if (!geos.has(key)) geos.set(key, mergeParts(MAKE[kind](v))); return geos.get(key); };
  const trackClear = (x, z) => { let best = 1e9; for (const tb of tables) { tb.posAt(tb.closestS(x, z), P); best = Math.min(best, Math.hypot(P.x - x, P.z - z)); } return best; };
  // open ground: no spruce can be planted here, and none of a thick stand's outliers reaches it. `thin`: the second
  // choice where the whole valley is forest: among thin trees
  const open = (x, z, thin) => (thin ? alaskaForest(x, z) < 0.3 : alaskaForest(x, z) < 0.03 && alaskaForest(x + 9, z) < 0.5 && alaskaForest(x - 9, z) < 0.5 && alaskaForest(x, z + 9) < 0.5 && alaskaForest(x, z - 9) < 0.5);
  const _pos = new THREE.Vector3(), _scl = new THREE.Vector3(), _quat = new THREE.Quaternion(), _mat = new THREE.Matrix4(), _eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const counts = { moose: 0, bear: 0, caribou: 0, sheep: 0, eagle: 0 };
  let blockers = 0, empty = 0;

  // a place for one animal near (cx, cz): its ground, and the way the land runs there (so it stands along the slope)
  function stand(x, z, kind, tilt, thin) {
    const y = groundAt(x, z);
    if (!(y > ALASKA_SEA_Y + 1.0) || !open(x, z, thin) || trackClear(x, z) < 24) return null;
    const gx = (groundAt(x + 1.5, z) - groundAt(x - 1.5, z)) / 3, gz = (groundAt(x, z + 1.5) - groundAt(x, z - 1.5)) / 3, slope = Math.hypot(gx, gz);
    if (slope > tilt) return null;
    if (kind === 'sheep' && alaskaSnow(x, z, y) > 0.55) return null;               // a white sheep on the snow is not seen
    return { x, y, z, slope, along: Math.atan2(-gz, gx) };                          // `along`: a heading that keeps to the contour
  }

  function build(G) {
    const r = mulberry32(G.seed), list = [], fly = [];
    const obj = new THREE.Group();
    obj.name = 'alaska-' + G.kind;
    if (G.kind === 'eagle') {
      const n = G.port ? 3 : 1 + Math.floor(r() * 2), out = G.port ? 70 : 40 + r() * 60;
      const cx = G.x + G.nx * G.side * out, cz = G.z + G.nz * G.side * out, base = Math.max(groundAt(cx, cz), G.y, ALASKA_SEA_Y);
      for (let i = 0; i < n; i++) fly.push({ cx: cx + (r() - 0.5) * 40, cz: cz + (r() - 0.5) * 40, rad: 26 + r() * 34, y: base + 34 + r() * 36, v: (r() < 0.5 ? -1 : 1) * (8 + r() * 3), ph: r() * 6.283, sc: 0.95 + r() * 0.15 });
    } else {
      const sheep = G.kind === 'sheep', herd = G.kind === 'caribou' ? 5 + Math.floor(r() * 5) : sheep ? 3 + Math.floor(r() * 4) : 1;
      const family = G.kind === 'bear' ? (r() < 0.4 ? 2 : 0) : G.kind === 'moose' ? (r() < 0.45 ? 1 : 0) : 0;       // cubs, a calf
      // the middle of the herd: tried at several distances from the line, both sides, until the ground is fit
      // (sheep: well up the mountain side, above the last trees, which is 300 m and more from the rails)
      let c = null, thin = false;
      for (let t = 0; t < 56 && !c; t++) {
        thin = t >= 36;
        const side = t % 2 ? -G.side : G.side, out = sheep ? 290 + r() * 260 : 30 + r() * 120, al = (r() - 0.5) * (sheep ? 400 : 240);
        const x = G.x + G.nx * side * out - G.nz * al, z = G.z + G.nz * side * out + G.nx * al;
        const s = stand(x, z, G.kind, sheep ? 0.8 : 0.3, thin);
        if (s && (!sheep || s.y - G.y > 50)) c = s;
      }
      if (c) {
        const face = r() * 6.283, spread = herd > 1 ? 7 + herd * 1.6 : 0;
        const put = (s, v, sc, yaw) => list.push({ ...s, v, sc, yaw: s.slope > 0.12 ? s.along + (r() < 0.5 ? 0 : Math.PI) : yaw });
        const kinds = G.kind === 'moose' ? (family ? [1] : [0, 0, 1, 2]) : G.kind === 'bear' ? [0, 1] : G.kind === 'caribou' ? [0, 1, 1, 2] : [0, 1, 1];
        for (let i = 0; i < herd; i++) {
          for (let t = 0; t < 8; t++) {
            const a = r() * 6.283, d = i ? 3 + r() * spread : 0, s = i ? stand(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, G.kind, sheep ? 0.8 : 0.3, thin) : c;
            if (!s || list.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 3.2)) continue;
            put(s, kinds[Math.floor(r() * kinds.length)], 0.92 + r() * 0.16, face + (r() - 0.5) * 1.6);
            break;
          }
        }
        for (let i = 0; i < family; i++) for (let t = 0; t < 8; t++) {                 // the young keep close to their mother
          const a = r() * 6.283, d = 2.6 + r() * 2.5, s = stand(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, G.kind, 0.3, thin);
          if (!s || list.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 2.2)) continue;
          put(s, G.kind === 'moose' ? 2 : i, G.kind === 'moose' ? 0.56 : 0.5, face + (r() - 0.5) * 2);
          break;
        }
      } else empty++;
    }
    // one instanced mesh for each shape used
    const byShape = new Map();
    for (const a of list) { if (!byShape.has(a.v)) byShape.set(a.v, []); byShape.get(a.v).push(a); }
    for (const [v, as] of byShape) {
      const mesh = new THREE.InstancedMesh(geoOf(G.kind, v), MAT, as.length), b = BODY[G.kind];
      as.forEach((a, i) => {
        _quat.setFromEuler(_eul.set(0, a.yaw, 0));
        mesh.setMatrixAt(i, _mat.compose(_pos.set(a.x, a.y - 0.03 - b[0] * a.sc * a.slope * 0.5, a.z), _quat, _scl.set(a.sc, a.sc, a.sc)));
        if (a.sc > 0.7) { env.addBlocker(a.x, a.z, a.yaw, b[0] * a.sc, b[1] * a.sc, a.y + b[2] * a.sc); blockers++; }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = true; mesh.receiveShadow = true;
      obj.add(mesh);
    }
    let wings = null;
    if (fly.length) {
      wings = new THREE.InstancedMesh(geoOf('eagle', 0), MAT, fly.length);
      wings.frustumCulled = false; wings.castShadow = true;
      obj.add(wings);
    }
    counts[G.kind] += list.length + fly.length;
    group.add(obj);
    G.built = { obj, list, fly, wings };
    if (fly.length) soar(G, 0);
  }

  // the eagles of one group, set on their circles (banked into the turn)
  let time = 0;
  function soar(G) {
    const { fly, wings } = G.built;
    fly.forEach((e, i) => {
      const a = e.ph + time * e.v / e.rad, dir = Math.sign(e.v);
      _quat.setFromEuler(_eul.set(0, a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2), -dir * 0.32));      // heading along the circle, the inner wing down
      wings.setMatrixAt(i, _mat.compose(_pos.set(e.cx + Math.sin(a) * e.rad, e.y + Math.sin(time * 0.21 + e.ph) * 2.5, e.cz + Math.cos(a) * e.rad), _quat, _scl.set(e.sc, e.sc, e.sc)));
    });
    wings.instanceMatrix.needsUpdate = true;
  }

  let aurora = null, night = 0, shown = 0;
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
      if (aurora && aurora.visible) { aurora.position.set(viewer.x, 0, viewer.z); aurora.material.uniforms.uTime.value = time; }
    },
    setNight(k) {
      night = k;
      if (k > 0.05 && !aurora) { aurora = auroraMesh(); group.add(aurora); }
      if (aurora) { aurora.visible = k > 0.05; aurora.material.uniforms.uK.value = Math.min(1, Math.max(0, (k - 0.05) / 0.6)); }
    },
    // build every group now (tests)
    buildNow() { for (const G of groups) if (!G.built) build(G); return this.stats(); },
    stats() {
      let tris = 0;
      const shapes = {};
      for (const [k, g] of geos) { shapes[k] = g.attributes.position.count / 3; }
      for (const G of groups) if (G.built) G.built.obj.traverse((o) => { if (o.isInstancedMesh) tris += o.count * o.geometry.attributes.position.count / 3; });
      return { groups: groups.length, built: groups.filter((G) => G.built).length, empty, shown, animals: { ...counts }, blockers, trisIfAllDrawn: tris, shapes, night: +night.toFixed(2), aurora: !!(aurora && aurora.visible) };
    },
  };
}
