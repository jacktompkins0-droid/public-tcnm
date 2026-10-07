// roads.js — road loops draped over the terrain, moving low-poly traffic,
// and grade crossings with alternately-flashing red lights. Cars stop for
// trains at active crossings and queue up behind each other.
import * as THREE from 'three';
import { wrap, smoothstep, mergeParts, PART_MAT, mulberry32 } from './util.js';
import { TrackTable } from './track.js';
import { ROADS } from './route.js';
import { heightAt } from './world.js';
import { makeGlowTexture } from './nightlife.js';

const ASPHALT = 0x3c3c42;
const DASH_YELLOW = 0xe7c63e;
const LAMP_OFF = 0x140000;
const LAMP_ON = 0xff2418;
const ROAD_HALF_W = 3.5;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// scratch
const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _t = new THREE.Vector3();

// shared geometry
const dashGeo = new THREE.BoxGeometry(1.8, 0.04, 0.3);
const dashMat = new THREE.MeshLambertMaterial({ color: DASH_YELLOW, flatShading: true });
const lampGeo = new THREE.BoxGeometry(0.26, 0.28, 0.26);

// soft headlight/taillight glows that fade in after dark (shared across all cars,
// so one opacity write per frame lights or dims every vehicle on the map)
const carGlowTex = makeGlowTexture();
const glowQuadGeo = new THREE.PlaneGeometry(1, 1);
const headlightMat = new THREE.MeshBasicMaterial({
  map: carGlowTex, color: 0xfff2c0, transparent: true, opacity: 0, toneMapped: false,
  blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
});
const taillightMat = new THREE.MeshBasicMaterial({
  map: carGlowTex, color: 0xff2a18, transparent: true, opacity: 0, toneMapped: false,
  blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
});

// --- road geometry -----------------------------------------------------------

// subdivide the [x,z] polyline so the catmull-rom curve hugs the terrain
function densifyXZ(points, maxStep) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(d / maxStep));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

// flat asphalt ribbon (top faces only) following the road table
function buildRoadSurface(table) {
  const n = Math.max(8, Math.round(table.L / 5));
  const verts = new Float32Array((n + 1) * 2 * 3);
  const right = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * table.L;
    table.posAt(s, _p);
    table.tanAt(s, _t);
    right.set(_t.z, 0, -_t.x);
    const rl = right.length() || 1;
    right.multiplyScalar(1 / rl);
    const o = i * 6;
    verts[o] = _p.x - right.x * ROAD_HALF_W; verts[o + 1] = _p.y; verts[o + 2] = _p.z - right.z * ROAD_HALF_W;
    verts[o + 3] = _p.x + right.x * ROAD_HALF_W; verts[o + 4] = _p.y; verts[o + 5] = _p.z + right.z * ROAD_HALF_W;
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = (i + 1) * 2;
    // wound so the faces point UP (+Y) — the road is a top surface only
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: ASPHALT, flatShading: true }));
  mesh.receiveShadow = true;
  return mesh;
}

// dashed yellow centerline as one InstancedMesh per road
function buildCenterline(table) {
  const count = Math.max(1, Math.floor(table.L / 9));
  const inst = new THREE.InstancedMesh(dashGeo, dashMat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < count; i++) {
    const s = i * 9;
    table.posAt(s, _p);
    table.tanAt(s, _t);
    // dash long axis (x = 1.8) turned to run along the road tangent
    e.set(0, Math.atan2(_t.x, _t.z) + Math.PI / 2, 0);
    q.setFromEuler(e);
    p.set(_p.x, _p.y + 0.1, _p.z);
    m.compose(p, q, sc);
    inst.setMatrixAt(i, m);
  }
  inst.receiveShadow = true;
  return inst;
}

// --- vehicles ---------------------------------------------------------------
const VEHICLE_COLORS = [0xe23b2e, 0x2d6dbb, 0xf2c12e, 0x27845e, 0xe87f1e, 0x8a3fb0, 0xd8d8d8, 0x53b6d6];

