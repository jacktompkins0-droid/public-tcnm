// roads.js — road loops draped over the terrain, moving low-poly traffic,
// and grade crossings with alternately-flashing red lights. Cars stop for
// trains at active crossings and queue up behind each other.
import * as THREE from 'three';
import { wrap, smoothstep, mergeParts, PART_MAT, mulberry32 } from './util.js';
import { TrackTable } from './track.js';
import { ROADS, AUSTIN_GRID, LANE_W, COUNTRY_HALF, DIVIDED } from './route.js';
import { heightAt, meshHeightAt, railsNear, addRoadClear } from './world.js';
import { makeGlowTexture } from './nightlife.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { roadCarGeometry, ROADCAR_PAINT, ROADCAR_TRIM, setRoadCarNight } from './gfx/roadcar.js';

const ASPHALT_TINT = 0x62656b;   // multiplies the shared asphalt texture (gfx/city.js)
const DASH_YELLOW = 0xe7c63e;
const ROAD_HALF_W = COUNTRY_HALF;   // (Dec 2026) a two-lane country road, 11 m wide, made for 18-wheelers (was 7 m)
export const ROAD_MAX_HALF = Math.max(COUNTRY_HALF, DIVIDED.half);

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// scratch
const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _t = new THREE.Vector3();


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
const OVERS = [];                                  // { x, z, half, ramp, rampB, width, deckY }
// A bridge runs along x unless it is given dir: [ux, uz] (a unit vector the way the road runs over it). ramp is the
// approach behind it, rampB (if given) the one ahead of it, so a bridge can come down sooner on one side (onto an island).
const _ax = (o) => o.dir || [1, 0];
const rampOf = (o, al) => (al > 0 ? o.rampB ?? o.ramp : o.ramp);
function liftOver(x, z, y) {
  for (const o of OVERS) {
    const [ux, uz] = _ax(o), dx = x - o.x, dz = z - o.z, al = dx * ux + dz * uz, ac = -dx * uz + dz * ux, r = rampOf(o, al);
    if (Math.abs(al) >= o.half + r || Math.abs(ac) > o.width / 2 + 14) continue;
    const k = 1 - smoothstep(o.half, o.half + r, Math.abs(al));
    y += (Math.max(o.deckY, y) - y) * k;
  }
  return y;
}
// the road surface height on a bridge at (x, z), or null when (x, z) is not on one
export function overY(x, z) {
  for (const o of OVERS) {
    const [ux, uz] = _ax(o), dx = x - o.x, dz = z - o.z, al = dx * ux + dz * uz, ac = -dx * uz + dz * ux;
    if (Math.abs(ac) < o.width / 2 + 1 && Math.abs(al) < o.half + rampOf(o, al)) return liftOver(o.x + al * ux, o.z + al * uz, heightAt(x, z) + 0.12);
  }
  return null;
}
function buildOverBridge(o) {
  const parts = [], CONC = 0xb4b1a9, DARK = 0x8f8c85;
  const step = 6, L = o.half + o.ramp, LB = o.half + (o.rampB ?? o.ramp), [ux, uz] = _ax(o), ry = Math.atan2(-uz, ux);
  // (along, across) on the bridge -> world x, z
  const W = (al, ac) => [o.x + al * ux - ac * uz, o.z + al * uz + ac * ux];
  const gAt = (al) => { const [x, z] = W(al, 0); return heightAt(x, z); };
  const yAt = (al) => { const [x, z] = W(al, 0); return liftOver(x, z, heightAt(x, z) + 0.12); };
  const put = (geo, color, al, y, ac, rz) => { const [x, z] = W(al, ac); parts.push({ geo, color, x, y, z, ry, rz }); };
  for (let a = -L; a < LB; a += step) {
    const ac0 = a + step / 2, g = gAt(ac0), y = yAt(ac0), y0 = yAt(a), y1 = yAt(a + step);
    const clear = y - g, tilt = Math.atan2(y1 - y0, step);
    if (clear < 0.35) continue;
    const [cx, cz] = W(ac0, 0), onRails = railsNear(cx, cz, 11).length > 0;
    if (clear < 3.2 && !onRails) put(B(step + 0.1, clear + 1.2, o.width), CONC, ac0, y - 0.12 - (clear + 1.2) / 2, 0, tilt);   // ramp: a solid approach
    else {
      put(B(step + 0.15, 0.9, o.width), CONC, ac0, y - 0.58, 0, tilt);                                 // deck
      for (const sd of [-1, 1]) put(B(step + 0.15, 1.5, 0.5), DARK, ac0, y - 1.1, sd * (o.width / 2 - 1.6), tilt);   // girders
    }
    for (const sd of [-1, 1]) {                                                                                    // parapets and a rail
      put(B(step + 0.15, 0.85, 0.3), 0xc9c6bf, ac0, y + 0.3, sd * (o.width / 2 - 0.15), tilt);
      put(B(step + 0.15, 0.08, 0.08), 0x6b7078, ac0, y + 1.05, sd * (o.width / 2 - 0.15), tilt);
    }
    put(B(step + 0.15, 0.85, 0.6), 0xc9c6bf, ac0, y + 0.3, 0, tilt);                 // the concrete barrier between the two carriageways
  }
  for (let a = -L; a <= LB; a += 22) {                                                                 // piers, kept off the tracks
    const g = gAt(a), y = yAt(a), [px, pz] = W(a, 0);
    if (y - g < 3.2 || railsNear(px, pz, 7 + o.width * 0.25).length) continue;
    for (const sd of [-1, 1]) put(new THREE.CylinderGeometry(0.7, 0.7, y - g, 14), CONC, a, g + (y - g) / 2 - 0.6, sd * o.width * 0.28, 0);
    put(B(1.6, 1.0, o.width - 2), CONC, a, y - 1.6, 0, 0);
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

// Downtown Austin draws its own streets: a road that runs into town narrows to the street's width there and its
// lines stop at the edge (the city paints its own).
const CITY = {
  x0: AUSTIN_GRID.avenues[0] - 16, x1: AUSTIN_GRID.avenues[AUSTIN_GRID.avenues.length - 1] + 12,
  z0: AUSTIN_GRID.streets[0] - 6, z1: AUSTIN_GRID.streets[AUSTIN_GRID.streets.length - 1] + 12,
};
const inCity = (x, z) => x > CITY.x0 && x < CITY.x1 && z > CITY.z0 && z < CITY.z1;
const cityOut = (x, z) => Math.max(CITY.x0 - x, x - CITY.x1, CITY.z0 - z, z - CITY.z1);   // metres outside the town (< 0 inside)
// a road's half-width at (x, z): full width out in the country, easing down to its old in-town width over 40 m at the edge of town
const TOWN_HALF = 3.5;                                // in town a road keeps the width it always had there (the city draws the streets)
function halfAtFn(full) {
  return (x, z) => TOWN_HALF + (full - TOWN_HALF) * smoothstep(0, 40, cityOut(x, z));
}

// The asphalt: a ribbon following the road table, flat across between the edges. Where the land rises beside the road
// an edge is lifted to stay above it (the road tips a little, as on a hillside), and where the road stands above the
// land a gravel shoulder slopes down to it, so it never floats. On a bridge the deck carries it and nothing is added.
const VERGE = 0x8a8170;
// the ground as it is drawn (the terrain is a 9 m grid of flat triangles), or the true height if that is higher
const groundAt = (x, z) => Math.max(heightAt(x, z), meshHeightAt(x, z));
function buildRoadSurface(table, halfAt) {
  const n = Math.max(8, Math.round(table.L / 5));
  const verts = new Float32Array((n + 1) * 2 * 3);
  const skirt = [];                                   // [x, y, z] x4 per station: left out, left edge, right edge, right out
  const skirtRail = [];                               // [left, right]: a rail beside this station's verge
  const right = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * table.L;
    table.posAt(s, _p);
    table.tanAt(s, _t);
    right.set(_t.z, 0, -_t.x);
    const rl = right.length() || 1;
    right.multiplyScalar(1 / rl);
    const hw = halfAt(_p.x, _p.z), bridge = overY(_p.x, _p.z) != null, o = i * 6;
    const lx = _p.x - right.x * hw, lz = _p.z - right.z * hw, rx = _p.x + right.x * hw, rz = _p.z + right.z * hw;
    let ly = _p.y, ry = _p.y;
    const gl = groundAt(lx, lz), gr = groundAt(rx, rz);
    if (!bridge) {
      // the drawn ground can bulge up between the centre line and an edge: lift the whole cross-section over it
      let lift = 0;
      for (const f of [-0.5, 0, 0.5]) lift = Math.max(lift, groundAt(_p.x + right.x * hw * f, _p.z + right.z * hw * f) + 0.1 - _p.y);
      ly = Math.max(ly + lift, gl + 0.1); ry = Math.max(ry + lift, gr + 0.1);
    }
    verts[o] = lx; verts[o + 1] = ly; verts[o + 2] = lz;
    verts[o + 3] = rx; verts[o + 4] = ry; verts[o + 5] = rz;
    const sx = (k) => [_p.x + right.x * k, _p.z + right.z * k];
    const [lox, loz] = sx(-hw - 2.2), [rox, roz] = sx(hw + 2.2);
    const drop = !bridge && !inCity(_p.x, _p.z);
    // no gravel slope where a track runs beside the road (at a crossing): it would bury the rails and their ballast
    skirtRail.push([railsNear((lx + lox) / 2, (lz + loz) / 2, 2.6).length > 0, railsNear((rx + rox) / 2, (rz + roz) / 2, 2.6).length > 0]);
    skirt.push([[lox, drop ? Math.min(ly, heightAt(lox, loz) - 0.25) : ly - 0.3, loz], [lx, ly - 0.01, lz], [rx, ry - 0.01, rz], [rox, drop ? Math.min(ry, heightAt(rox, roz) - 0.25) : ry - 0.3, roz]]);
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
  // the gravel shoulders, sloping from each edge down to the ground (only where the road stands above it)
  const sp = [], sc = [], si = [], vc = new THREE.Color(VERGE);
  for (const st of skirt) for (const q of st) { sp.push(q[0], q[1], q[2]); sc.push(vc.r, vc.g, vc.b); }
  for (let i = 0; i < n; i++) {
    const a = i * 4, b = (i + 1) * 4;
    const lUp = skirt[i][1][1] - skirt[i][0][1] > 0.12 || skirt[i + 1][1][1] - skirt[i + 1][0][1] > 0.12;
    const rUp = skirt[i][2][1] - skirt[i][3][1] > 0.12 || skirt[i + 1][2][1] - skirt[i + 1][3][1] > 0.12;
    if (lUp && !skirtRail[i][0] && !skirtRail[i + 1][0]) si.push(a, b, a + 1, a + 1, b, b + 1);
    if (rUp && !skirtRail[i][1] && !skirtRail[i + 1][1]) si.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
  }
  if (si.length) {
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    g2.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    const u2 = []; for (let i = 0; i < sp.length; i += 3) u2.push(sp[i] / GROUND_TILE.gravel, sp[i + 2] / GROUND_TILE.gravel);
    g2.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2));
    g2.setIndex(si);
    g2.computeVertexNormals();
    const verge = new THREE.Mesh(g2, groundMaterial('gravel'));
    verge.material.side = THREE.DoubleSide;
    verge.receiveShadow = true;
    mesh.add(verge);
  }
  return mesh;
}

