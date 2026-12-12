// alaska-towns.js — the depots and towns of the Frontier Railroad.
//
//   Anchorage    the 1942 concrete depot (three storeys in the middle, two-storey wings), its platform and canopy,
//                the forecourt and car park, First Avenue and a few blocks of downtown behind it; across the
//                tracks the engine shop with an engine standing outside, fuel tanks and a sand tower
//   Talkeetna    a small wooden depot and a main street of log and false-front buildings
//   Denali Park  the depot, the log visitor centre, the park's sign, the tour buses and a car park
//   Healy        the coal loadout over the mine spur: a tipple on legs, the conveyor up to it, the stockpile
//   Fairbanks    the depot (a long hall of timber and stone with a glass gable), platform, car park, freight shed
//   Seward       the depot beside the port, and the main street of the town
//
// Everything is laid out in the line's own measure: `al` metres ALONG the track from the station (north is
// positive) and `out` metres to the side the depot stands on (negative = the other side of the rails), looked
// up from the track itself, so platforms follow the rails round a bend and nothing can land on them.
// Buildings are the old-west kit's (gfx/oldwest.js: a Site per town is a handful of merged meshes), the city
// blocks gfx/city.js, the sheds gfx/shed.js, parked cars gfx/roadcar.js fleets, people gfx/human.js crowd
// parts (instanced). Platforms and paved yards are concrete slabs you can stand on; buildings have blockers.
//
// The land beside the line lies 1.2 m under the rails. A station's platform, depot and forecourt stand on one
// level slab at platform height, with fill sloping down to the land round it; streets and the buildings along
// them stand on the land itself.
//
// LAZY AND CULLED: buildAlaskaTowns() builds nothing but an empty group. Each town is built the first time
// the camera comes within BUILD_R of it (one town a frame at most) and hidden again beyond HIDE_R; its people
// and cars show within DETAIL_R. See docs/alaska-buildout.md for what alaska-boot.js has to call.

import * as THREE from 'three';
import * as K from './gfx/oldwest.js';
import { Site } from './gfx/oldwest.js';
import { buildBlock, buildTower } from './gfx/city.js';
import { buildShed } from './gfx/shed.js';
import { roadCarFleet, ROADCAR_COLORS } from './gfx/roadcar.js';
import { npcBodyGeo, npcArmGeo, CHAR_MAT } from './gfx/human.js';
import { mulberry32 } from './util.js';
import { buildARRGP40 } from './alaska-stock.js';
import { buildSternwheeler } from './gfx/sternwheeler.js';

const BUILD_R = 1500, HIDE_R = 1700, DETAIL_R = 420;
// (the kit's flat colours are not gamma-corrected: they show lighter than their hex, so these are chosen dark)
const CONC = 0x55534c, ASPH = 0x1a1b1d, GRAVEL = 0x3d3a31, CREAM = 0xe7e0cc, STEEL = 0x6f757c, BLUE = 0x12305f, YELLOW = 0xf6c21c, FILL = 0x25271b, LINE = 0xc9c9c4, YLINE = 0xb8900f, APRON = 0x4a4944, PAD = 0x444543;
const ARR_PAL = { body: 0xd9cfae, trim: 0x1f3a66, accent: 0x1f3a66 };
const PX = K.PXM, rgb = K.rgb;
const F0 = Site.frame(0, 0, 0, 0), UV1 = [0, 0, 1, 1];
const _p = new THREE.Vector3(), _t = new THREE.Vector3();
const shade = (c, k) => { const r = Math.round(((c >> 16) & 255) * k), g = Math.round(((c >> 8) & 255) * k), b = Math.round((c & 255) * k); return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b); };

// A point `al` metres along the track from station `a` and `out` metres to `side` of it (negative: the other
// side of the rails): its place, the rail height there, the way the track runs (tx, tz), the way "out" points
// (nx, nz), and the turn that faces a building there AT THE TRACK.
function trackPoint(a, side, al, out = 0) {
  const T = a.table, s = a.s + al, sc = Math.max(0.5, Math.min(T.L - 0.5, s)), e = s - sc;
  T.posAt(sc, _p); T.tanAt(sc, _t);
  const l = Math.hypot(_t.x, _t.z) || 1, tx = _t.x / l, tz = _t.z / l, nx = tz * side, nz = -tx * side, f = out < 0 ? -1 : 1;
  return { x: _p.x + tx * e + nx * out, z: _p.z + tz * e + nz * out, y: _p.y, tx, tz, nx, nz, yaw: Math.atan2(-nx * f, -nz * f) };
}
// which way something faces: a number = turned that much from facing the track; 'n' = up the line (toward
// Fairbanks), 's' = down the line, 'out' = its back to the track
const yawOf = (p, turn) => (turn === 'n' ? Math.atan2(p.tx, p.tz) : turn === 's' ? Math.atan2(-p.tx, -p.tz) : turn === 'out' ? p.yaw + Math.PI : p.yaw + (turn || 0));

// ------------------------------------------------------------------ people (instanced crowd parts)
const LOOKS = [
  { shirt: 0xb3261e, pants: 0x2f3a4a, skin: 0xf0c8a0, cap: 0x1f3a66, prop: 'suitcase' },
  { shirt: 0x2d5fa8, pants: 0x3b3a3a, skin: 0xa9744f, cap: 0xd9d2c0, prop: 'camera' },
  { shirt: 0x3f7a35, pants: 0x4a3b2c, skin: 0xe0b184, cap: 0x6b3a1e, hair: 'long' },
  { shirt: 0xe08a1e, pants: 0x23324a, skin: 0xd9a066, cap: 0x2b2b30 },
  { shirt: 0x6a4a8a, pants: 0x2a2a30, skin: 0xf0c8a0, cap: 0xc48a3a, hair: 'long', prop: 'camera' },
  { shirt: 0x1f3a66, pants: 0x1f2a3a, skin: 0xe0b184, cap: 0x1f3a66 },          // railroad staff, in blue
];
const lookGeo = [];
function personGeo(i) {
  if (!lookGeo[i]) {
    const body = npcBodyGeo(LOOKS[i]), arm = npcArmGeo(LOOKS[i]);
    arm.translate(0.245, 1.04, 0);
    const n = body.attributes.position.count + arm.attributes.position.count, g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) { const arr = new Float32Array(n * 3); arr.set(body.attributes[name].array, 0); arr.set(arm.attributes[name].array, body.attributes[name].array.length); g.setAttribute(name, new THREE.BufferAttribute(arr, 3)); }
    g.computeBoundingSphere();
    body.dispose(); arm.dispose();
    lookGeo[i] = g;
  }
  return lookGeo[i];
}
// list: [{ x, y, z, yaw, look }] -> a group of instanced meshes, one per look
function crowd(list) {
  const g = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  LOOKS.forEach((_, li) => {
    const mine = list.filter((f) => f.look % LOOKS.length === li);
    if (!mine.length) return;
    const inst = new THREE.InstancedMesh(personGeo(li), CHAR_MAT, mine.length);
    mine.forEach((f, i) => { const k = 1.12 + ((i * 7 + li * 3) % 5) * 0.02; e.set(0, f.yaw, 0); m.compose(p.set(f.x, f.y, f.z), q.setFromEuler(e), s.set(k, k, k)); inst.setMatrixAt(i, m); });
    inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere(); inst.castShadow = true;
    g.add(inst);
  });
  return g;
}

