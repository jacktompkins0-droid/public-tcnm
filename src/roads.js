// roads.js — road loops draped over the terrain, moving low-poly traffic,
// and grade crossings with alternately-flashing red lights. Cars stop for
// trains at active crossings and queue up behind each other.
import * as THREE from 'three';
import { wrap, smoothstep, mergeParts, PART_MAT, mulberry32 } from './util.js';
import { TrackTable } from './track.js';
import { ROADS, AUSTIN_GRID } from './route.js';
import { heightAt, railsNear } from './world.js';
import { makeGlowTexture } from './nightlife.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';

const ASPHALT_TINT = 0x62656b;   // multiplies the shared asphalt texture (gfx/city.js)
const DASH_YELLOW = 0xe7c63e;
const ROAD_HALF_W = 3.5;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// scratch
const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _t = new THREE.Vector3();

// shared geometry
const dashGeo = new THREE.BoxGeometry(1.8, 0.04, 0.3);
const dashMat = new THREE.MeshLambertMaterial({ color: DASH_YELLOW, flatShading: true });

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

// --- bridges: where a road is listed with `over`, it climbs over the rails there instead of crossing them ---
const OVERS = [];                                  // { x, z, half, ramp, width, deckY }
function liftOver(x, z, y) {
  for (const o of OVERS) {
    const d = Math.hypot(x - o.x, z - o.z);
    if (d >= o.half + o.ramp) continue;
    const k = 1 - smoothstep(o.half, o.half + o.ramp, d);
    y += (Math.max(o.deckY, y) - y) * k;
  }
  return y;
}
// the road surface height on a bridge at (x, z), or null when (x, z) is not on one
export function overY(x, z) {
  for (const o of OVERS) if (Math.abs(z - o.z) < o.width / 2 + 1 && Math.abs(x - o.x) < o.half + o.ramp) return liftOver(x, o.z, heightAt(x, z) + 0.12);
  return null;
}
function buildOverBridge(o) {
  const parts = [], CONC = 0xb4b1a9, DARK = 0x8f8c85;
  const step = 6, L = o.half + o.ramp;
  for (let x = o.x - L; x < o.x + L; x += step) {
    const xc = x + step / 2, g = heightAt(xc, o.z), y = liftOver(xc, o.z, g + 0.12), y0 = liftOver(x, o.z, heightAt(x, o.z) + 0.12), y1 = liftOver(x + step, o.z, heightAt(x + step, o.z) + 0.12);
    const clear = y - g, tilt = Math.atan2(y1 - y0, step);
    if (clear < 0.35) continue;
    const onRails = railsNear(xc, o.z, 11).length > 0;
    if (clear < 3.2 && !onRails) parts.push({ geo: B(step + 0.1, clear + 1.2, o.width), color: CONC, x: xc, y: y - 0.12 - (clear + 1.2) / 2, z: o.z, rz: tilt });   // ramp: a solid approach
    else {
      parts.push({ geo: B(step + 0.15, 0.9, o.width), color: CONC, x: xc, y: y - 0.58, z: o.z, rz: tilt });                                 // deck
      for (const s of [-1, 1]) parts.push({ geo: B(step + 0.15, 1.5, 0.5), color: DARK, x: xc, y: y - 1.1, z: o.z + s * (o.width / 2 - 1.6), rz: tilt });   // girders
    }
    for (const s of [-1, 1]) {                                                                                    // parapets and a rail
      parts.push({ geo: B(step + 0.15, 0.85, 0.3), color: 0xc9c6bf, x: xc, y: y + 0.3, z: o.z + s * (o.width / 2 - 0.15), rz: tilt });
      parts.push({ geo: B(step + 0.15, 0.08, 0.08), color: 0x6b7078, x: xc, y: y + 1.05, z: o.z + s * (o.width / 2 - 0.15), rz: tilt });
    }
    parts.push({ geo: B(step + 0.15, 0.3, 0.6), color: 0xc9c6bf, x: xc, y: y + 0.03, z: o.z, rz: tilt });                 // the strip between the two carriageways
  }
  for (let x = o.x - L; x <= o.x + L; x += 22) {                                                                  // piers, kept off the tracks
    const g = heightAt(x, o.z), y = liftOver(x, o.z, g + 0.12);
    if (y - g < 3.2 || railsNear(x, o.z, 7).length) continue;
    for (const s of [-1, 1]) parts.push({ geo: new THREE.CylinderGeometry(0.7, 0.7, y - g, 14), color: CONC, x, y: g + (y - g) / 2 - 0.6, z: o.z + s * 5 });
    parts.push({ geo: B(1.6, 1.0, o.width - 2), color: CONC, x, y: y - 1.6, z: o.z });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true;
  return m;
}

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
  // the same world-space asphalt as the city streets, so the two join without a seam
  const uv = new Float32Array((n + 1) * 4), col = new Float32Array((n + 1) * 6);
  const c = new THREE.Color(ASPHALT_TINT);
  for (let i = 0; i < (n + 1) * 2; i++) {
    uv[i * 2] = verts[i * 3] / GROUND_TILE.asphalt; uv[i * 2 + 1] = verts[i * 3 + 2] / GROUND_TILE.asphalt;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, groundMaterial('asphalt'));
  mesh.receiveShadow = true;
  return mesh;
}