// merged low-poly vehicle, forward = +Z, wheels resting on y = 0
function makeVehicle(rng) {
  const color = VEHICLE_COLORS[Math.floor(rng() * VEHICLE_COLORS.length)];
  const kind = rng();
  let parts;
  if (kind < 0.5) {
    // sedan
    parts = [
      { geo: B(1.8, 0.6, 4.2), color, y: 0.85 },                       // body
      { geo: B(1.6, 0.55, 2.1), color, y: 1.42, z: -0.2 },             // cabin
      { geo: B(1.64, 0.32, 1.6), color: 0x9fd8f0, y: 1.5, z: -0.2 },   // windows
      { geo: B(1.2, 0.14, 0.12), color: 0xfff6cc, y: 0.95, z: 2.1 },   // headlights
      { geo: B(1.2, 0.12, 0.12), color: 0xd42b1f, y: 0.95, z: -2.1 },  // taillights
      { geo: B(0.32, 0.62, 0.62), color: 0x232326, x: 0.84, y: 0.31, z: 1.35 },
      { geo: B(0.32, 0.62, 0.62), color: 0x232326, x: -0.84, y: 0.31, z: 1.35 },
      { geo: B(0.32, 0.62, 0.62), color: 0x232326, x: 0.84, y: 0.31, z: -1.35 },
      { geo: B(0.32, 0.62, 0.62), color: 0x232326, x: -0.84, y: 0.31, z: -1.35 },
    ];
  } else if (kind < 0.8) {
    // pickup
    parts = [
      { geo: B(1.9, 0.65, 4.8), color, y: 0.95 },                      // body
      { geo: B(1.8, 0.75, 1.7), color, y: 1.62, z: 0.8 },              // cab
      { geo: B(1.84, 0.35, 1.3), color: 0x9fd8f0, y: 1.72, z: 0.8 },   // windows
      { geo: B(1.7, 0.35, 2.0), color: 0x2e2e32, y: 1.2, z: -1.5 },    // open bed
      { geo: B(1.3, 0.16, 0.12), color: 0xfff6cc, y: 1.05, z: 2.4 },   // headlights
      { geo: B(1.3, 0.12, 0.12), color: 0xd42b1f, y: 1.05, z: -2.4 },  // taillights
      { geo: B(0.36, 0.72, 0.72), color: 0x232326, x: 0.9, y: 0.36, z: 1.55 },
      { geo: B(0.36, 0.72, 0.72), color: 0x232326, x: -0.9, y: 0.36, z: 1.55 },
      { geo: B(0.36, 0.72, 0.72), color: 0x232326, x: 0.9, y: 0.36, z: -1.55 },
      { geo: B(0.36, 0.72, 0.72), color: 0x232326, x: -0.9, y: 0.36, z: -1.55 },
    ];
  } else {
    // box truck
    parts = [
      { geo: B(1.9, 0.5, 6.4), color: 0x2c2c30, y: 0.75 },             // chassis
      { geo: B(2.0, 1.5, 1.8), color, y: 1.75, z: 2.2 },               // cab
      { geo: B(2.04, 0.55, 1.3), color: 0x9fd8f0, y: 2.1, z: 2.3 },    // windshield
      { geo: B(2.2, 2.2, 4.2), color: 0xe6e6e0, y: 2.2, z: -1.2 },     // cargo box
      { geo: B(1.4, 0.18, 0.12), color: 0xfff6cc, y: 1.2, z: 3.12 },   // headlights
      { geo: B(1.4, 0.14, 0.12), color: 0xd42b1f, y: 1.2, z: -3.32 },  // taillights
      { geo: B(0.4, 0.8, 0.8), color: 0x232326, x: 0.95, y: 0.4, z: 2.1 },
      { geo: B(0.4, 0.8, 0.8), color: 0x232326, x: -0.95, y: 0.4, z: 2.1 },
      { geo: B(0.4, 0.8, 0.8), color: 0x232326, x: 0.95, y: 0.4, z: -2.1 },
      { geo: B(0.4, 0.8, 0.8), color: 0x232326, x: -0.95, y: 0.4, z: -2.1 },
    ];
  }
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  // glows near the bumpers (forward = +Z): warm headlights, red taillights
  const head = new THREE.Mesh(glowQuadGeo, headlightMat);
  head.scale.set(2.6, 1.0, 1);
  head.position.set(0, 1.05, 2.7);
  const tail = new THREE.Mesh(glowQuadGeo, taillightMat);
  tail.scale.set(2.3, 0.7, 1);
  tail.position.set(0, 1.05, -2.7);
  tail.rotation.y = Math.PI;
  mesh.add(head, tail);
  return mesh;
}