// ------------------------------------------------------------------ the kit one town is built with
function makeKit(S, town, env) {
  const { a, side, rng } = town, shift = town.def.shift || 0, cars = {}, folk = [], extras = [], probes = [];
  const pt = (al, out = 0) => trackPoint(a, side, al - shift, out);
  const gy = (x, z) => env.groundAt(x, z);
  // a flat-coloured quad (world coordinates) that shows toward the direction (dx, dy, dz), whatever order its corners come in
  const toward = (A, B, C, D, col, dx, dy, dz) => {
    const ax = B[0] - A[0], ay = B[1] - A[1], az = B[2] - A[2], bx = D[0] - A[0], by = D[1] - A[1], bz = D[2] - A[2];
    if ((ay * bz - az * by) * dx + (az * bx - ax * bz) * dy + (ax * by - ay * bx) * dz < 0) S.quad('paint', F0, A, D, C, B, UV1, col); else S.quad('paint', F0, A, B, C, D, UV1, col);
  };
  const k = {
    pt, rng, S, side, probes,
    // the height of the drawn ground: at a point given along / out (plus a little, to lie on it), or under a point of a frame
    ground(al, out, lift = 0) { const p = pt(al, out); return gy(p.x, p.z) + lift; },
    groundUnder(F, lx, lz) { const p = Site.at(F, lx, 0, lz); return gy(p[0], p[2]); },
    // a quad given in a frame's own coordinates, showing away from the point `from` (also in the frame)
    quadOut(F, q, col, from) {
      const P = q.map((v) => Site.at(F, v[0], v[1], v[2])), O = Site.at(F, from[0], from[1], from[2]);
      toward(P[0], P[1], P[2], P[3], col, (P[0][0] + P[1][0] + P[2][0] + P[3][0]) / 4 - O[0], (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4 - O[1], (P[0][2] + P[1][2] + P[2][2] + P[3][2]) / 4 - O[2]);
    },
    // a wheel (or a drum lying down): its axle along the frame's x
    wheel(F, cx, cy, cz, r, w, col, seg = 12) {
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, P = (an, x) => [cx + x, cy + Math.sin(an) * r, cz + Math.cos(an) * r];
        k.quadOut(F, [P(a0, -w / 2), P(a0, w / 2), P(a1, w / 2), P(a1, -w / 2)], col, [cx, cy, cz]);
        for (const e of [-1, 1]) k.quadOut(F, [[cx + e * w / 2, cy, cz], P(a0, e * w / 2), P(a1, e * w / 2), P(a1, e * w / 2)], col, [cx, cy, cz]);
      }
    },
    // A concrete slab that follows the track: al0..al1 along it, out0..out1 from it, its top `top` above the rail.
    // Round it the fill slopes down into the ground (`run` metres out for a `skirt` of depth; 0 = a wall, which
    // is what the edge beside the track always is). It can be stood on.
    // o = { step, skirt, run, farRun, farCol, skirtCol, under (a thickness: it gets an underside), walk }
    slab(al0, al1, out0, out1, top, col, o = {}) {
      const n = Math.max(1, Math.ceil((al1 - al0) / (o.step || 8))), drop = o.skirt ?? 2.6, sg = out1 < out0 ? -1 : 1, run = o.run ?? 0;
      const nearRun = Math.abs(out0) < 4.5 ? 0 : (o.nearRun ?? run), farRun = o.farRun ?? run, sc = o.skirtCol ?? (run ? FILL : shade(col, 0.82)), fc = o.farCol ?? sc;
      let A0 = null, B0 = null, a0 = null, b0 = null, p0 = 0;
      for (let i = 0; i <= n; i++) {
        const al = al0 + (al1 - al0) * i / n, pa = pt(al, out0), pb = pt(al, out1), y = pa.y + top, ox = pa.nx * sg, oz = pa.nz * sg;
        const A = [pa.x, y, pa.z], B = [pb.x, y, pb.z];
        const fa = [pa.x - ox * nearRun, y - drop, pa.z - oz * nearRun], fb = [pb.x + ox * farRun, y - drop, pb.z + oz * farRun];      // the feet of the slopes
        if (drop > 1) probes.push([fa[0], fa[2], fa[1], y, 'slab'], [fb[0], fb[2], fb[1], y, 'slab']);
        if (i) {
          S.quad('paint', F0, A0, A, B, B0, UV1, col, true);
          if (drop) { toward(a0, fa, A, A0, nearRun ? sc : shade(col, 0.82), -ox, 0.4, -oz); toward(b0, fb, B, B0, fc, ox, 0.4, oz); }
          if (o.under) { const u = (P) => [P[0], P[1] - o.under, P[2]]; toward(u(A0), u(A), u(B), u(B0), shade(col, 0.7), 0, -1, 0); }
          if (o.walk !== false) { const m = pt((al + p0) / 2, (out0 + out1) / 2); S.walkables.push([m.x, m.z, m.yaw, (al - p0) / 2 + 0.15, Math.abs(out1 - out0) / 2, m.y + top]); }
        }
        if (drop && (i === 0 || i === n)) {
          const e = i ? 1 : -1, ea = [fa[0] + e * pa.tx * run, fa[1], fa[2] + e * pa.tz * run], eb = [fb[0] + e * pa.tx * run, fb[1], fb[2] + e * pa.tz * run];
          toward(ea, eb, B, A, sc, e * pa.tx, 0.4, e * pa.tz);
          if (run) {                                                                                         // the corners
            // (o.join[0] / [1]: another slab carries on from this end along the same track-side edge. Its side face
            // covers this corner, and the two lay in one plane and flickered, so this one is left out.)
            if (!(nearRun === 0 && o.join && o.join[i ? 1 : 0])) toward(A, fa, ea, ea, sc, e * pa.tx - ox, 0.4, e * pa.tz - oz);
            toward(B, fb, eb, eb, fc, e * pa.tx + ox, 0.4, e * pa.tz + oz);
          }
        }
        A0 = A; B0 = B; a0 = fa; b0 = fb; p0 = al;
      }
    },
    // paint on a slab: a strip of colour lying just over its top (a road, parking bays, the platform's edge line)
    paint(al0, al1, out0, out1, top, col) { k.slab(al0, al1, out0, out1, top + 0.05, col, { skirt: 0, walk: false, step: 6 }); },
    // a frame on a slab (its floor at `top` above the rail). turn: see yawOf (0 = its front faces the track)
    on(al, out, top, turn = 0) { const p = pt(al, out); return Site.frame(p.x, p.y + top, p.z, yawOf(p, turn)); },
    // a frame on open ground for a building w wide by d deep: high enough to clear the ground under all of it, on a footing
    stand(al, out, w, d, turn = 0, foot = 0x3d3b36, depth = 3) {
      const p = pt(al, out), yaw = yawOf(p, turn), y = env.groundTop(p.x, p.z, yaw, w / 2 + 0.4, d / 2 + 0.4) + 0.12;
      const F = Site.frame(p.x, y, p.z, yaw);
      if (!depth) return F;
      S.box(F, 0, -depth / 2, 0, w + 0.3, depth, d + 0.3, foot);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const q = Site.at(F, sx * w / 2, 0, sz * d / 2); probes.push([q[0], q[2], y - depth, y, 'stand']); }
      return F;
    },
    // ground that follows the lie of the land (a gravel street, a road): corners in along / out
    drape(al0, al1, out0, out1, col, surf = 'dirt', lift = 0.12, step = 2.5) {
      const na = Math.max(1, Math.round(Math.abs(al1 - al0) / step)), no = Math.max(1, Math.round(Math.abs(out1 - out0) / step)), P = [];
      for (let i = 0; i <= na; i++) { P.push([]); for (let j = 0; j <= no; j++) { const p = pt(al0 + (al1 - al0) * i / na, out0 + (out1 - out0) * j / no); P[i].push([p.x, gy(p.x, p.z) + lift, p.z]); } }
      for (let i = 0; i < na; i++) for (let j = 0; j < no; j++) S.quad(surf, F0, P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], [i * 0.6, j * 0.6, (i + 1) * 0.6, (j + 1) * 0.6], col, true);
    },
    // a steel lamp mast with an arm reaching toward the track (or away from it: reach < 0), standing at height y
    mast(al, out, y, h = 7.5, reach = 1.6) {
      const p = pt(al, out), F = Site.frame(p.x, y, p.z, p.yaw);
      S.tube(F, 0, 0, 0, 0.13, 0.08, h, STEEL, 8, 'iron');
      S.box(F, 0, h - 0.05, reach / 2, 0.09, 0.09, Math.abs(reach), STEEL, 0, 'iron');
      S.box(F, 0, h - 0.12, reach, 0.34, 0.12, 0.7, 0x3a3d42, 0, 'iron');
      k.quadOut(F, [[-0.13, h - 0.19, reach - 0.28], [0.13, h - 0.19, reach - 0.28], [0.13, h - 0.19, reach + 0.28], [-0.13, h - 0.19, reach + 0.28]], 0xfff3c4, [0, h, reach]);
      S.lamp(F, 0, h - 0.3, reach);
      S.blockers.push([p.x, p.z, p.yaw, 0.2, 0.2, y + h]);
    },
    // a flat canopy over the platform on steel posts: posts stand at `outPost`, the roof covers out0..out1
    canopy(al0, al1, out0, out1, outPost, top, h = 4.3) {
      const n = Math.max(1, Math.round((al1 - al0) / 7.5));
      for (let i = 0; i <= n; i++) {
        const al = al0 + (al1 - al0) * i / n, F = k.on(al, outPost, top), zin = -(out1 - outPost), zout = outPost - out0;
        S.tube(F, 0, 0, 0, 0.14, 0.14, h, BLUE, 8, 'iron');
        S.box(F, 0, h + 0.1, (zin + zout) / 2, 0.22, 0.26, zout - zin, BLUE, 0, 'iron');                  // the cross arm
        S.beam(F, [0, h - 1.1, 0.1], [0, h, 1.5], 0.1, BLUE, 'iron');
        if (i % 2 === 0) { S.box(F, 0, h - 0.08, zout * 0.5, 0.3, 0.08, 1.2, 0xfff3c4); S.lamp(F, 0, h - 0.3, zout * 0.5); }
        const p = pt(al, outPost); S.blockers.push([p.x, p.z, p.yaw, 0.2, 0.2, p.y + top + h]);
      }
      k.slab(al0 - 0.6, al1 + 0.6, out0, out1, top + h + 0.48, 0x80848a, { skirt: 0.25, under: 0.25, walk: false, step: 7.5 });
    },
    // a name board on two posts, lettered on both faces: yellow on blue
    board(al, out, y, text, w = 4.2, turn = 'n') {
      const F = k.on(al, out, 0, turn); F.y = y;
      for (const sx of [-w / 2 + 0.1, w / 2 - 0.1]) S.box(F, sx, 1.3, 0, 0.12, 2.6, 0.12, 0x2a3140);
      for (const face of [0, Math.PI]) S.front(Site.sub(F, 0, 0, 0, face), -w / 2, 1.75, w / 2, 2.55, 0.07, (g, W, H) => { g.fillStyle = rgb(BLUE); g.fillRect(0, 0, W, H); g.strokeStyle = rgb(YELLOW); g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8); K.paintLetters(g, text, W / 2, H / 2 + 1, W - 26, H * 0.6, rgb(YELLOW), 'rgba(0,0,0,0.35)'); }, 0.75, 'board|' + text);
    },
    // parked cars: type, a place, a height, and a turn (see yawOf: 0 = nose toward the track)
    car(type, al, out, y, turn = 0, color = null) { const p = pt(al, out); (cars[type] || (cars[type] = [])).push({ x: p.x, y, z: p.z, yaw: yawOf(p, turn), color: color ?? ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)] }); },
    // a row of parking bays along the track (2.9 m each) with cars in some of them
    carRow(al0, al1, out, y, turn, fill = 0.7, type = null) { for (let al = al0; al <= al1; al += 2.9) if (rng() < fill) k.car(type || ['sedan', 'suv', 'pickup', 'suv', 'pickup', 'electric'][Math.floor(rng() * 6)], al, out, y, turn); },
    // the white lines of a row of bays: from out0 to out1, one every 2.9 m
    bays(al0, al1, out0, out1, top) { for (let al = al0; al <= al1 + 0.01; al += 2.9) k.paint(al - 0.07, al + 0.07, out0, out1, top + 0.03, LINE); },
    // someone standing: turn 0 = facing the track
    person(al, out, y, turn = 0, look = null) { const p = pt(al, out); folk.push({ x: p.x, y, z: p.z, yaw: yawOf(p, turn), look: look ?? Math.floor(rng() * 5) }); },
    // any other model (a city block, a shed, an engine): stood at a frame; kept with the town
    add(obj, F, detail = false) { obj.position.set(F.x, F.y, F.z); obj.rotation.y = F.yaw; extras.push({ obj, detail }); return obj; },
    block(F, hw, hd, top) { S.blockers.push([F.x, F.z, F.yaw, hw, hd, F.y + top]); },
    finish(group, detail) {
      for (const [type, list] of Object.entries(cars)) { const f = roadCarFleet(type, list); f.name = 'alaska-cars-' + type; detail.add(f); }
      if (folk.length) { const c = crowd(folk); c.name = 'alaska-folk'; detail.add(c); }
      for (const x of extras) (x.detail ? detail : group).add(x.obj);
      return { cars: Object.values(cars).reduce((n, l) => n + l.length, 0), people: folk.length };
    },
  };
  return k;
}