const CITY = {
  x0: AUSTIN_GRID.avenues[0] - 16, x1: AUSTIN_GRID.avenues[AUSTIN_GRID.avenues.length - 1] + 12,
  z0: AUSTIN_GRID.streets[0] - 6, z1: AUSTIN_GRID.streets[AUSTIN_GRID.streets.length - 1] + 12,
};
// dashed yellow centerline as one InstancedMesh per road
function buildCenterline(table) {
  const count = Math.max(1, Math.floor(table.L / 9));
  const inst = new THREE.InstancedMesh(dashGeo, dashMat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  const hide = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < count; i++) {
    const s = i * 9;
    table.posAt(s, _p);
    table.tanAt(s, _t);
    // dash long axis (x = 1.8) turned to run along the road tangent
    e.set(0, Math.atan2(_t.x, _t.z) + Math.PI / 2, 0);
    q.setFromEuler(e);
    p.set(_p.x, _p.y + 0.1, _p.z);
    // inside downtown Austin the city paints its own lines
    const inTown = _p.x > CITY.x0 && _p.x < CITY.x1 && _p.z > CITY.z0 && _p.z < CITY.z1;
    m.compose(p, q, inTown ? hide : sc);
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
  mesh.rotation.order = 'YXZ';   // heading first, then nose up/down on hills and crossing ramps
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

// --- where a road meets the railway -------------------------------------------------
// Nobody lists crossings by hand any more. Each road's centre line is walked
// and every place it passes over a track ON THE LEVEL becomes a crossing with
// lights, a bell and gates (crossings.js). Rails on a bridge above the road, or
// in a tunnel below it, are left alone. Tracks close together (a double main,
// a yard throat) become ONE wide crossing.
const _ct = new THREE.Vector3();
function findCrossings(line) {
  const hits = [];
  const prev = new Map();   // track -> { off, at, x, z } at the previous step
  const n = line.length;
  let at = 0;
  for (let i = 0; i < n; i++) {
    const a = line[i], b = line[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    const steps = Math.max(1, Math.ceil(len / 1.5));
    const step = len / steps;
    for (let k = 0; k < steps; k++) {
      const x = a[0] + ux * step * k, z = a[1] + uz * step * k, here = at + step * k;
      const near = railsNear(x, z, 7);
      for (const e of near) {
        e.t.tanAt(e.s, _ct);
        const tl = Math.hypot(_ct.x, _ct.z) || 1;
        const tx = _ct.x / tl, tz = _ct.z / tl;
        const off = (x - e.x) * tz - (z - e.z) * tx;   // signed distance from that track's centre line
        const p = prev.get(e.t);
        if (p && here - p.at < step * 1.6 && p.off * off <= 0 && Math.abs(p.off) + Math.abs(off) > 1e-6) {
          // not a crossing if the road merely runs alongside
          if (Math.abs(ux * tx + uz * tz) < 0.94) {
            const f = Math.abs(p.off) / (Math.abs(p.off) + Math.abs(off));
            hits.push({ at: p.at + (here - p.at) * f, x: p.x + (x - p.x) * f, z: p.z + (z - p.z) * f, y: e.y, ux, uz });
          }
        }
        prev.set(e.t, { off, at: here, x, z });
      }
    }
    at += len;
  }
  // on the level only
  const level = hits.filter((h) => {
    const g = heightAt(h.x, h.z);
    return h.y - g < 2.2 && g - h.y < 1.5;
  });
  level.sort((p, q) => p.at - q.at);
  const groups = [];
  for (const h of level) {
    const g = groups[groups.length - 1];
    if (g && h.at - g.hi <= 24) { g.hi = h.at; g.last = h; g.railY = Math.max(g.railY, h.y); }
    else groups.push({ lo: h.at, hi: h.at, first: h, last: h, railY: h.y });
  }
  return groups.map((g) => ({
    at: (g.lo + g.hi) / 2,
    x: (g.first.x + g.last.x) / 2, z: (g.first.z + g.last.z) / 2,
    ux: g.first.ux, uz: g.first.uz,
    halfSpan: (g.hi - g.lo) / 2, railY: g.railY,
  }));
}

// add centre-line points at given distances along a closed [x,z] loop, dropping
// any original point that sits within `clear` of one (so the road's shape
// through a crossing is set by the points placed for it)
function withStations(line, stations, clear = 4) {
  const st = stations.slice().sort((p, q) => p - q);
  const out = [];
  const n = line.length;
  let at = 0, si = 0;
  for (let i = 0; i < n; i++) {
    const a = line[i], b = line[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let near = false;
    for (const d of st) if (Math.abs(d - at) < clear) { near = true; break; }
    if (!near) out.push(a);
    while (si < st.length && st[si] < at + len) {
      if (st[si] >= at) {
        const f = len > 1e-6 ? (st[si] - at) / len : 0;
        out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
      si++;
    }
    at += len;
  }
  return out;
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
    const city = !!road.city;                       // a city street: the city draws its surface
    const halfRoad = city ? AUSTIN_GRID.roadHalf : ROAD_HALF_W;
    const lane = halfRoad / 2;                      // traffic keeps to the right-hand lane
    let dense = densifyXZ(road.points, city ? 10 : road.over ? 14 : 35);

    // bridges on this road: the deck clears the highest rail under it by 7.8 m
    const myOvers = (road.over || []).map((o) => {
      let top = -Infinity;
      for (let x = o.x - o.half; x <= o.x + o.half; x += 4) for (const r of railsNear(x, o.z, 12)) top = Math.max(top, r.y);
      const ov = { width: 17.6, ...o, deckY: (top > -Infinity ? top : heightAt(o.x, o.z)) + 7.8 };
      OVERS.push(ov);
      return ov;
    });
    // where does this road cross the rails? (not where it goes over them on a bridge)
    const found = findCrossings(dense).filter((f) =>
      !crossingSpots.some((c) => Math.hypot(c.x - f.x, c.z - f.z) < 12) &&
      !myOvers.some((o) => Math.hypot(o.x - f.x, o.z - f.z) < o.half + o.ramp));
    const spots = found.map((f) => {
      const far = f.halfSpan + 15;
      const yA = heightAt(f.x - f.ux * far, f.z - f.uz * far), yB = heightAt(f.x + f.ux * far, f.z + f.uz * far);
      return {
        x: f.x, z: f.z, roadYaw: Math.atan2(f.ux, f.uz), ux: f.ux, uz: f.uz, at: f.at,
        halfSpan: f.halfSpan, halfRoad, railY: f.railY, roadY: (yA + yB) / 2 + 0.12,
        city, walk: city ? AUSTIN_GRID.walk : 0, road: road.id, active: false,
      };
    });
    // centre-line points that carry the road up to the rails and down again
    if (spots.length) {
      const stations = [];
      for (const c of spots) for (const d of [-11, -6.5, -2.2, 0, 2.2, 6.5, 11]) stations.push(c.at + (d ? Math.sign(d) * (c.halfSpan + Math.abs(d)) : 0));
      dense = withStations(dense, stations);
    }

    // rough polyline length -> sample count for the table
    let per = 0;
    for (let i = 0; i < dense.length; i++) {
      const a = dense[i], b = dense[(i + 1) % dense.length];
      per += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const pts3 = dense.map(([x, z]) => {
      let y = heightAt(x, z) + 0.12;
      // climb to railhead level at this road's crossings (rails stay just proud of the surface)
      for (const c of spots) {
        const d = Math.hypot(x - c.x, z - c.z);
        const k = 1 - smoothstep(c.halfSpan + 2.2, c.halfSpan + 10, d);
        if (k > 0) y += (c.railY - (city ? 0.03 : 0.07) - y) * k;
      }
      if (myOvers.length) y = liftOver(x, z, y);
      return [x, y, z];
    });
    const samples = Math.max(512, Math.min(4096, Math.round(per)));
    const table = new TrackTable(pts3, samples);

    for (const o of myOvers) group.add(buildOverBridge(o));
    if (!city) {
      group.add(buildRoadSurface(table));
      group.add(buildCenterline(table));
    }

    const entry = { table, vehicles: [], crossings: [], lane };
    roads.push(entry);

    for (const c of spots) {
      c.s = table.closestS(c.x, c.z);
      entry.crossings.push(c);
      crossings.push(c);
      crossingSpots.push(c);
    }

    // traffic — busiest on the highway and downtown
    const count = road.id === 'highway' ? 8 : city ? Math.max(4, Math.round(table.L / 190)) : (spots.length ? 3 : 2);
    for (let i = 0; i < count; i++) {
      const mesh = makeVehicle(rng);
      const s = wrap(((i + 0.2 + rng() * 0.6) / count) * table.L, table.L);
      const baseSpeed = road.speed * (0.8 + 0.4 * rng());
      mesh.traverse((m) => { if (m.isMesh) { m.userData.noCull = true; m.__noCull = true; } });   // it moves: never hidden as a far-away thing
      group.add(mesh);
      const v = { mesh, s, v: baseSpeed, baseSpeed };
      entry.vehicles.push(v);
      placeVehicle(entry, v);
    }
  }

  // a car sits in the right-hand lane of its road, pointing along it
  function placeVehicle(road, v) {
    road.table.posAt(v.s, _p);
    road.table.posAt(v.s + 2.5, _p2);
    const dx = _p2.x - _p.x, dz = _p2.z - _p.z;
    const l = Math.hypot(dx, dz) || 1;
    v.mesh.position.set(_p.x - (dz / l) * road.lane, _p.y, _p.z + (dx / l) * road.lane);
    v.mesh.rotation.y = Math.atan2(dx, dz);
    v.mesh.rotation.x = -Math.atan2(_p2.y - _p.y, l);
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
    const cull = px != null;
    const r2 = 1700 * 1700;

    // headlights/taillights come on as it gets dark
    headlightMat.opacity = nightness;
    taillightMat.opacity = nightness * 0.8;

    // (each crossing's `active` flag is set by crossings.js, which works the
    // lights, bell and gates — traffic below just obeys it)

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
        // stop at the line while a crossing ahead has its gates down
        for (const c of road.crossings) {
          if (!c.active) continue;
          const d = wrap(c.s - v.s, L);
          if (d >= c.halfSpan + 9 && d <= c.halfSpan + 34) { target = 0; rate = 3.4; break; }
        }
        v.v += (target - v.v) * Math.min(1, rate * dt);
        if (target === 0 && v.v < 0.05) v.v = 0;
      }
      for (const v of vs) {
        v.s = wrap(v.s + v.v * dt, L);
        placeVehicle(road, v);
      }
    }
  }

  // expose the asphalt centerlines (one TrackTable per ROADS entry) so other
  // systems — e.g. cars.js's drivable street cars — can snap to the road network.
  return { update, crossingSpots, overY, tables: roads.map((r) => r.table) };
}