// --- crossings ----------------------------------------------------------------
// crossbuck flasher post: merged pole + white X + lamp housing, plus two red
// lamps that each get their OWN material so emissive can blink per-lamp
function makeCrossingPost() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(mergeParts([
    { geo: B(0.5, 0.3, 0.5), color: 0x4a4a50, y: 0.15 },               // base
    { geo: B(0.16, 3.6, 0.16), color: 0xc9cdd4, y: 1.95 },             // pole
    { geo: B(1.55, 0.22, 0.12), color: 0xf2f2f2, y: 3.3, rz: 0.7 },    // crossbuck X
    { geo: B(1.55, 0.22, 0.12), color: 0xf2f2f2, y: 3.3, rz: -0.7 },
    { geo: B(1.3, 0.42, 0.18), color: 0x232326, y: 2.45 },             // lamp housing
  ]), PART_MAT);
  body.castShadow = true;
  group.add(body);
  const matL = new THREE.MeshLambertMaterial({ color: 0x8a1410, emissive: LAMP_OFF, flatShading: true });
  const matR = new THREE.MeshLambertMaterial({ color: 0x8a1410, emissive: LAMP_OFF, flatShading: true });
  const lampL = new THREE.Mesh(lampGeo, matL);
  lampL.position.set(-0.45, 2.45, 0);
  const lampR = new THREE.Mesh(lampGeo, matR);
  lampR.position.set(0.45, 2.45, 0);
  group.add(lampL);
  group.add(lampR);
  return { group, matL, matR };
}

// any car of any train within 65m of (x, z)?
function anyTrainNear(trains, x, z) {
  if (!trains) return false;
  for (const tr of trains) {
    const cars = tr && tr.cars;
    if (!cars) continue;
    for (const car of cars) {
      const p = car && car.group && car.group.position;
      if (!p) continue;
      const dx = p.x - x, dz = p.z - z;
      if (dx * dx + dz * dz < 65 * 65) return true;
    }
  }
  return false;
}