// Lane lines, in US style. A two-lane country road: a dashed yellow centre line (3 m dashes, 9 m gaps) and solid white
// edge lines with the shoulders outside them. One carriageway of a divided highway (all its traffic one way): a dashed
// white line between its two lanes, a solid yellow line on the left (the barrier side) and a solid white one on the right.
const LINE_W = 0.15;
const lineMats = {
  white: new THREE.MeshLambertMaterial({ color: 0xeeeeea, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  yellow: new THREE.MeshLambertMaterial({ color: DASH_YELLOW, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
};
const dashGeoW = new THREE.BoxGeometry(LINE_W, 0.03, 3.0);
const dashGeoY = new THREE.BoxGeometry(LINE_W, 0.03, 3.0);
// the height of the surface at offset k across from the centre line (the same lift the asphalt gets at its edges)
function surfY(table, s, k, halfAt) {
  table.posAt(s, _p); table.tanAt(s, _t);
  const l = Math.hypot(_t.x, _t.z) || 1, x = _p.x + (_t.z / l) * k, z = _p.z - (_t.x / l) * k;
  if (overY(_p.x, _p.z) != null) return _p.y;
  // (the same lift buildRoadSurface gives the cross-section and its edges)
  const hw = halfAt(_p.x, _p.z), f = Math.min(1, Math.abs(k) / hw), rx = _t.z / l, rz = -_t.x / l;
  let lift = 0;
  for (const g of [-0.5, 0, 0.5]) lift = Math.max(lift, groundAt(_p.x + rx * hw * g, _p.z + rz * hw * g) + 0.1 - _p.y);
  const yc = _p.y + lift, ge = Math.max(yc, groundAt(_p.x + rx * Math.sign(k) * hw, _p.z + rz * Math.sign(k) * hw) + 0.1);
  return yc + (ge - yc) * f;
}
function buildMarkings(table, divided, halfAt) {
  const g = new THREE.Group();
  // dashes (instanced)
  const offD = 0, count = Math.max(1, Math.floor(table.L / 12));
  const inst = new THREE.InstancedMesh(divided ? dashGeoW : dashGeoY, divided ? lineMats.white : lineMats.yellow, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const s = i * 12 + 1.5;
    table.posAt(s, _p); table.tanAt(s, _t);
    const y = surfY(table, s, offD, halfAt);
    table.posAt(s, _p);
    e.set(-Math.atan2(_t.y, Math.hypot(_t.x, _t.z)), Math.atan2(_t.x, _t.z), 0, 'YXZ');
    q.setFromEuler(e);
    pos.set(_p.x, y + 0.03, _p.z);
    m.compose(pos, q, inCity(_p.x, _p.z) ? zero : one);
    inst.setMatrixAt(i, m);
  }
  inst.receiveShadow = true;
  g.add(inst);
  // solid lines: thin ribbons at a fixed offset from the centre line
  const solid = (k, mat) => {
    const n = Math.max(8, Math.round(table.L / 4)), P = [], I = [];
    let at = 0;
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * table.L;
      table.posAt(s, _p); table.tanAt(s, _t);
      const l = Math.hypot(_t.x, _t.z) || 1, rx = _t.z / l, rz = -_t.x / l, y = surfY(table, s, k, halfAt) + 0.025;
      table.posAt(s, _p);
      P.push(_p.x + rx * (k - LINE_W / 2), y, _p.z + rz * (k - LINE_W / 2), _p.x + rx * (k + LINE_W / 2), y, _p.z + rz * (k + LINE_W / 2));
      if (i > 0 && !inCity(_p.x, _p.z)) { const a = (i - 1) * 2, b = i * 2; I.push(a, b, a + 1, a + 1, b, b + 1); }
      at++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setIndex(I); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true;
    g.add(mesh);
  };
  const edge = LANE_W + 0.1;
  // (k > 0 is to the LEFT of the way traffic runs here: the right vector below is (t.z, -t.x))
  if (divided) { solid(edge, lineMats.yellow); solid(-edge, lineMats.white); }
  else { solid(-edge, lineMats.white); solid(edge, lineMats.white); }
  return g;
}

// The concrete barrier down the middle of a divided highway (a "Jersey" barrier: 0.81 m tall, 0.6 m wide at the foot,
// 0.15 m at the top), swept along the highway's centre line. It stops short of level crossings (each carriageway has its
// own gates there), at the ends, in town, and on bridges (the deck has its own).
const JERSEY = [[-0.3, 0], [-0.28, 0.08], [-0.17, 0.33], [-0.075, 0.81], [0.075, 0.81], [0.17, 0.33], [0.28, 0.08], [0.3, 0]];
function buildMedian(points, spots, gaps = []) {
  const line = densifyXZ(points, 4);
  const lastSeg = Math.max(1, Math.ceil(Math.hypot(points[0][0] - points[points.length - 1][0], points[0][1] - points[points.length - 1][1]) / 4));
  line.length = Math.max(0, line.length - lastSeg);    // (densifyXZ closes the loop; this line is open: drop the way back)
  line.push(points[points.length - 1]);
  const pos = [], col = [], idx = [], cc = new THREE.Color(0xc9c6bf);
  let run = null, at = 0;
  const L = line.reduce((acc, p, i) => acc + (i ? Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0);
  for (let i = 0; i < line.length; i++) {
    const [x, z] = line[i];
    if (i) at += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]);
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1, rx = uz / l, rz = -ux / l;
    const ok = at > 14 && at < L - 14 && !inCity(x, z) && cityOut(x, z) > 30 && overY(x, z) == null &&
      !spots.some((c) => Math.hypot(c.x - x, c.z - z) < (c.halfSpan || 0) + 26) &&
      !gaps.some((g) => Math.hypot(g[0] - x, g[1] - z) < g[2]);          // a gap where trucks turn left across it (the supply chain's side roads)
    if (!ok) { run = null; continue; }
    const y = heightAt(x, z) + 0.1, base = pos.length / 3;
    for (const [px, py] of JERSEY) { pos.push(x + rx * px, y + py, z + rz * px); col.push(cc.r, cc.g, cc.b); }
    if (run != null) for (let k = 0; k < JERSEY.length - 1; k++) { const p0 = run + k, p1 = base + k; idx.push(p0, p1, p0 + 1, p0 + 1, p1, p1 + 1); }
    run = base;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, PART_MAT);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// --- vehicles ---------------------------------------------------------------
const VEHICLE_COLORS = [0xb3161c, 0x2d5fa8, 0xe9e9e6, 0x2b6b3a, 0x1d1f24, 0x8a8f96, 0xd8d8d8, 0x5b6068, 0xc9a227, 0x23324a];

// a vehicle from the shared builder (gfx/roadcar.js): the lighter version, paint and trim as two meshes that
// share their geometry with every other vehicle of the same kind and colour. Forward = +Z, wheels on y = 0.
const TRAFFIC_KINDS = [['sedan', 0.34], ['suv', 0.5], ['pickup', 0.68], ['van', 0.78], ['truck', 0.93], ['bus', 1.01]];
// out on the open road there are more trucks and fewer buses
const HIGHWAY_KINDS = [['sedan', 0.3], ['suv', 0.46], ['pickup', 0.64], ['van', 0.74], ['truck', 0.97], ['bus', 1.01]];
function makeVehicle(rng, open = false) {
  const color = VEHICLE_COLORS[Math.floor(rng() * VEHICLE_COLORS.length)];
  const kind = rng(), type = (open ? HIGHWAY_KINDS : TRAFFIC_KINDS).find((k) => kind < k[1])[0];
  const parts = roadCarGeometry(type, color), S = parts.S;
  const mesh = new THREE.Group();
  const paint = new THREE.Mesh(parts.paint, ROADCAR_PAINT), trim = new THREE.Mesh(parts.trim, ROADCAR_TRIM);
  paint.castShadow = true;
  mesh.add(paint, trim);
  mesh.rotation.order = 'YXZ';   // heading first, then nose up/down on hills and crossing ramps
  // the glow round the lamps after dark (forward = +Z): warm at the front, red at the back
  const head = new THREE.Mesh(glowQuadGeo, headlightMat);
  head.scale.set(S.W + 0.5, 0.8, 1);
  head.position.set(0, S.clear + 0.5, S.L / 2 + 0.12);
  const tail = new THREE.Mesh(glowQuadGeo, taillightMat);
  tail.scale.set(S.W + 0.3, 0.55, 1);
  tail.position.set(0, S.clear + 0.55, -S.L / 2 - 0.12);
  tail.rotation.y = Math.PI;
  mesh.add(head, tail);
  return { mesh, len: S.L, type };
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

// how far either side of its line a ROADS entry's asphalt reaches at (x, z) (dev/overlap/check.js asks this)
export function roadReachAt(road, x, z) {
  if (road.city || inCity(x, z)) return 0;            // (in town: the city's streets, checked on their centre lines as before)
  return halfAtFn(road.divided ? DIVIDED.half : ROAD_HALF_W)(x, z);
}

// Keep the trees, bushes and rocks the world scatters off every country road and highway (and their verges). Called
// before the scenery is laid out (main.js), from the same points the roads are built on.
export function planRoadClear() {
  for (const road of ROADS) {
    if (road.city) continue;
    const r = (road.divided ? DIVIDED.half : ROAD_HALF_W) + 5;
    for (const [x, z] of densifyXZ(road.points, 5)) addRoadClear(x, z, r);
  }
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
    const divided = !!road.divided;                 // one side of this loop is one carriageway of a divided highway
    const halfRoad = city ? AUSTIN_GRID.roadHalf : divided ? DIVIDED.half : ROAD_HALF_W;
    const halfAt = halfAtFn(halfRoad);
    // traffic keeps to the right-hand lane; on a divided highway a car may pass in the left one
    const lane = city ? halfRoad / 2 : LANE_W / 2;
    let dense = densifyXZ(road.points, city ? 10 : road.over ? 14 : 35);

    // bridges on this road: the deck clears the highest rail under it by 7.8 m
    const myOvers = (road.over || []).map((o) => {
      let top = -Infinity;
      const [ux, uz] = _ax(o);
      for (let a = -o.half; a <= o.half; a += 4) for (const r of railsNear(o.x + a * ux, o.z + a * uz, 12)) if (r.y < heightAt(r.x, r.z) + 12) top = Math.max(top, r.y);   // (not a line far up in the air)
      const ov = { width: 17.6, ...o, deckY: (top > -Infinity ? top : heightAt(o.x, o.z)) + 7.8 };
      if (o.deck != null) ov.deckY = Math.max(ov.deckY, o.deck);
      OVERS.push(ov);
      return ov;
    });
    // where does this road cross the rails? (not where it goes over them on a bridge)
    const found = findCrossings(dense).filter((f) =>
      !crossingSpots.some((c) => Math.hypot(c.x - f.x, c.z - f.z) < 12) &&
      !myOvers.some((o) => Math.hypot(o.x - f.x, o.z - f.z) < o.half + Math.max(o.ramp, o.rampB ?? 0)));
    const spots = found.map((f) => {
      // The centre line only tells where the rails cross the MIDDLE of the road. A track crossing at a slant (or a turnout
      // next to the crossing) meets the road's edges further along, so look across the whole width and make the crossing
      // (and its concrete deck) cover every rail on it, re-centred on them.
      {
        const lx = f.uz, lz = -f.ux, hw = (city ? AUSTIN_GRID.roadHalf : halfRoad) + 0.6;
        let lo = -f.halfSpan, hi = f.halfSpan;
        for (let a = -f.halfSpan - 16; a <= f.halfSpan + 16; a += 0.5) for (let k = -hw; k <= hw; k += 1) {
          const x = f.x + f.ux * a + lx * k, z = f.z + f.uz * a + lz * k;
          for (const r of railsNear(x, z, 0.75)) if (Math.abs(r.y - heightAt(r.x, r.z)) < 2.2) { if (a < lo) lo = a; if (a > hi) hi = a; }
        }
        const mid = (lo + hi) / 2;
        f = { ...f, x: f.x + f.ux * mid, z: f.z + f.uz * mid, at: f.at + mid, halfSpan: (hi - lo) / 2 };
      }
      const far = f.halfSpan + 15;
      const yA = heightAt(f.x - f.ux * far, f.z - f.uz * far), yB = heightAt(f.x + f.ux * far, f.z + f.uz * far);
      return {
        x: f.x, z: f.z, roadYaw: Math.atan2(f.ux, f.uz), ux: f.ux, uz: f.uz, at: f.at,
        halfSpan: f.halfSpan, halfRoad, railY: f.railY, roadY: (yA + yB) / 2 + 0.12,
        city, walk: city ? AUSTIN_GRID.walk : 0, road: road.id, active: false, oneWay: divided, laneW: LANE_W,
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
      group.add(buildRoadSurface(table, halfAt));
      group.add(buildMarkings(table, divided, halfAt));
    }
    if (road.median) group.add(buildMedian(road.median, spots, road.gaps));

    const entry = { id: road.id, table, vehicles: [], crossings: [], lane, divided, halfRoad, city, speed: road.speed };
    roads.push(entry);

    for (const c of spots) {
      c.s = table.closestS(c.x, c.z);
      // the surface height d metres along the road from the crossing, k across (+k toward the median): crossings.js
      // stands the median kerb and the RXR markings of a 4-lane crossing on it
      if (divided) c.surfAt = (d, k) => surfY(table, ((c.s + d) % table.L + table.L) % table.L, k, halfAt);
      entry.crossings.push(c);
      crossings.push(c);
      crossingSpots.push(c);
    }

    // traffic — busiest on the highway, the freeways and downtown. Out of town there are more trucks, and on a divided
    // highway each vehicle has a lane: 0 the right (slow) lane, 1 the left one, which cars pull into to pass.
    const count = road.id === 'highway' ? 8 : city ? Math.max(4, Math.round(table.L / 190)) : divided ? Math.max(4, Math.round(table.L / 260)) : (spots.length ? 3 : 2);
    for (let i = 0; i < count; i++) {
      const veh = makeVehicle(rng, !city);
      const mesh = veh.mesh;
      const s = wrap(((i + 0.2 + rng() * 0.6) / count) * table.L, table.L);
      const big = veh.len > 6.5;
      const baseSpeed = road.speed * (big ? 0.82 : 0.8 + 0.4 * rng());
      mesh.traverse((m) => { if (m.isMesh) { m.userData.noCull = true; m.__noCull = true; } });   // it moves: never hidden as a far-away thing
      group.add(mesh);
      const v = { mesh, s, v: baseSpeed, baseSpeed, len: veh.len, big, ln: 0, lnX: 0 };
      entry.vehicles.push(v);
      placeVehicle(entry, v);
    }
  }

  // a car sits in its lane of its road, pointing along it (lane 0 is the right-hand one; lnX eases between lanes)
  function placeVehicle(road, v) {
    if (v.rig) { v.rig.place(v.at, v.s); return; }
    road.table.posAt(v.s, _p);
    road.table.posAt(v.s + 2.5, _p2);
    const dx = _p2.x - _p.x, dz = _p2.z - _p.z;
    const l = Math.hypot(dx, dz) || 1;
    const off = road.lane - v.lnX * LANE_W;
    v.mesh.position.set(_p.x - (dz / l) * off, _p.y, _p.z + (dx / l) * off);
    v.mesh.rotation.y = Math.atan2(dx, dz);
    v.mesh.rotation.x = -Math.atan2(_p2.y - _p.y, l);
  }

  // 18-wheelers on the open roads: the shared semi builder (gfx/semitruck.js, Volt Motors Semis and long-nose diesels with
  // dry vans, reefers and containers). The kingpin rides the lane at v.s, the trailer's wheels follow behind; v.c is how
  // far the rig's middle is ahead of its kingpin. Loaded on its own, so the roads still work without it.
  import('./gfx/semitruck.js').then((mod) => {
    const SEMI_COLORS = [0xf1f2f3, 0x8c1c1c, 0x1d3f8a, 0x16181c, 0xe7e4dc, 0x2b6b3a, 0xc9a227];
    for (const road of roads) {
      if (road.city) continue;
      // (the Rosso Racing 18-wheelers, mod.FERRARI_RIG: the two on Rosso Racing Road to the Rosso Racing Warehouse near San Antonio, and
      // one more out on the highway that passes it; they take no numbers from the seed, so the other trucks stay as they were)
      const L = road.table.L, n0 = road.divided ? Math.max(2, Math.round(L / 650)) : (L > 1500 ? 1 : 0);
      // (the same for the Blue Pink Racing 18-wheelers, mod.ALPINE_RIG, on Blue Pink Racing Road between the Aspen Freight Yard and the Blue Pink Racing Warehouse)
      const team = road.id === 'supply-alpine' ? mod.ALPINE_RIG : mod.FERRARI_RIG;
      const ferAll = (road.id === 'supply-ferrari' || road.id === 'supply-alpine') && team, n = n0 + (road.id === 'highway' && mod.FERRARI_RIG ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const fer = ferAll || i >= n0;
        const kind = fer ? 'diesel' : mod.SEMI_KINDS[Math.floor(rng() * mod.SEMI_KINDS.length)];
        const rig = fer ? mod.buildSemi({ ...team, lod: true, fixed: true }) : mod.buildSemi({ kind, color: SEMI_COLORS[Math.floor(rng() * SEMI_COLORS.length)], trailer: mod.TRAILER_KINDS[Math.floor(rng() * mod.TRAILER_KINDS.length)], lod: true, fixed: true });
        rig.group.traverse((m) => { if (m.isMesh) { m.userData.noCull = true; m.__noCull = true; } });
        group.add(rig.group);
        const v = { mesh: rig.group, rig, s: wrap(((i + 0.55) / n) * L + 40, L), v: 0, baseSpeed: road.speed * 0.8, len: rig.length, c: (rig.front + rig.rear) / 2, big: true, ln: 0, lnX: 0 };
        v.v = v.baseSpeed;
        v.at = (s) => {                                  // a point in this rig's lane, s metres along the road
          const q = wrap(s, L); road.table.posAt(q, _p); road.table.posAt(wrap(q + 1.5, L), _p2);
          const dx = _p2.x - _p.x, dz = _p2.z - _p.z, l = Math.hypot(dx, dz) || 1, off = road.lane - v.lnX * LANE_W;
          return { x: _p.x - (dz / l) * off, y: _p.y, z: _p.z + (dx / l) * off };
        };
        // keep clear of the vehicles already on the road
        for (let k = 0; k < 40 && road.vehicles.some((o) => Math.abs(wrap(o.s + (o.c || 0) - v.s - v.c + L / 2, L) - L / 2) < (o.len + v.len) / 2 + 8); k++) v.s = wrap(v.s + 25, L);
        road.vehicles.push(v);
        placeVehicle(road, v);
      }
    }
  }).catch(() => {});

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
    headlightMat.opacity = nightness * 0.6;
    taillightMat.opacity = nightness * 0.45;
    setRoadCarNight(nightness);

    // (each crossing's `active` flag is set by crossings.js, which works the
    // lights, bell and gates — traffic below just obeys it)

    // traffic — skip highways you can't see
    for (const road of roads) {
      if (cull && !roadNear(road, px, pz, r2)) continue;
      const L = road.table.L;
      const vs = road.vehicles;
      for (const v of vs) {
        let target = v.baseSpeed, rate = 0.9;
        // follow the vehicle ahead in the same lane (bumper to bumper, so a long truck is given its length)
        const ahead = (lnSel) => {
          let gap = Infinity, lead = null;
          for (const o of vs) {
            if (o === v || (road.divided && o.ln !== lnSel && Math.abs(o.lnX - lnSel) > 0.6)) continue;
            const g = wrap(o.s + (o.c || 0) - v.s - (v.c || 0), L) - (o.len + v.len) / 2;
            if (g < gap) { gap = g; lead = o; }
          }
          return { gap, lead };
        };
        const behind = (lnSel) => {
          let gap = Infinity;
          for (const o of vs) { if (o === v || (o.ln !== lnSel && Math.abs(o.lnX - lnSel) > 0.6)) continue; gap = Math.min(gap, wrap(v.s + (v.c || 0) - o.s - (o.c || 0), L) - (o.len + v.len) / 2); }
          return gap;
        };
        let { gap, lead } = ahead(v.ln);
        if (road.divided) {
          // pull out to pass a slower vehicle, and back in to the right once clear (trucks stay right)
          if (v.ln === 0 && !v.big && lead && gap < 30 && lead.baseSpeed < v.baseSpeed - 0.8 && ahead(1).gap > 40 && behind(1) > 18) v.ln = 1;
          else if (v.ln === 1 && ahead(0).gap > 45 && behind(0) > 14) v.ln = 0;
          ({ gap, lead } = ahead(v.ln));
        }
        if (lead && gap < 10 + v.v * 0.6 && lead.v < target) { target = lead.v * (gap < 5 ? 0.6 : 1); rate = 3.0; }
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
        v.lnX += (v.ln - v.lnX) * Math.min(1, dt * 0.9);
        placeVehicle(road, v);
      }
    }
  }

  // expose the asphalt centerlines (one TrackTable per ROADS entry) so other
  // systems — e.g. cars.js's drivable street cars — can snap to the road network.
  return { update, crossingSpots, overY, tables: roads.map((r) => r.table), roads };
}