// ------------------------------------------------------------------ painted fronts
// a steel-sashed window: dark glass in small panes
function sash(g, x, y, w, h, cols = 3, rows = 4) {
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, '#31414d'); gr.addColorStop(0.5, '#46596a'); gr.addColorStop(1, '#222e38');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(205,220,232,0.14)'; g.beginPath(); g.moveTo(x + w * 0.5, y); g.lineTo(x + w * 0.85, y); g.lineTo(x + w * 0.35, y + h); g.lineTo(x, y + h); g.fill();
  g.strokeStyle = '#2a2f33'; g.lineWidth = 2.5; g.strokeRect(x, y, w, h); g.lineWidth = 1.5;
  for (let i = 1; i < cols; i++) { g.beginPath(); g.moveTo(x + w * i / cols, y); g.lineTo(x + w * i / cols, y + h); g.stroke(); }
  for (let i = 1; i < rows; i++) { g.beginPath(); g.moveTo(x, y + h * i / rows); g.lineTo(x + w, y + h * i / rows); g.stroke(); }
  return [x, y, w, h];
}
// One wall of the Anchorage depot: smooth cream concrete, tall window bays between plain piers (the windows of
// each storey joined by dark panels into one upright strip), three grooves under the parapet, a darker base.
// o = { floors, bays, doors: [bay, …], name, nameY, nameH, seed }
function moderneWall(g, W, H, o) {
  const rng = mulberry32(o.seed || 1), lit = [], FLOOR = 3.8, bw = W / o.bays, doors = o.doors || [];
  g.fillStyle = rgb(CREAM); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,80,60,${0.02 + rng() * 0.03})`; g.fillRect(rng() * W, 0, 6 + rng() * 30, H); }          // weather streaks
  g.fillStyle = rgb(0xb9b09c); g.fillRect(0, H - 0.8 * PX, W, 0.8 * PX);
  g.fillStyle = 'rgba(0,0,0,0.2)'; for (let k2 = 0; k2 < 3; k2++) g.fillRect(0, (0.26 + k2 * 0.16) * PX, W, 0.05 * PX);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, W, 0.1 * PX);
  for (let i = 0; i < o.bays; i++) {
    const cx = (i + 0.5) * bw, ww = Math.min(2.0 * PX, bw * 0.56), x = cx - ww / 2, yTop = H - (0.95 + (o.floors - 1) * FLOOR + 2.5) * PX, yBot = H - 0.95 * PX;
    if (i) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(i * bw - 0.04 * PX, 1.05 * PX, 0.08 * PX, H - 1.9 * PX); }                           // the joint between two piers
    g.fillStyle = '#5d665f'; g.fillRect(x - 0.14 * PX, yTop - 0.14 * PX, ww + 0.28 * PX, yBot - yTop + 0.14 * PX);                               // the recess
    for (let f = 0; f < o.floors; f++) {
      const wy = H - (0.95 + f * FLOOR + 2.5) * PX;
      if (f === 0 && doors.includes(i)) {
        g.fillStyle = '#2a2f33'; g.fillRect(x - 0.3 * PX, H - 3.45 * PX, ww + 0.6 * PX, 3.45 * PX);
        for (const dx of [0, 1]) { const r = [x - 0.2 * PX + dx * (ww / 2 + 0.2 * PX), H - 3.3 * PX, ww / 2, 3.2 * PX]; sash(g, ...r, 1, 3); lit.push(r); }
        g.fillStyle = '#b89a3a'; g.fillRect(cx - 0.05 * PX, H - 1.5 * PX, 0.1 * PX, 0.6 * PX);
        continue;
      }
      const r = sash(g, x, wy, ww, 2.5 * PX, 3, 5);
      if (rng() < 0.7) lit.push(r);
      if (f < o.floors - 1) { g.fillStyle = '#39443f'; g.fillRect(x, wy - 1.3 * PX, ww, 1.3 * PX); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2; g.strokeRect(x, wy - 1.3 * PX, ww, 1.3 * PX); }
    }
  }
  if (o.name) K.paintLetters(g, o.name, W / 2, H - (o.nameY ?? 4.2) * PX, W * 0.62, (o.nameH ?? 0.75) * PX, '#1c2b44', 'rgba(255,255,255,0.3)');     // raised metal letters
  return lit;
}
// a flat-roofed concrete block w by d by h, its four walls painted with moderneWall; front is +z
function moderneBlock(S, F, w, d, h, floors, o = {}) {
  const sc = 0.5, bays = Math.round(w / 4.2), ends = Math.max(2, Math.round(d / 4.2));
  const mid = bays % 2 ? [(bays - 1) / 2] : [bays / 2 - 1, bays / 2];
  S.front(Site.sub(F, 0, 0, d / 2), -w / 2, 0, w / 2, h, 0, (g, W, H) => moderneWall(g, W, H, { floors, bays, doors: o.door ? mid : [], name: o.name, nameY: o.nameY, nameH: o.nameH, seed: o.seed }), sc);
  S.front(Site.sub(F, 0, 0, -d / 2, Math.PI), -w / 2, 0, w / 2, h, 0, (g, W, H) => moderneWall(g, W, H, { floors, bays, doors: o.backDoor ? mid : [], name: o.backName, nameY: o.nameY, nameH: o.nameH, seed: (o.seed || 1) + 5 }), sc);
  for (const sx of [-1, 1]) if (!(sx < 0 ? o.noLeft : o.noRight)) S.front(Site.sub(F, sx * w / 2, 0, 0, sx * Math.PI / 2), -d / 2, 0, d / 2, h, 0, (g, W, H) => moderneWall(g, W, H, { floors, bays: ends, seed: (o.seed || 1) + 9 + sx }), sc);
  S.quad('paint', F, [-w / 2, h - 0.5, d / 2], [w / 2, h - 0.5, d / 2], [w / 2, h - 0.5, -d / 2], [-w / 2, h - 0.5, -d / 2], UV1, 0x55585c, true);       // the roof, inside the parapet
  for (const [x, z, bw, bd] of [[0, d / 2 - 0.15, w, 0.3], [0, -d / 2 + 0.15, w, 0.3], [w / 2 - 0.15, 0, 0.3, d], [-w / 2 + 0.15, 0, 0.3, d]]) S.box(F, x, h - 0.2, z, bw + 0.12, 0.66, bd + 0.12, 0xcfc8b4);   // the parapet and its coping
  const rng = mulberry32((o.seed || 1) * 7);
  for (let i = 0; i < Math.round(w / 9); i++) S.box(F, -w / 2 + 3 + rng() * (w - 6), h - 0.5 + 0.55, (rng() - 0.5) * (d - 4), 1.4 + rng(), 1.1, 1.2 + rng(), 0x8c9198);              // vents and fans on the roof
  S.blocker(F, 0, 0, w / 2 + 0.1, d / 2 + 0.1, h);
}

// A hall of timber and stone under one big gabled roof (the Fairbanks depot, the Denali visitor centre): stone
// to the sills, boards or logs above, wide eaves, and a cross gable in the middle of the front that is all glass.
// o = { w, d, h, roof, name, surf: 'clap' | 'log', glassW, pal }
function lodge(S, F, o) {
  const w = o.w, d = o.d, H = o.h ?? 4.4, rise = d * 0.36, z = d / 2, p = o.pal, gw = o.glassW ?? 9, E = H + 1.6, gr = gw * 0.3, gd = 3.2;
  const wallSurf = o.surf === 'log' ? 'log' : 'clap';
  const long = (G, mirror, cut) => S.front(G, -w / 2, 0, w / 2, H, 0, (g, W, Hp) => {
    const lit = [];
    K.paintSiding(g, 0, 0, W, Hp, p.body, o.surf === 'log' ? 'plank' : 'clap');
    if (o.surf === 'log') for (let y = 0; y < Hp; y += 21) { g.fillStyle = 'rgba(255,250,240,0.4)'; g.fillRect(0, y, W, 2.5); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y + 2.5, W, 2); }
    g.fillStyle = rgb(0x8a8479); g.fillRect(0, Hp - 1.0 * PX, W, 1.0 * PX);                                         // stone to the sills
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.5;
    for (let r = 0; r < 3; r++) for (let x = -0.3 * PX * (r % 2); x < W; x += 0.6 * PX) g.strokeRect(x, Hp - 1.0 * PX + r * 0.333 * PX, 0.6 * PX, 0.333 * PX);
    g.fillStyle = rgb(p.trim); g.fillRect(0, 0, W, 0.22 * PX);
    const n = Math.round(w / 3.4);
    for (let i = 0; i < n; i++) {
      const cx = W * (i + 0.5) / n;
      if (cut && Math.abs(cx - W / 2) < (gw / 2 + 0.6) * PX) continue;                                               // behind the glass gable
      if ((i + (mirror ? 2 : 0)) % 5 === 3) K.paintDoor(g, cx - 0.9 * PX, Hp - 2.3 * PX, 1.8 * PX, 2.3 * PX, p, { double: true, glass: true, color: p.accent, transom: 0.4 * PX });
      else lit.push(K.paintWindow(g, cx - 0.75 * PX, Hp - 3.0 * PX, 1.5 * PX, 1.9 * PX, p, { curtain: false }));
    }
    return lit;
  }, 0.5);
  long(Site.sub(F, 0, 0, z), false, true);
  long(Site.sub(F, 0, 0, -z, Math.PI), true, false);
  for (const sx of [-1, 1]) {
    const G = Site.sub(F, sx * w / 2, 0, 0, sx * Math.PI / 2);
    S.wall(wallSurf, G, -z, 0, z, 0, 1.0, H, p.body); S.wall('stone', G, -z, 0, z, 0, 0, 1.0, 0xffffff);
    S.gable(wallSurf, G, -z, 0, z, 0, H, H + rise, p.body);
    K.sideWindow(S, G, 0, 1.2, 0.02, 0, 1.4, 1.8, p, true);
    if (o.name) S.front(G, -2.6, H + 0.2, 2.6, H + 1.0, 0.06, (g, W, Hp) => { g.fillStyle = rgb(BLUE); g.fillRect(0, 0, W, Hp); g.strokeStyle = rgb(YELLOW); g.lineWidth = 4; g.strokeRect(4, 4, W - 8, Hp - 8); K.paintLetters(g, o.name, W / 2, Hp / 2 + 1, W - 26, Hp * 0.6, rgb(YELLOW), 'rgba(0,0,0,0.35)'); }, 0.75, 'lodge|' + o.name);
  }
  K.gableRoof(S, F, w, d, H, rise, { ridge: 'x', surf: 'tin', col: o.roof, over: 1.5, trim: p.trim });
  // the glass gable: a wall of glass standing forward of the hall under its own roof, on timber posts
  const C = Site.sub(F, 0, 0, z + gd / 2);
  S.front(Site.sub(C, 0, 0, gd / 2), -gw / 2, 0, gw / 2, E, 0, (g, W, Hp) => {
    g.fillStyle = rgb(p.trim); g.fillRect(0, 0, W, Hp);
    const lit = [], n = Math.round(gw / 1.8), top = o.name ? 0.95 * PX : 0.15 * PX, mid = top + (Hp - top) * 0.42;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const r = [W * i / n + 5, j ? mid + 4 : top, W / n - 10, j ? Hp - mid - 10 : mid - top - 4]; sash(g, ...r, 1, 1); lit.push(r); }
    g.fillStyle = rgb(p.accent); g.fillRect(W / 2 - 1.0 * PX, Hp - 2.35 * PX, 2.0 * PX, 2.35 * PX); sash(g, W / 2 - 0.9 * PX, Hp - 2.25 * PX, 0.85 * PX, 2.1 * PX, 1, 1); sash(g, W / 2 + 0.05 * PX, Hp - 2.25 * PX, 0.85 * PX, 2.1 * PX, 1, 1);
    if (o.name) K.paintLetters(g, o.name, W / 2, 0.5 * PX, W * 0.86, 0.5 * PX, '#f3ecd8', 'rgba(0,0,0,0.4)');
    return lit;
  }, 0.5);
  S.gable(wallSurf, C, -gw / 2, gd / 2, gw / 2, gd / 2, E, E + gr, p.body);
  for (const sx of [-1, 1]) {
    S.wall(wallSurf, C, sx * gw / 2, sx > 0 ? gd / 2 : -gd / 2, sx * gw / 2, sx > 0 ? -gd / 2 : gd / 2, 0, E, p.body);
    // the cheek: the bit of side wall that stands above the hall's own roof
    const zr = z * (1 - (E - H) / rise), A = [sx * gw / 2, H, z], B = [sx * gw / 2, E, z], D = [sx * gw / 2, E, zr];
    S.tri(wallSurf, F, ...(sx > 0 ? [A, D, B] : [A, B, D]), [[0, 0], [1, 0.4], [0, 0.4]], p.body);
    S.box(C, sx * (gw / 2 + 0.25), E / 2, gd / 2 + 0.25, 0.4, E, 0.4, 0x6b4a2e);
  }
  K.gableRoof(S, Site.sub(F, 0, 0, (z + gd) / 2), gw, z + gd, E, gr, { surf: 'tin', col: o.roof, over: 0.9, trim: p.trim });
  K.chimney(S, F, w * 0.32, -d * 0.2, H + rise * 0.5, 2.4, 0x8a8479);
  S.blocker(F, 0, 0, w / 2 + 0.1, d / 2 + 0.1, H + rise); S.blocker(C, 0, 0, gw / 2 + 0.3, gd / 2 + 0.3, E + gr);
}

// a platform with a white edge and a yellow line, lamps down its length
function platform(k, al0, al1, out1, top, col = CONC, lamps = true, join) {
  k.slab(al0, al1, 2.3, out1, top, col, { run: 2.5, join });
  k.paint(al0, al1, 2.3, 2.5, top, LINE); k.paint(al0, al1, 2.9, 3.15, top, YLINE);
  if (lamps) for (let al = al0 + 6; al < al1 - 3; al += 24) k.mast(al, out1 - 0.45, k.pt(al).y + top, 6.2, 1.3);
}
// a departure board on two posts on a platform: DEPARTURES and the trains that call here, yellow on black (the times
// themselves are shown on screen when you walk up: alaska-boot.js tickBoard)
function departuresBoard(k, S, al, out, top, lines) {
  const F = k.on(al, out, top, 'n'), w = 2.6;
  for (const sx of [-w / 2 + 0.12, w / 2 - 0.12]) S.box(F, sx, 1.4, 0, 0.12, 2.8, 0.12, 0x2a3140, 0, 'iron');
  S.box(F, 0, 2.55, 0, w, 1.5, 0.22, 0x15171a);
  for (const face of [0, Math.PI]) S.front(Site.sub(F, 0, 0, 0, face), -w / 2 + 0.08, 1.88, w / 2 - 0.08, 3.22, 0.12, (g, W, H) => {
    g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f6c21c'; g.fillRect(6, H * 0.21, W - 12, 2);
    K.paintLetters(g, 'DEPARTURES', W / 2, H * 0.11, W - 30, H * 0.14, '#f6c21c');
    lines.slice(0, 4).forEach((t, i) => K.paintLetters(g, t, W / 2, H * (0.34 + i * 0.18), W - 24, H * 0.11, '#ffd75a'));
  }, 0.6, 'departures|' + lines.join('|'));
}
// a flagpole with the flag of Alaska (eight gold stars on blue: the Big Dipper and the North Star) or the Stars and Stripes
function flag(S, F, x, z, which) {
  S.tube(F, x, 0, z, 0.07, 0.04, 9, 0xc9ced4, 8, 'iron'); S.tube(F, x, 9, z, 0.09, 0.02, 0.14, 0xd9b23c, 8);
  for (const face of [0, Math.PI]) S.front(Site.sub(F, x + 1.0, 0, z, face), -0.95, 7.6, 0.95, 8.85, 0.02, (g, W, H) => {
    if (which === 'us') {
      for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f4f0' : '#b22234'; g.fillRect(0, H * i / 13, W, H / 13 + 1); }
      g.fillStyle = '#3c3b6e'; g.fillRect(face ? W * 0.6 : 0, 0, W * 0.4, H * 7 / 13);
      g.fillStyle = '#f4f4f0'; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) g.fillRect((face ? W * 0.6 : 0) + W * 0.4 * (c + 0.4) / 6, H * 7 / 13 * (r + 0.35) / 5, 2.5, 2.5);
    } else {
      g.fillStyle = '#0f204b'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffb612';
      const stars = [[0.18, 0.78], [0.3, 0.66], [0.4, 0.6], [0.5, 0.52], [0.52, 0.72], [0.66, 0.74], [0.7, 0.54], [0.86, 0.14]];
      for (const [u, v] of stars) { g.beginPath(); g.arc(W * (face ? 1 - u : u), H * v, u > 0.8 ? 5 : 3.4, 0, 7); g.fill(); }
    }
  }, 0.75, 'flag|' + which + face);
}
// a baggage cart: a flat deck on four wheels with a rack at each end, loaded with cases
function baggageCart(k, S, C) {
  S.box(C, 0, 0.62, 0, 1.3, 0.1, 2.6, 0x2a5a8a);
  for (const e of [-1, 1]) { S.box(C, 0, 1.0, e * 1.28, 1.3, 0.8, 0.05, 0x2a5a8a); for (const sx of [-0.6, 0.6]) k.wheel(C, sx, 0.27, e * 0.9, 0.27, 0.1, 0x1b1c1e, 10); S.box(C, 0, 0.27, e * 0.9, 1.2, 0.06, 0.06, 0x3a3d42); }
  for (let i = 0; i < 4; i++) S.box(C, (i % 2 - 0.5) * 0.55, 0.85 + (i > 1 ? 0.36 : 0), (i % 3 - 1) * 0.6, 0.5, 0.36, 0.7, [0x7a5a3a, 0x33506e, 0x6e2f2a, 0x2f5f3a][i]);
}
// a street of buildings running away from the track between al = a0 and a1 (its two edges): each row entry is
// [which side ('n' = the far side up the line, 's' = the near side), out, kind, options]; fronts face the street
function street(k, S, a0, a1, row) {
  for (const [sideOf, out, kind, o] of row) {
    const d = (o.d ?? (kind === 'church' ? 15 : kind === 'cabin' ? 6.5 : 12)), w = o.w ?? (kind === 'church' ? 8 : 7.5);
    const al = sideOf === 'n' ? a1 + 2.6 + d / 2 : a0 - 2.6 - d / 2;
    K[kind](S, k.stand(al, out, w + 1, d + 3.4, sideOf === 'n' ? 's' : 'n'), o);
  }
}

// ================================================================== the towns
const TOWNS = [
  // ------------------------------------------------------------ Anchorage
  { id: 'anchorage', centre: [0, 30], spot: [48, 5.4], clear: [[0, 40, 200], [-280, -34, 100], [0, -20, 110], [150, 60, 120], [-150, 60, 120]],
    build(k, S) {
      const TOP = 0.3, y0 = k.pt(0).y + TOP, rng = k.rng;
      // one level slab for the platform, the depot and the forecourt; the platform runs on north and south of it
      k.slab(-62, 62, 2.3, 59, TOP, CONC, { run: 3, farRun: 8, farCol: ASPH, join: [1, 1] });
      platform(k, -108, -62, 8.5, TOP, CONC, true, [0, 1]); platform(k, 62, 108, 8.5, TOP, CONC, true, [1, 0]);
      k.paint(-62, 62, 2.3, 2.5, TOP, LINE); k.paint(-62, 62, 2.9, 3.15, TOP, YLINE);
      // the depot: three storeys in the middle, a two-storey wing each side; its doors are on both long sides
      const D = k.on(0, 18, TOP);
      moderneBlock(S, D, 34, 13, 13.3, 3, { door: true, name: 'ANCHORAGE', backDoor: true, backName: 'ALASKA RAILROAD', nameY: 11.78, nameH: 1.0, seed: 3 });
      moderneBlock(S, Site.sub(D, -27.4, 0, 0), 20.8, 11, 8.8, 2, { noRight: true, seed: 11 });
      moderneBlock(S, Site.sub(D, 27.4, 0, 0), 20.8, 11, 8.8, 2, { noLeft: true, seed: 17 });
      S.box(D, 0, 3.75, -8.2, 9.6, 0.3, 3.4, 0xd9dcdf); for (const sx of [-4.4, 4.4]) S.tube(D, sx, 0, -9.6, 0.12, 0.12, 3.6, STEEL, 8, 'iron');   // the canopy over the street doors
      k.canopy(-37, 37, 2.6, 11.2, 9.6, TOP);
      for (const al of [-30, -18, 18, 30]) K.bench(S, k.on(al, 10.6, TOP), 0, 0);
      for (const al of [-44, 46]) baggageCart(k, S, k.on(al, 6.5, TOP, 'n'));
      // the forecourt: a drop-off lane at the doors, then the car park; flags by the door
      k.paint(-58, 58, 27, 59, TOP, ASPH);
      k.bays(-55, 55, 31.4, 42.6, TOP); k.bays(-55, 55, 47.4, 58.6, TOP);
      k.paint(-55, 55, 36.93, 37.07, TOP + 0.03, LINE); k.paint(-55, 55, 52.93, 53.07, TOP + 0.03, LINE);
      k.carRow(-53.55, 53.6, 34.2, y0, Math.PI, 0.62); k.carRow(-53.55, 53.6, 39.8, y0, 0, 0.5); k.carRow(-53.55, 53.6, 50.2, y0, Math.PI, 0.55); k.carRow(-53.55, 53.6, 55.8, y0, 0, 0.4);
      k.car('taxi', -9, 29, y0, 'n', 0xf2c417); k.car('taxi', -2.5, 29, y0, 'n', 0xf2c417); k.car('bus', 15, 29.3, y0, 'n', 0xe9e9e6);
      { const Fg = k.on(0, 25.6, TOP); flag(S, Fg, -6.8, 0, 'us'); flag(S, Fg, 6.2, 0, 'ak'); }
      for (const al of [-42, -14, 14, 42]) k.mast(al, 45, y0, 9, 2.2);
      k.board(-70, 7.6, y0, 'ANCHORAGE'); k.board(70, 7.6, y0, 'ANCHORAGE');
      // First Avenue along the back of the car park, and downtown beyond it
      k.drape(-175, 175, 65, 74, ASPH, 'paint');
      k.drape(-175, 175, 69.4, 69.6, YLINE, 'paint', 0.16, 2.5);
      k.drape(-175, 175, 118, 126, ASPH, 'paint');
      for (const al of [-45, 44.5]) k.drape(al - 4, al + 4, 74, 118, ASPH, 'paint');
      for (const al of [-45, 44.5]) k.drape(al - 4, al + 4, 126, 165, ASPH, 'paint');
      const blocks = [[-140, 94, 30, 24, 16, 'brick'], [-104, 97, 26, 26, 34, 'office'], [-66, 94, 32, 22, 22, 'brick'], [-24, 101, 30, 30, 74, 'glass'], [22, 96, 34, 24, 28, 'office'], [64, 99, 28, 28, 52, 'glass'], [104, 94, 30, 22, 18, 'brick'], [142, 97, 28, 26, 40, 'office'], [-90, 140, 30, 26, 46, 'glass'], [0, 144, 36, 26, 30, 'office'], [84, 142, 30, 26, 62, 'glass']];
      for (const [al, out, w, d, h, style] of blocks) {
        const F = k.stand(al, out, w + 4, d + 4, 'out', PAD, 9), tint = [0xffffff, 0xe9dcc4, 0xd8e2ea, 0xf0e6d2][Math.floor(rng() * 4)];
        const b = h > 45 ? buildTower({ w, d, h, style, tint, seed: 220 + al, crown: ['flat', 'step', 'slab'][Math.floor(rng() * 3)], podium: false }) : buildBlock({ w, d, h, style, tint, seed: 220 + al });
        k.add(b, F); k.block(F, w / 2 + 0.3, d / 2 + 0.3, h);
      }
      // ---- across the tracks: the engine shop, its apron, a shop track with an engine on it, fuel and sand ----
      {
        const AP = -0.25, yA = k.pt(-290).y + AP;
        k.slab(-326, -222, -9.5, -61, AP, APRON, { run: 3 });
        const F = k.on(-290, -46, AP - 0.68);
        const shed = buildShed({ w: 48, d: 24, eave: 9.5, roof: 'gable', rise: 3.2, wall: 0xd3d8dc, trim: BLUE, roofColor: 0x8d959c, seed: 41, windows: { sill: 5.6, h: 1.6 },
          doors: [{ side: 'front', at: -14, w: 5.4, h: 6.6, kind: 'roller' }, { side: 'front', at: 0, w: 5.4, h: 6.6, kind: 'roller' }, { side: 'front', at: 14, w: 5.4, h: 6.6, kind: 'roller' }, { side: 'left', at: 0, w: 2.4, h: 2.6, kind: 'glass' }] });
        k.add(shed.group, F); k.block(F, 24.3, 12.3, 14);
        S.front(Site.sub(F, 0, 0, 12.22), -10, 8.3, 10, 9.7, 0.05, (g, W, H) => { g.fillStyle = rgb(BLUE); g.fillRect(0, 0, W, H); K.paintLetters(g, 'ALASKA RAILROAD   LOCOMOTIVE SHOP', W / 2, H / 2, W - 40, H * 0.5, rgb(YELLOW), 'rgba(0,0,0,0.3)'); }, 0.5);
        // the shop track: ballast, ties, two rails, a stop at each end; a GP40-2 stands on it
        k.slab(-316, -262, -19.4, -22.6, -0.16, 0x57534b, { skirt: 0, walk: false, step: 6 });
        for (let al = -315.5; al <= -262.4; al += 0.62) S.box(k.on(al, -21, -0.16), 0, 0.06, 0, 0.24, 0.12, 2.6, 0x30261c);
        for (const e of [-0.7175, 0.7175]) k.slab(-316, -262, -21 + e - 0.04, -21 + e + 0.04, 0, 0x3d3833, { skirt: 0.14, walk: false, step: 6 });
        K.bufferStop(S, k.on(-316.4, -21, -0.14, 's')); K.bufferStop(S, k.on(-261.6, -21, -0.14, 'n'));
        const eng = buildARRGP40('3004'), E = k.on(-284, -21, 0, 'n');
        k.add(eng.group, E); k.block(E, 1.6, eng.length / 2 + 0.2, eng.topY + 0.4);
        // fuel tanks in a bund, the sand tower
        const U = k.on(-236, -32, AP);
        for (const sx of [-4, 4]) { S.tube(U, sx, 0, 0, 3.0, 3.0, 6.9, 0xe6e8ea, 20); S.tube(U, sx, 6.9, 0, 3.0, 0.4, 0.7, 0xd0d3d6, 20); S.box(U, sx, 3.5, 3.03, 0.5, 6.8, 0.06, STEEL, 0, 'iron'); }
        for (const [bx, bz, bw, bd] of [[0, 4.6, 16.4, 0.3], [0, -4.6, 16.4, 0.3], [8.1, 0, 0.3, 9.4], [-8.1, 0, 0.3, 9.4]]) S.box(U, bx, 0.45, bz, bw, 0.9, bd, 0xb9b6ad);
        S.blocker(U, 0, 0, 8.3, 4.8, 7.5);
        const N = k.on(-252, -15, AP);
        S.tube(N, 0, 5.2, 0, 1.3, 1.3, 4.2, 0xb9bec5, 14, 'iron'); S.tube(N, 0, 3.8, 0, 0.25, 1.3, 1.4, 0xb9bec5, 14, 'iron'); S.tube(N, 0, 9.4, 0, 1.3, 0.2, 0.7, 0xa9aeb5, 14, 'iron');
        for (const [lx, lz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) S.box(N, lx, 2.6, lz, 0.18, 5.2, 0.18, STEEL, 0, 'iron');
        S.beam(N, [0, 3.8, 0], [0, 3.3, 4.2], 0.14, STEEL, 'iron'); S.blocker(N, 0, 0, 1.4, 1.4, 10);
        for (const al of [-320, -290, -260, -232]) k.mast(al, -11, yA, 10, -3);
        k.car('pickup', -258, -29, yA, 0, 0xe9e9e6); k.car('pickup', -254.6, -29, yA, 0, 0xf2c417); k.car('truck', -318, -27, yA, 'n', 0x1f3a66);
        k.person(-272, -15, yA, 0.5, 5); k.person(-270.6, -15.6, yA, -1.9, 3);
      }
      // people: waiting on the platform, by the doors, at the taxis
      for (const [al, out, turn] of [[-22, 5, 0], [-20.6, 5.4, 0.4], [-9, 4.4, 0], [-3, 6.2, 2.4], [-1.8, 6.6, -1], [8, 4.2, 0.2], [15, 5.6, 0], [16.2, 5.2, -0.6], [28, 4.6, 0.1], [40, 5.2, 0], [-36, 6, 0.3], [52, 7, 3.0]]) k.person(al, out, y0, turn);
      for (const [al, out, turn] of [[-5.5, 27.2, 3.1], [3, 26.6, 2.6], [8.5, 27.4, 1.6], [-13, 31.2, 0]]) k.person(al, out, y0, turn);
      k.person(46.8, 5.2, y0, 1.6, 5);
      departuresBoard(k, S, 56, 7.2, TOP, ['DENALI STAR · FAIRBANKS', 'AURORA · FAIRBANKS']);
    } },
  // ------------------------------------------------------------ Talkeetna
  { id: 'talkeetna', centre: [20, 50], spot: [-22, 4.6], clear: [[0, 30, 84], [34, 90, 70]],
    build(k, S) {
      const TOP = 0.3, y0 = k.pt(0).y + TOP, rng = k.rng;
      k.slab(-46, 46, 2.3, 17, TOP, 0x4d4335, { run: 2.5, farRun: 6, farCol: GRAVEL, join: [1, 1] });
      k.paint(-46, 46, 2.3, 2.5, TOP, LINE);
      // the Denali Star (an engine and four cars, 113 m) stops with its middle at the depot: the platform runs on past both ends
      platform(k, -64, -46, 7, TOP, 0x4d4335, false, [0, 1]); platform(k, 46, 64, 7, TOP, 0x4d4335, false, [1, 0]);
      for (const al of [-34, -12, 12, 34]) K.lampPost(S, k.on(al, 5.4, TOP), 0, 0);
      K.depot(S, k.on(0, 11.4, TOP), { len: 15, d: 6.5, name: 'TALKEETNA', pal: ARR_PAL, seed: 33 });
      k.board(-30, 6.4, y0, 'TALKEETNA', 3.8); k.board(30, 6.4, y0, 'TALKEETNA', 3.8);
      for (const al of [-10, 10]) K.bench(S, k.on(al, 7.4, TOP), 0, 0);
      // Main Street runs away from the track at the north end of the platform: gravel, buildings facing it from both sides
      k.drape(28, 38, 19.5, 118, 0x77705f, 'dirt');
      street(k, S, 28, 38, [
        ['n', 33, 'store', { w: 10, d: 12, sign: "NAGLEY'S STORE", pal: { body: 0x8a3b2c, trim: 0xefe6d2, accent: 0x3a2a22 }, seed: 5 }],
        ['s', 35, 'store', { w: 9, d: 12, floors: 2, sign: 'FAIRVIEW INN', pal: { body: 0xe4ded0, trim: 0x2f5a3a, accent: 0x2f5a3a }, balcony: true, seed: 6 }],
        ['n', 50, 'cabin', { w: 8, d: 7, kind: 'log', porch: true, seed: 7, pal: { body: 0x8a6a48, trim: 0xe8e2d2, accent: 0x5a3a26 } }],
        ['s', 52, 'store', { w: 11, d: 13, sign: 'ROADHOUSE', sub: 'BAKERY · ROOMS', pal: { body: 0x7a5c40, trim: 0xe8dcc0, accent: 0x4a2a22 }, seed: 8 }],
        ['n', 66, 'store', { w: 8, d: 11, sign: 'AIR TAXI', sub: 'FLIGHTSEEING', pal: { body: 0x7e8ea0, trim: 0xe8e4da, accent: 0x34404e }, seed: 9 }],
        ['s', 70, 'cabin', { w: 6.5, d: 7, kind: 'log', porch: true, seed: 10, pal: { body: 0x7a5a3c, trim: 0xd9cfae, accent: 0x5a3a26 } }],
        ['n', 82, 'store', { w: 9, d: 12, sign: 'GENERAL STORE', pal: { body: 0xc9b458, trim: 0xf0ead8, accent: 0x5a4a22 }, seed: 12 }],
        ['s', 86, 'cabin', { w: 7, d: 8, kind: 'log', porch: true, seed: 13, pal: { body: 0x8a6a48, trim: 0xe8e2d2, accent: 0x2f5a3a } }],
        ['n', 98, 'cabin', { w: 6, d: 7, kind: 'batten', porch: true, seed: 14 }],
        ['s', 102, 'cabin', { w: 6, d: 7, kind: 'log', seed: 15, pal: { body: 0x6f5238, trim: 0xd9cfae, accent: 0x5a3a26 } }],
      ]);
      { const F = k.stand(43, 24.5, 4.2, 0.6, 0, 0, 0);
        for (const sx of [-1.8, 1.8]) S.box(F, sx, 0.95, 0, 0.16, 3.9, 0.16, 0x5a3a26);
        S.front(F, -2.0, 1.5, 2.0, 2.9, 0.09, (g, W, H) => { g.fillStyle = '#3b5a3a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#e8dcc0'; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8); K.paintLetters(g, 'WELCOME TO', W / 2, H * 0.24, W - 30, H * 0.2, '#e8dcc0'); K.paintLetters(g, 'BEAUTIFUL DOWNTOWN', W / 2, H * 0.5, W - 30, H * 0.22, '#e8dcc0'); K.paintLetters(g, 'TALKEETNA', W / 2, H * 0.78, W - 30, H * 0.26, '#f6c21c'); });
        S.box(F, 0, 2.2, -0.02, 4.0, 1.4, 0.06, 0x2f4a30); }
      for (const [al, out, t] of [[29.5, 30, 0], [29.5, 47, 0], [36.5, 57, Math.PI], [29.5, 64, 0], [36.5, 90, Math.PI]]) k.car(['pickup', 'suv', 'pickup'][Math.floor(rng() * 3)], al, out, k.ground(al, out, 0.12), t);
      for (const [al, out, turn] of [[-8, 4.8, 0], [-6.8, 5.2, 0.5], [6, 4.6, 0], [20, 5, -0.3]]) k.person(al, out, y0, turn);
      for (const [al, out, turn] of [[32, 28, 1.2], [33.4, 28.6, -2], [31, 56, 3], [35, 72, 0.4]]) k.person(al, out, k.ground(al, out, 0.12), turn);
      departuresBoard(k, S, -22, 6.0, TOP, ['DENALI STAR', 'AURORA', 'TO FAIRBANKS', 'TO ANCHORAGE']);
    } },
  // ------------------------------------------------------------ Denali Park
  { id: 'denali', centre: [0, 45], spot: [-40, 4.8], clear: [[0, 34, 120], [60, 30, 60], [-60, 28, 60]],
    build(k, S) {
      const TOP = 0.3, y0 = k.pt(0).y + TOP, PARK = { body: 0x6b4a2e, trim: 0x2f4a30, accent: 0x2f4a30 };
      platform(k, -70, 70, 8.0, TOP, 0x504d46);
      k.slab(-34, 34, 8.0, 52, TOP, 0x4b4943, { run: 3, farRun: 4 });
      K.depot(S, k.on(-16, 13.8, TOP), { len: 20, d: 7, name: 'DENALI PARK', pal: PARK, seed: 34 });
      // the visitor centre: a log hall with a glass gable, facing the track across the plaza
      lodge(S, k.on(12, 41, TOP), { w: 30, d: 13, h: 4.2, surf: 'log', roof: 0x3d5a45, name: 'DENALI VISITOR CENTER', glassW: 9, pal: { body: 0x7a5a3c, trim: 0x2f4a30, accent: 0x5a3a26 } });
      // the park's sign: routed boards between stone piers
      { const F = k.on(16, 21.5, TOP); for (const sx of [-2.65, 2.65]) S.box(F, sx, 0.95, 0, 0.9, 1.9, 0.9, 0xffffff, 0, 'stone');
        S.box(F, 0, 1.35, 0, 4.4, 1.7, 0.16, 0x3a2616);
        for (const face of [0, Math.PI]) S.front(Site.sub(F, 0, 0, 0, face), -2.2, 0.5, 2.2, 2.2, 0.1, (g, W, H) => { g.fillStyle = '#4a3220'; g.fillRect(0, 0, W, H); g.strokeStyle = '#2a1c10'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); K.paintLetters(g, 'DENALI', W / 2, H * 0.3, W - 40, H * 0.36, '#f3ecd8'); K.paintLetters(g, 'NATIONAL PARK AND PRESERVE', W / 2, H * 0.62, W - 40, H * 0.16, '#f3ecd8'); K.paintLetters(g, 'NATIONAL PARK SERVICE', W / 2, H * 0.84, W - 60, H * 0.11, '#d9b23c'); }, 0.75, 'nps-sign'); }
      { const Fg = k.on(-4, 22, TOP); flag(S, Fg, 0, 0, 'us'); flag(S, Fg, 3.2, 0, 'ak'); }
      for (const [al, out] of [[4, 12], [10, 12], [-2, 30], [27, 30]]) K.bench(S, k.on(al, out, TOP), 0, 0);
      // the bus yard north of the plaza: the park's tan and green buses wait nose to tail; cars park south of it
      k.slab(34, 96, 8, 46, TOP, ASPH, { run: 3 });
      for (let i = 0; i < 5; i++) k.car('bus', 43 + i * 12.6, 14.5, y0, 'n', i % 2 ? 0x6f8a55 : 0xc9b98a);
      for (let i = 0; i < 2; i++) k.car('bus', 52 + i * 12.6, 31, y0, 's', 0xc9b98a);
      k.slab(-92, -34, 8, 40, TOP, ASPH, { run: 3 });
      k.bays(-89, -37, 12.4, 23.6, TOP); k.paint(-89, -37, 17.93, 18.07, TOP + 0.03, LINE); k.bays(-89, -37, 29.6, 35.2, TOP);
      k.carRow(-87.55, -38, 15.2, y0, Math.PI, 0.6); k.carRow(-87.55, -38, 20.8, y0, 0, 0.5); k.carRow(-87.55, -38, 32.4, y0, 0, 0.5, 'suv');
      for (const al of [-80, -50]) k.mast(al, 18, y0, 8, 0.4);
      for (const al of [50, 80]) k.mast(al, 22.5, y0, 8, 2);
      k.board(-50, 7.2, y0, 'DENALI PARK', 4.6); k.board(50, 7.2, y0, 'DENALI PARK', 4.6);
      for (const [al, out, turn] of [[-12, 4.8, 0], [-10.8, 5.2, 0.4], [-2, 4.4, 0], [3, 6, 2.6], [4.2, 6.4, -0.8], [18, 4.6, 0.2], [30, 5.2, 0], [14, 24.5, 3.1], [15.4, 24.9, 2.7], [17, 24.5, -2.7], [8, 29, 1.2], [44, 19, -1.6], [47, 19.4, 1.5], [22, 28.5, 3.0]]) k.person(al, out, y0, turn);
      departuresBoard(k, S, -30, 6.6, TOP, ['DENALI STAR', 'AURORA', 'TO FAIRBANKS', 'TO ANCHORAGE']);
    } },
  // ------------------------------------------------------------ Healy: the coal loadout over the mine spur
  { id: 'healy', side: 1, centre: [-50, -30], spot: [0, 4.4], clear: [[-60, -45, 125], [0, 8, 30]],
    build(k, S) {
      const y0 = k.pt(0).y, AP = -0.25, yA = y0 + AP, DARK = 0x4f555c, CLAD = 0x8f979e, COAL = 0x17181b;
      // a section house and a short platform on the east side
      k.slab(-14, 14, 2.3, 13, 0.3, 0x46423b, { run: 2.5 });
      K.railShed(S, k.on(0, 9.2, 0.3), { w: 5.5, d: 4.2, pal: ARR_PAL, sign: 'HEALY' }); K.lampPost(S, k.on(5, 5.6, 0.3), 0, 0);
      k.board(-9, 5.4, y0 + 0.3, 'HEALY', 3);
      // the yard west of the spur
      k.slab(-94, -26, -8.2, -27, AP, GRAVEL, { run: 3 });
      // The tipple stands over the spur (5.5 m west of the main) where the coal train stops (its middle is 59 m south of
      // the station, so a hopper is under the chute whichever way the train faces): legs clear of both tracks, the bin above, a chute
      // down to the car. In T: +z is toward the main line, x runs along the track.
      const T = k.on(-60, -5.5, 0);
      for (const [lx, lz] of [[-4, 2.9], [4, 2.9], [-4, -3.6], [4, -3.6]]) { S.box(T, lx, 3.7, lz, 0.5, 8.6, 0.5, DARK, 0, 'iron'); S.box(T, lx, -0.2, lz, 1.0, 0.6, 1.0, 0xa9a69c); S.blocker(T, lx, lz, 0.4, 0.4, 8); }
      for (const lz of [2.9, -3.6]) { S.beam(T, [-4, 0.6, lz], [4, 7.6, lz], 0.2, DARK, 'iron'); S.beam(T, [4, 0.6, lz], [-4, 7.6, lz], 0.2, DARK, 'iron'); }
      S.box(T, 0, 12.5, -0.35, 9, 9, 7.6, CLAD, 0, 'tin'); S.box(T, 0, 8.1, -0.35, 9.3, 0.4, 7.9, DARK, 0, 'iron');                     // the bin, clad in sheet iron
      S.box(T, 0, 17.6, -0.35, 9.4, 1.2, 8, 0x6f757c, 0, 'tin');
      S.tube(T, 0, 6.2, 0, 0.5, 1.6, 1.9, DARK, 12, 'iron', false); S.box(T, 0, 5.7, 0, 1.1, 1.0, 1.1, DARK, 0, 'iron');                // the loading chute over the car
      S.front(Site.sub(T, 0, 0, 3.47), -3.6, 12.6, 3.6, 14.4, 0.03, (g, W, H) => { g.fillStyle = '#1f3a66'; g.fillRect(0, 0, W, H); K.paintLetters(g, 'USIBELLI COAL MINE', W / 2, H / 2, W - 30, H * 0.5, '#f6c21c'); });
      for (const y of [9.6, 13.4]) for (const sx of [-2.5, 0, 2.5]) K.sideWindow(S, T, sx, y, -4.17, Math.PI, 1.0, 1.2, { body: CLAD, trim: 0x3a3d42 }, true);
      // the conveyor: a covered gallery climbing from the stockpile to the top of the bin, on bents
      const A = [0, 16.5, -4.0], B = [0, 3.0, -62];
      S.beam(T, A, B, 2.4, CLAD, 'tin');
      for (const t of [0.25, 0.5, 0.75]) { const z = A[2] + (B[2] - A[2]) * t, y = A[1] + (B[1] - A[1]) * t; for (const sx of [-1, 1]) S.beam(T, [sx * 2.2, -4, z], [sx * 1.0, y - 1.1, z], 0.3, DARK, 'iron'); S.beam(T, [-1.75, y * 0.45, z], [1.75, y * 0.45, z], 0.18, DARK, 'iron'); }
      { const G = Site.sub(T, 0, 0, -68); let lo = 1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) lo = Math.min(lo, k.groundUnder(G, i * 12, j * 12));
        G.y = lo - 0.2;
        K.rockPile(S, G, 14, 8.5, COAL, 5); K.rockPile(S, Site.sub(G, 17, 0, -6), 10, 6, COAL, 9); K.rockPile(S, Site.sub(G, -16, 0, 4), 9, 5.5, 0x1f2023, 3);
        S.box(G, 0, 2.2, 7, 3.6, 4.4, 5, 0x6f757c, 0, 'tin'); S.blocker(G, 0, 0, 12, 12, 5); }
      for (const al of [-88, -32]) k.mast(al, -12, yA, 11, -3.5);
      k.car('pickup', -74, -15, yA, 'n', 0xe9e9e6); k.car('truck', -84, -20, yA, 'n', 0xc9a227);
      k.person(-70, -11.5, yA, 0.6, 3); k.person(2, 4.4, y0 + 0.3, 0, 5);
    } },
  // ------------------------------------------------------------ Fairbanks
  { id: 'fairbanks', centre: [0, 35], spot: [44, 5], clear: [[0, 40, 170], [-300, -30, 85]],
    build(k, S) {
      const TOP = 0.3, y0 = k.pt(0).y + TOP;
      k.slab(-52, 52, 2.3, 60, TOP, CONC, { run: 3, farRun: 8, farCol: ASPH, join: [1, 1] });
      platform(k, -96, -52, 8.5, TOP, CONC, true, [0, 1]); platform(k, 52, 96, 8.5, TOP, CONC, true, [1, 0]);
      k.paint(-52, 52, 2.3, 2.5, TOP, LINE); k.paint(-52, 52, 2.9, 3.15, TOP, YLINE);
      // the depot of 2005: a long hall, its glass gable and doors toward the car park; the platform canopy on the track side
      lodge(S, k.on(0, 19.5, TOP, 'out'), { w: 46, d: 15, h: 4.8, surf: 'clap', roof: 0x3f5f52, name: 'FAIRBANKS', glassW: 11, pal: { body: 0xc9a66a, trim: 0x5b3d2a, accent: 0x5b3d2a } });
      k.canopy(-30, 30, 2.6, 10.4, 9.4, TOP);
      for (const al of [-24, -8, 8, 24]) K.bench(S, k.on(al, 11.0, TOP), 0, 0);
      for (const al of [-40, 41]) baggageCart(k, S, k.on(al, 6.5, TOP, 'n'));
      k.paint(-50, 50, 33, 60, TOP, ASPH);
      k.bays(-47, 47, 37.4, 48.6, TOP); k.paint(-47, 47, 42.93, 43.07, TOP + 0.03, LINE); k.bays(-47, 47, 54, 59.6, TOP);
      k.carRow(-45.55, 45.6, 40.2, y0, Math.PI, 0.6); k.carRow(-45.55, 45.6, 45.8, y0, 0, 0.5); k.carRow(-45.55, 45.6, 56.8, y0, 0, 0.5);
      k.car('bus', -16, 35, y0, 'n', 0xe9e9e6); k.car('taxi', 13, 34.8, y0, 'n', 0xf2c417);
      { const Fg = k.on(24, 31.4, TOP); flag(S, Fg, 0, 0, 'us'); flag(S, Fg, 3.2, 0, 'ak'); }
      for (const al of [-40, -14, 14, 40]) k.mast(al, 51.3, y0, 9, 2.2);
      k.board(-64, 7.6, y0, 'FAIRBANKS'); k.board(64, 7.6, y0, 'FAIRBANKS');
      k.drape(-150, 150, 66, 75, ASPH, 'paint');
      k.drape(-150, 150, 70.4, 70.6, YLINE, 'paint', 0.16, 2.5);
      // across the tracks beside the yard: the freight shed and its yard
      { const AP = -0.25, yA = k.pt(-300).y + AP;
        k.slab(-328, -272, -9.5, -54, AP, APRON, { run: 3 });
        const F = k.on(-300, -42, AP - 0.68);
        const shed = buildShed({ w: 40, d: 18, eave: 7.5, roof: 'gable', rise: 2.8, wall: 0xcfd6dc, trim: BLUE, roofColor: 0x8d959c, seed: 43, doors: [{ side: 'front', at: -12, w: 4.6, h: 4.8, kind: 'dock' }, { side: 'front', at: 0, w: 4.6, h: 4.8, kind: 'dock' }, { side: 'front', at: 12, w: 4.6, h: 4.8, kind: 'dock' }] });
        k.add(shed.group, F); k.block(F, 20.3, 9.3, 11.5);
        k.car('truck', -312, -28, yA, 0, 0xe9e9e6); k.car('truck', -288, -28, yA, 0, 0x1f3a66); k.car('pickup', -280, -15, yA, 'n', 0xf2c417);
        for (const al of [-322, -278]) k.mast(al, -11, yA, 10, -3); }
      for (const [al, out, turn] of [[-18, 5, 0], [-16.6, 5.4, 0.4], [-6, 4.4, 0], [2, 6.2, 2.4], [3.2, 6.6, -1], [12, 4.2, 0.2], [24, 5.6, 0], [36, 5, 0.2], [-2, 32.4, 3.1], [3, 32, 2.6], [10, 33, 1.6]]) k.person(al, out, y0, turn);
      // across the road: the low downtown of the Golden Heart City (brick and offices, nothing tall), and the log
      // cultural and visitor centre by the river
      for (const [al, out, w, d, h, style] of [[-118, 96, 30, 22, 14, 'brick'], [-80, 99, 28, 26, 22, 'office'], [-44, 95, 26, 20, 12, 'brick'], [82, 97, 30, 24, 18, 'office'], [118, 95, 26, 20, 11, 'brick']]) {
        const F = k.stand(al, out, w + 4, d + 4, 'out', PAD, 6), tint = [0xffffff, 0xe9dcc4, 0xd8e2ea][Math.floor(k.rng() * 3)];
        k.add(buildBlock({ w, d, h, style, tint, seed: 310 + al }), F); k.block(F, w / 2 + 0.3, d / 2 + 0.3, h);
      }
      { const F = k.stand(18, 104, 40, 20, 'out', PAD, 3);
        lodge(S, F, { w: 36, d: 15, h: 5.2, surf: 'log', roof: 0x3d5a45, name: 'MORRIS THOMPSON CENTER', glassW: 12, pal: { body: 0x7a5a3c, trim: 0x2f4a30, accent: 0x5a3a26 } });
        k.block(F, 18.3, 7.8, 10); }
      { const F = k.stand(18, 81.5, 4.6, 0.8, 0, 0x5c5a55, 1.2);
        for (const sx of [-2.1, 2.1]) S.box(F, sx, 1.1, 0, 0.16, 2.2, 0.16, 0x3a2616);
        for (const face of [0, Math.PI]) S.front(Site.sub(F, 0, 0, 0, face), -2.3, 1.0, 2.3, 2.4, 0.09, (g, W, H) => { g.fillStyle = '#4a3220'; g.fillRect(0, 0, W, H); g.strokeStyle = '#2a1c10'; g.lineWidth = 5; g.strokeRect(3, 3, W - 6, H - 6); K.paintLetters(g, 'FAIRBANKS', W / 2, H * 0.34, W - 30, H * 0.32, '#f3ecd8'); K.paintLetters(g, 'THE GOLDEN HEART CITY', W / 2, H * 0.72, W - 30, H * 0.2, '#e3b33c'); }, 0.75, 'golden-heart'); }
      for (const [al, out, turn] of [[12, 84, 0.4], [13.4, 84.6, -0.6], [-60, 84, 3.1]]) k.person(al, out, k.ground(al, out, 0.12), turn);
      // Pioneer Park, behind downtown: the sternwheeler Nenana, which carried people and freight on the Tanana and the
      // Yukon until 1954, standing on timber cribbing on the lawn; and a row of gold-rush cabins moved in from the town,
      // each one a little shop now. A footpath runs up to it between the downtown blocks.
      { k.drape(-110, 60, 124, 176, 0x56703e, 'dirt', 0.06, 6);
        k.drape(-20, -14, 75, 124, 0x77705f, 'dirt', 0.1, 4);
        const B = buildSternwheeler({ name: 'NENANA', length: 58 }), Fb = k.stand(-60, 152, B.beam + 1, B.length + 1, 'n', 0x5a4a38, 0);
        let lo = 1e9, hi = -1e9; for (let al = -94; al <= -26; al += 6) for (const out of [146, 152, 158]) { const h = k.ground(al, out); lo = Math.min(lo, h); hi = Math.max(hi, h); }
        Fb.y = hi + 1.1;
        for (let z = -27; z <= 27; z += 4.5) for (const x of [-3.2, 0, 3.2]) S.box(Fb, x, (lo - Fb.y) / 2, z, 0.9, Fb.y - lo, 0.9, 0x6b5238, 0, 'boards');
        k.add(B.group, Fb); k.block(Fb, B.beam / 2 + 0.2, B.length / 2, 16);
        const C = [['TRADING POST', 0x8a6a48], ['GOLD PANNING', 0x7a5a3c], ['ICE CREAM', 0x6f5238], ['PIONEER MUSEUM', 0x8a6a48]];
        C.forEach(([sign, body], i) => K.store(S, k.stand(4 + i * 13, 150, 9, 11, 0), { w: 8, d: 9, sign, pal: { body, trim: 0xe8e2d2, accent: 0x5a3a26 }, seed: 70 + i }));
        { const F = k.stand(-17, 128, 4.2, 0.6, 0, 0, 0);
          for (const sx of [-1.8, 1.8]) S.box(F, sx, 0.95, 0, 0.16, 3.9, 0.16, 0x5a3a26);
          for (const face of [0, Math.PI]) S.front(Site.sub(F, 0, 0, 0, face), -2.0, 1.6, 2.0, 2.9, 0.09, (g, W, H) => { g.fillStyle = '#5a3a26'; g.fillRect(0, 0, W, H); g.strokeStyle = '#e8dcc0'; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8); K.paintLetters(g, 'PIONEER PARK', W / 2, H * 0.55, W - 30, H * 0.5, '#f6c21c'); }, 0.75, 'pioneer-park'); }
        for (const [al, out, turn] of [[-30, 142, 1.6], [-28.8, 142.6, -1.4], [-1, 140, 3], [18, 140, 0.3], [19.2, 140.4, 2.9], [-74, 142, 1.2]]) k.person(al, out, k.ground(al, out, 0.12), turn); }
      departuresBoard(k, S, 46, 7.2, TOP, ['DENALI STAR · ANCHORAGE', 'AURORA · ANCHORAGE']);
    } },
  // ------------------------------------------------------------ Anchorage (Ship Creek): the platform on the Ship Creek loop,
  // where the Coastal Classic and the Glacier Discovery start and end (on the outside of the curve; the loop is 75 m round)
  { id: 'shipcreek', centre: [0, 20], spot: [8, 5.2], clear: [[0, 18, 70]],
    build(k, S) {
      const TOP = 0.3, y0 = k.pt(0).y + TOP;
      platform(k, -66, 66, 8.5, TOP);
      k.slab(-24, 24, 8.5, 30, TOP, 0x4b4943, { run: 3, farRun: 4 });
      k.canopy(-30, 30, 2.6, 8.2, 7.6, TOP);
      K.railShed(S, k.on(0, 14.2, TOP), { w: 9, d: 5, pal: ARR_PAL, sign: 'SHIP CREEK' });
      for (const al of [-20, -8, 8, 20]) K.bench(S, k.on(al, 6.8, TOP), 0, 0);
      k.board(-44, 7.6, y0, 'ANCHORAGE · SHIP CREEK', 6.2); k.board(44, 7.6, y0, 'ANCHORAGE · SHIP CREEK', 6.2);
      baggageCart(k, S, k.on(-14, 5.6, TOP, 'n'));
      k.bays(-21, 21, 20, 29.4, TOP);
      k.carRow(-19.55, 19.6, 22.8, y0, Math.PI, 0.6);
      k.car('bus', -6, 17.4, y0, 'n', 0xe9e9e6); k.car('taxi', 8, 17.4, y0, 'n', 0xf2c417);
      for (const [al, out, turn] of [[-12, 4.8, 0], [-10.6, 5.2, 0.4], [2, 4.6, 0], [3.4, 5.4, -0.5], [16, 5, 0.2], [26, 4.8, 0]]) k.person(al, out, y0, turn);
      departuresBoard(k, S, 36, 7.2, TOP, ['COASTAL CLASSIC · SEWARD', 'GLACIER DISCOVERY · WHITTIER']);
    } },
  // ------------------------------------------------------------ Seward: the depot north of the port, the town's street behind it
  // (shift: `al` here is counted so that 300 = the station; the platform runs 262..345)
  { id: 'seward', side: -1, shift: 300, centre: [300, 40], spot: [278, 4.8], clear: [[300, 30, 75], [322, 88, 60]],
    build(k, S) {
      const TOP = 0.3, y0 = k.pt(300).y + TOP, rng = k.rng;
      k.slab(262, 345, 2.3, 17, TOP, 0x504d46, { run: 2.5, farRun: 6, farCol: GRAVEL });
      k.paint(262, 345, 2.3, 2.5, TOP, LINE); k.paint(262, 345, 2.9, 3.15, TOP, YLINE);
      K.depot(S, k.on(300, 11.6, TOP), { len: 18, d: 7, name: 'SEWARD', pal: ARR_PAL, seed: 31 });
      k.board(272, 6.4, y0, 'SEWARD', 3.6); k.board(334, 6.4, y0, 'SEWARD', 3.6);
      for (const al of [270, 285, 315, 330]) K.lampPost(S, k.on(al, 5.6, TOP), 0, 0);
      k.drape(250, 350, 25, 33, ASPH, 'paint');                                 // Port Avenue, along the tracks
      k.drape(318, 327, 33, 112, ASPH, 'paint');                                // Fourth Avenue, away from them
      street(k, S, 318, 327, [
        ['n', 44, 'brickBlock', { w: 12, d: 13, floors: 2, sign: 'SEWARD HOTEL', seed: 52 }],
        ['s', 45, 'store', { w: 9, d: 12, sign: 'HARBOR CAFE', pal: { body: 0x7e8ea0, trim: 0xe8e4da, accent: 0x34404e }, seed: 51 }],
        ['n', 61, 'store', { w: 9, d: 12, sign: 'FISH HOUSE', sub: 'TACKLE · CHARTERS', pal: { body: 0xa15a44, trim: 0xe9dcc4, accent: 0x4a2a22 }, seed: 54 }],
        ['s', 62, 'store', { w: 10, d: 12, floors: 2, sign: 'KENAI FJORDS TOURS', pal: { body: 0xe4ded0, trim: 0x1f3a66, accent: 0x1f3a66 }, seed: 53 }],
        ['n', 77, 'store', { w: 9, d: 12, sign: 'MERCANTILE', pal: { body: 0x8f9a8a, trim: 0xeae6d8, accent: 0x3f4f44 }, seed: 56 }],
        ['s', 78, 'cabin', { w: 7, d: 8, kind: 'clap', porch: true, seed: 55, pal: { body: 0xd8cdb4, trim: 0x6b4a36, accent: 0x6b4a36 } }],
        ['n', 94, 'church', {}],
        ['s', 93, 'cabin', { w: 7, d: 8, kind: 'clap', porch: true, seed: 57, pal: { body: 0x7e8ea0, trim: 0xe8e4da, accent: 0x34404e } }],
      ]);
      for (let al = 262; al < 312; al += 6.5) if (rng() < 0.7) k.car(['pickup', 'suv', 'sedan'][Math.floor(rng() * 3)], al, 26.4, k.ground(al, 26.4, 0.12), 'n');
      for (const [al, out, t] of [[319.4, 50, 0], [319.4, 68, 0], [325.6, 84, Math.PI]]) k.car('pickup', al, out, k.ground(al, out, 0.12), t);
      for (const [al, out, turn] of [[292, 4.8, 0], [293.4, 5.2, 0.5], [304, 4.6, 0], [312, 5, -0.3]]) k.person(al, out, y0, turn);
      for (const [al, out, turn] of [[321, 38, 1.2], [323, 38.6, -2], [322, 70, 3]]) k.person(al, out, k.ground(al, out, 0.12), turn);
      // Mile 0: the Frontier Railroad's line is measured from here (the real marker stands by the Seward waterfront)
      { const F = k.stand(288, 21, 3.2, 1.0, 0, 0x5c5a55, 1.2);
        for (const sx of [-1.25, 1.25]) S.box(F, sx, 1.1, 0, 0.16, 2.2, 0.16, 0x2a3140);
        for (const face of [0, Math.PI]) S.front(Site.sub(F, 0, 0, 0, face), -1.45, 1.0, 1.45, 2.4, 0.09, (g, W, H) => { g.fillStyle = rgb(BLUE); g.fillRect(0, 0, W, H); g.strokeStyle = rgb(YELLOW); g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8); K.paintLetters(g, 'MILE 0', W / 2, H * 0.36, W - 30, H * 0.34, rgb(YELLOW)); K.paintLetters(g, 'ALASKA RAILROAD', W / 2, H * 0.72, W - 30, H * 0.2, '#f3ecd8'); }, 0.75, 'mile0'); }
      // the Alaska SeaLife Center: the aquarium on the shore at the foot of Fourth Avenue (seals, sea lions, puffins)
      { const F = k.stand(270, 58, 34, 16, 'out', PAD, 3);
        lodge(S, F, { w: 30, d: 12, h: 6.4, surf: 'clap', roof: 0x4f6f7f, name: 'ALASKA SEALIFE CENTER', glassW: 12, pal: { body: 0xd9dcd6, trim: 0x1f5a73, accent: 0x1f5a73 } });
        k.block(F, 15.3, 6.3, 11);
        // a puffin on a post by the door (a black body, a white face, the orange beak)
        const P = Site.sub(F, 9, 0, 8.6);
        S.box(P, 0, 0.55, 0, 0.5, 1.1, 0.5, 0x6a5a48); S.tube(P, 0, 1.1, 0, 0.26, 0.2, 0.62, 0x1b1c1e, 10); S.box(P, 0, 1.62, 0.12, 0.34, 0.3, 0.12, 0xf2f0ea); S.box(P, 0, 1.6, 0.27, 0.1, 0.14, 0.18, 0xe8742c);
        for (const [al, out, turn] of [[262, 47, 0.2], [263.4, 47.6, -0.6], [276, 48, 3.0]]) k.person(al, out, k.ground(al, out, 0.12), turn); }
      departuresBoard(k, S, 322, 7.0, TOP, ['COASTAL CLASSIC · ANCHORAGE']);
    } },
];

// env: { parent, tracks, addBlocker, addWalkable, groundTop(cx, cz, yaw, hw, hl), groundAt(x, z) }
// Returns { group, update(dt, viewer, night), setNight(k), sites, spots, stations, stats() }.
export function buildAlaskaTowns(env) {
  const group = new THREE.Group();
  group.name = 'alaska-towns';
  env.parent.add(group);
  const towns = [], sites = [], spots = {};
  let night = 0;
  for (const def of TOWNS) {
    const a = env.tracks.at[def.id];
    if (!a) continue;
    const side = def.side || a.side || 1, sh = def.shift || 0, c = trackPoint(a, side, def.centre[0] - sh, def.centre[1]), sp = trackPoint(a, side, def.spot[0] - sh, def.spot[1]);
    towns.push({ id: def.id, def, a, side, x: c.x, z: c.z, rng: mulberry32(1923 + def.id.length * 131 + def.id.charCodeAt(0)), built: null });
    spots[def.id] = { x: sp.x, z: sp.z };
    for (const [al, out, r] of def.clear) { const p = trackPoint(a, side, al - sh, out); sites.push({ x: p.x, z: p.z, r }); }
  }
  const tris = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return Math.round(n); };
  function build(t) {
    const t0 = performance.now(), S = new Site(), g = new THREE.Group(), detail = new THREE.Group();
    g.name = 'alaska-town-' + t.id; detail.name = 'alaska-town-detail';
    const k = makeKit(S, t, env);
    t.def.build(k, S);
    S.build(g, env.addBlocker, env.addWalkable);
    const n = k.finish(g, detail);
    // nothing may float (its fill or footing must reach into the ground) or be buried (the ground above its floor)
    let floats = 0, buried = 0;
    for (const [x, z, foot, top] of k.probes) { const gh = env.groundAt(x, z); if (foot > gh + 0.03) floats++; if (top < gh - 0.05) buried++; }
    g.add(detail);
    S.setNight(night);
    group.add(g);
    t.built = { S, g, detail, stats: { ...n, floats, buried, probes: k.probes.length, tris: tris(g), sheets: S.sheets.length, blockers: S.blockers.length, walkables: S.walkables.length, lamps: S.lamps.length, ms: Math.round(performance.now() - t0) } };
  }
  const api = {
    group, sites, spots, stations: towns.map((t) => t.id), towns,
    // viewer: { x, z }; night (optional): 0 by day to 1 in the dark. Builds the nearest town that is not built
    // yet and is close enough (one a call), and hides the far ones.
    update(dt, viewer, nightNow) {
      if (nightNow !== undefined && Math.abs(nightNow - night) > 0.004) api.setNight(nightNow);
      let todo = null, best = BUILD_R * BUILD_R;
      for (const t of towns) {
        const d2 = (t.x - viewer.x) * (t.x - viewer.x) + (t.z - viewer.z) * (t.z - viewer.z);
        if (!t.built) { if (d2 < best) { best = d2; todo = t; } continue; }
        const show = d2 < HIDE_R * HIDE_R, det = d2 < DETAIL_R * DETAIL_R;
        if (t.built.g.visible !== show) t.built.g.visible = show;
        if (t.built.detail.visible !== det) t.built.detail.visible = det;
      }
      if (todo) build(todo);
    },
    setNight(k) { night = k; for (const t of towns) if (t.built) t.built.S.setNight(k); },
    // (tests) build one town now, or all of them
    buildNow(id) { for (const t of towns) if (!t.built && (!id || t.id === id)) build(t); },
    stats() { const out = {}; for (const t of towns) if (t.built) out[t.id] = t.built.stats; return out; },
  };
  return api;
}