// --- main builder ---------------------------------------------------------------
export function buildRoads(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const rng = mulberry32(19990412);

  const roads = [];     // { table, vehicles, crossings }
  const crossings = []; // all crossings, for blinking
  const crossingSpots = []; // {x, z, roadYaw} — consumed by crossings.js

  for (const road of ROADS) {
    // rough polyline length -> sample count for the table
    let per = 0;
    for (let i = 0; i < road.points.length; i++) {
      const a = road.points[i], b = road.points[(i + 1) % road.points.length];
      per += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const dense = densifyXZ(road.points, 35);
    const pts3 = dense.map(([x, z]) => {
      let y = heightAt(x, z) + 0.12;
      // hump up to railhead level near this road's crossings (crossing planks)
      for (const [cx, cz] of road.crossings) {
        const d = Math.hypot(x - cx, z - cz);
        if (d < 14) y += 0.7 * (1 - smoothstep(6, 14, d));
      }
      return [x, y, z];
    });
    const samples = Math.max(512, Math.min(4096, Math.round(per)));
    const table = new TrackTable(pts3, samples);

    group.add(buildRoadSurface(table));
    group.add(buildCenterline(table));

    const entry = { table, vehicles: [], crossings: [] };
    roads.push(entry);

    // crossbuck flashers, one post on each side of the tracks
    for (const [cx, cz] of road.crossings) {
      const s = table.closestS(cx, cz);
      table.tanAt(s, _t);
      const tl = Math.hypot(_t.x, _t.z) || 1;
      const tx = _t.x / tl, tz = _t.z / tl;
      // visuals now come from crossings.js (real masts, lights and gates);
      // this entry keeps the car-stopping logic + exports the spot
      const cross = { x: cx, z: cz, s, lampsA: [], lampsB: [], active: false, state: -1 };
      entry.crossings.push(cross);
      crossings.push(cross);
      crossingSpots.push({ x: cx, z: cz, roadYaw: Math.atan2(tx, tz) });
    }

    // traffic — most of it out on the highway
    const count = road.id === 'highway' ? 8 : (road.crossings.length ? 3 : 2);
    for (let i = 0; i < count; i++) {
      const mesh = makeVehicle(rng);
      const s = wrap(((i + 0.2 + rng() * 0.6) / count) * table.L, table.L);
      const baseSpeed = road.speed * (0.8 + 0.4 * rng());
      table.posAt(s, _p);
      table.posAt(s + 2.5, _p2);
      mesh.position.copy(_p);
      mesh.rotation.y = Math.atan2(_p2.x - _p.x, _p2.z - _p.z);
      group.add(mesh);
      entry.vehicles.push({ mesh, s, v: baseSpeed, baseSpeed });
    }
  }

  let time = 0;

  function roadNear(road, px, pz, r2) {
    const L = road.table.L;
    const n = 8;
    for (let i = 0; i < n; i++) {
      road.table.posAt(((i + 0.5) / n) * L, _p);
      const dx = _p.x - px, dz = _p.z - pz;
      if (dx * dx + dz * dz <= r2) return true;
    }
    return false;
  }

  function update(dt, trains, nightness = 0, px, pz) {
    time += dt;
    const phase = Math.floor(time / 0.4) % 2;
    const cull = px != null;
    const r2 = 1700 * 1700;

    // headlights/taillights come on as it gets dark
    headlightMat.opacity = nightness;
    taillightMat.opacity = nightness * 0.8;

    // crossing lights: blink alternately while a train is near
    for (const c of crossings) {
      if (cull) {
        const dx = c.x - px, dz = c.z - pz;
        if (dx * dx + dz * dz > r2) continue;
      }
      c.active = anyTrainNear(trains, c.x, c.z);
      const state = c.active ? 1 + phase : 0;
      if (state !== c.state) {
        c.state = state;
        for (const m of c.lampsA) m.emissive.setHex(state === 1 ? LAMP_ON : LAMP_OFF);
        for (const m of c.lampsB) m.emissive.setHex(state === 2 ? LAMP_ON : LAMP_OFF);
      }
    }

    // traffic — skip highways you can't see
    for (const road of roads) {
      if (cull && !roadNear(road, px, pz, r2)) continue;
      const L = road.table.L;
      const vs = road.vehicles;
      for (const v of vs) {
        let target = v.baseSpeed, rate = 0.9;
        // follow the car ahead
        let gap = Infinity, lead = null;
        for (const o of vs) {
          if (o === v) continue;
          const g = wrap(o.s - v.s, L);
          if (g < gap) { gap = g; lead = o; }
        }
        if (lead && gap < 12 && lead.v < target) { target = lead.v; rate = 3.0; }
        // brake for active crossings ahead
        for (const c of road.crossings) {
          if (!c.active) continue;
          const d = wrap(c.s - v.s, L);
          if (d >= 4 && d <= 26) { target = 0; rate = 3.4; break; }
        }
        v.v += (target - v.v) * Math.min(1, rate * dt);
        if (target === 0 && v.v < 0.05) v.v = 0;
      }
      for (const v of vs) {
        v.s = wrap(v.s + v.v * dt, L);
        road.table.posAt(v.s, _p);
        road.table.posAt(v.s + 2.5, _p2);
        v.mesh.position.copy(_p);
        v.mesh.rotation.y = Math.atan2(_p2.x - _p.x, _p2.z - _p.z);
      }
    }
  }

  // expose the asphalt centerlines (one TrackTable per ROADS entry) so other
  // systems — e.g. cars.js's drivable street cars — can snap to the road network.
  return { update, crossingSpots, tables: roads.map((r) => r.table) };
}
