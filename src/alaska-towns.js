// alaska-towns.js — the depots and towns of the Alaska Railroad.
//
//   Anchorage    the 1942 concrete depot (three storeys in the middle, two-storey wings), its platform and canopy,
//                the forecourt and car park, First Avenue and a few blocks of downtown on the bluff behind it;
//                across the tracks the engine shop with an engine standing outside, fuel tanks and a sand tower
//   Talkeetna    a small wooden depot and a main street of log and false-front buildings
//   Denali Park  the depot, the log visitor centre, the park's sign, the tour buses and a car park
//   Healy        the coal loadout over the mine spur: a tipple on legs, the conveyor up to it, the stockpile
//   Fairbanks    the depot (a big gabled hall of timber and stone with a glass gable), platform, car park
//   Seward       the depot beside the port, and the main street of the town
//
// Everything is laid out in the line's own measure: `al` metres ALONG the track from the station (north is
// positive) and `out` metres to the side the depot stands on (negative = the other side of the rails), looked
// up from the track itself, so platforms follow the rails round a bend and nothing can land on them.
// Buildings are the old-west kit's (gfx/oldwest.js: a Site per town is a handful of merged meshes), the city
// blocks gfx/city.js, the sheds gfx/shed.js, parked cars gfx/roadcar.js fleets, people gfx/human.js crowd
// parts (instanced). Platforms and paved yards are concrete slabs you can stand on; buildings have blockers.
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

const BUILD_R = 1500, HIDE_R = 1700, DETAIL_R = 420;
const CONC = 0xb7b4aa, ASPH = 0x3f4145, GRAVEL = 0x8c877c, CREAM = 0xe7e0cc, STEEL = 0x6f757c, BLUE = 0x12305f, YELLOW = 0xf6c21c;
const ARR_PAL = { body: 0xd9cfae, trim: 0x1f3a66, accent: 0x1f3a66 };
const PX = K.PXM, rgb = K.rgb;
const F0 = Site.frame(0, 0, 0, 0);
const _p = new THREE.Vector3(), _t = new THREE.Vector3();
const shade = (c, k) => { const r = Math.round(((c >> 16) & 255) * k), g = Math.round(((c >> 8) & 255) * k), b = Math.round((c & 255) * k); return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b); };

// A point `al` metres along the track from station `a` and `out` metres to `side` of it: its place, the rail
// height there, the way the track runs, the way "out" points, and the turn that faces a building at the track.
function trackPoint(a, side, al, out = 0) {
  const T = a.table, s = a.s + al, sc = Math.max(0.5, Math.min(T.L - 0.5, s)), e = s - sc;
  T.posAt(sc, _p); T.tanAt(sc, _t);
  const l = Math.hypot(_t.x, _t.z) || 1, tx = _t.x / l, tz = _t.z / l, nx = tz * side, nz = -tx * side;
  return { x: _p.x + tx * e + nx * out, z: _p.z + tz * e + nz * out, y: _p.y, tx, tz, nx, nz, yaw: Math.atan2(-nx, -nz) };
}

// ------------------------------------------------------------------ people (instanced crowd parts) and cars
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
    mine.forEach((f, i) => { const k = 1.1 + ((i * 7 + li * 3) % 5) * 0.022; e.set(0, f.yaw, 0); m.compose(p.set(f.x, f.y, f.z), q.setFromEuler(e), s.set(k, k, k)); inst.setMatrixAt(i, m); });
    inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere(); inst.castShadow = true;
    g.add(inst);
  });
  return g;
}

// ------------------------------------------------------------------ the kit one town is built with
function makeKit(S, town, env) {
  const { a, side, rng } = town, cars = {}, folk = [], extras = [];
  const pt = (al, out = 0) => trackPoint(a, side, al, out);
  const gy = (x, z) => env.groundAt(x, z);
  // a quad whose face looks toward (ox, oz) (seen from above), whatever order its corners come in
  const wallQuad = (A, B, C, D, col, ox, oz) => {
    const nx = (B[1] - A[1]) * (D[2] - A[2]) - (B[2] - A[2]) * (D[1] - A[1]), nz = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]);
    if (nx * ox + nz * oz < 0) S.quad('paint', F0, A, D, C, B, [0, 0, 1, 1], col); else S.quad('paint', F0, A, B, C, D, [0, 0, 1, 1], col);
  };
  const k = {
    pt, rng, S,
    // a concrete slab that follows the track: al0..al1 along it, out0..out1 from it, its top `top` above the rail.
    // It has skirts down into the ground on every side, and can be stood on.
    slab(al0, al1, out0, out1, top, col, o = {}) {
      const n = Math.max(1, Math.ceil((al1 - al0) / (o.step || 8))), skirt = o.skirt ?? 2.6, sc = shade(col, 0.8);
      let A0 = null, B0 = null, p0 = null;
      for (let i = 0; i <= n; i++) {
        const al = al0 + (al1 - al0) * i / n, pa = pt(al, out0), pb = pt(al, out1), y = pa.y + top;
        const A = [pa.x, y, pa.z], B = [pb.x, y, pb.z], lo = (P) => [P[0], P[1] - skirt, P[2]];
        if (i) {
          S.quad('paint', F0, A0, A, B, B0, [0, 0, 1, 1], col, true);
          if (skirt) { wallQuad(lo(A0), lo(A), A, A0, sc, -pa.nx * Math.sign(out1 - out0), -pa.nz * Math.sign(out1 - out0)); wallQuad(lo(B0), lo(B), B, B0, sc, pa.nx * Math.sign(out1 - out0), pa.nz * Math.sign(out1 - out0)); }
          if (o.walk !== false) { const m = pt((al + p0) / 2, (out0 + out1) / 2); S.walkables.push([m.x, m.z, m.yaw, (al - p0) / 2 + 0.15, Math.abs(out1 - out0) / 2, m.y + top]); }
        }
        if (skirt && (i === 0 || i === n)) wallQuad(lo(A), lo(B), B, A, sc, (i ? 1 : -1) * pa.tx, (i ? 1 : -1) * pa.tz);
        A0 = A; B0 = B; p0 = al;
      }
    },
    // paint on a slab: a strip of colour lying just over its top (a road, parking bays, the platform's edge line)
    paint(al0, al1, out0, out1, top, col) { k.slab(al0, al1, out0, out1, top + 0.03, col, { skirt: 0, walk: false, step: 6 }); },
    // a frame on a slab (its floor at `top` above the rail). turn 0: its front (+z) faces the track
    on(al, out, top, turn = 0) { const p = pt(al, out); return Site.frame(p.x, p.y + top, p.z, p.yaw + turn); },
    // a frame on open ground for a building w by d: high enough to clear the ground under all of it, on a footing
    stand(al, out, w, d, turn = 0, foot = 0x8f8b82) {
      const p = pt(al, out), yaw = p.yaw + turn, y = env.groundTop(p.x, p.z, yaw, w / 2 + 0.4, d / 2 + 0.4) + 0.12;
      const F = Site.frame(p.x, y, p.z, yaw);
      S.box(F, 0, -1.5, 0, w + 0.3, 3.0, d + 0.3, foot);
      return F;
    },
    // ground that follows the lie of the land (a gravel street, a yard): corners in along / out
    drape(al0, al1, out0, out1, col, surf = 'dirt', lift = 0.09) {
      const na = Math.max(1, Math.round(Math.abs(al1 - al0) / 5)), no = Math.max(1, Math.round(Math.abs(out1 - out0) / 5)), P = [];
      for (let i = 0; i <= na; i++) { P.push([]); for (let j = 0; j <= no; j++) { const p = pt(al0 + (al1 - al0) * i / na, out0 + (out1 - out0) * j / no); P[i].push([p.x, gy(p.x, p.z) + lift, p.z]); } }
      for (let i = 0; i < na; i++) for (let j = 0; j < no; j++) S.quad(surf, F0, P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], [i * 1.25, j * 1.25, (i + 1) * 1.25, (j + 1) * 1.25], col, true);
    },
    // a steel lamp mast with an arm reaching toward the track (or away: reach < 0), standing at height y
    mast(al, out, y, h = 7.5, reach = 1.6) {
      const p = pt(al, out), F = Site.frame(p.x, y, p.z, p.yaw);
      S.tube(F, 0, 0, 0, 0.13, 0.08, h, STEEL, 8, 'iron');
      S.box(F, 0, h - 0.05, reach / 2, 0.09, 0.09, Math.abs(reach), STEEL, 0, 'iron');
      S.box(F, 0, h - 0.12, reach, 0.34, 0.12, 0.7, 0x3a3d42, 0, 'iron');
      S.box(F, 0, h - 0.19, reach, 0.26, 0.03, 0.56, 0xfff3c4);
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
      }
      k.slab(al0 - 0.6, al1 + 0.6, out0, out1, top + h + 0.3, 0xd9dcdf, { skirt: 0.22, walk: false, step: 7.5 });
    },
    // a name board on two posts, lettered on both faces: yellow on blue
    board(al, out, y, text, w = 4.2, turn = Math.PI / 2) {
      const F = k.on(al, out, 0, turn); F.y = y;
      for (const sx of [-w / 2 + 0.1, w / 2 - 0.1]) S.box(F, sx, 1.3, 0, 0.12, 2.6, 0.12, 0x2a3140);
      for (const face of [0, Math.PI]) S.front(Site.sub(F, 0, 0, 0, face), -w / 2, 1.75, w / 2, 2.55, 0.07, (g, W, H) => { g.fillStyle = rgb(BLUE); g.fillRect(0, 0, W, H); g.strokeStyle = rgb(YELLOW); g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8); K.paintLetters(g, text, W / 2, H / 2 + 1, W - 26, H * 0.6, rgb(YELLOW), 'rgba(0,0,0,0.35)'); }, 0.75, 'board|' + text);
    },
    // parked cars: type -> a place and a turn (0 = nose toward the track)
    car(type, al, out, y, turn = 0, color = null) { const p = pt(al, out); (cars[type] || (cars[type] = [])).push({ x: p.x, y, z: p.z, yaw: p.yaw + turn, color: color ?? ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)] }); },
    // a row of parking bays along the track with cars in most of them
    carRow(al0, al1, out, y, turn, fill = 0.7, type = null) { for (let al = al0; al <= al1; al += 2.9) if (rng() < fill) k.car(type || ['sedan', 'suv', 'pickup', 'suv', 'pickup', 'electric'][Math.floor(rng() * 6)], al, out, y, turn); },
    // someone standing: turn 0 = facing the track
    person(al, out, y, turn = 0, look = null) { const p = pt(al, out); folk.push({ x: p.x, y, z: p.z, yaw: p.yaw + turn, look: look ?? Math.floor(rng() * 5) }); },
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
// a steel-sashed window of the 1940s: dark glass in small panes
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
// o = { w (m), floors, bays, door: bay index or null, name, seed }
function moderneWall(g, W, H, o) {
  const rng = mulberry32(o.seed || 1), lit = [], FLOOR = 3.8, bw = W / o.bays;
  g.fillStyle = rgb(CREAM); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,80,60,${0.02 + rng() * 0.03})`; g.fillRect(rng() * W, 0, 6 + rng() * 30, H); }          // weather streaks
  g.fillStyle = rgb(0xb9b09c); g.fillRect(0, H - 0.8 * PX, W, 0.8 * PX);
  g.fillStyle = 'rgba(0,0,0,0.2)'; for (let k2 = 0; k2 < 3; k2++) g.fillRect(0, (0.3 + k2 * 0.2) * PX, W, 0.05 * PX);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, W, 0.1 * PX);
  for (let i = 0; i < o.bays; i++) {
    const cx = (i + 0.5) * bw, ww = Math.min(2.0 * PX, bw * 0.56), x = cx - ww / 2, yTop = H - (0.95 + (o.floors - 1) * FLOOR + 2.5) * PX, yBot = H - 0.95 * PX;
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(i * bw - 0.1 * PX, 1.05 * PX, 0.2 * PX, H - 1.9 * PX);                                        // the joint between two piers
    g.fillStyle = '#5d665f'; g.fillRect(x - 0.14 * PX, yTop - 0.14 * PX, ww + 0.28 * PX, yBot - yTop + 0.14 * PX);                               // the recess
    for (let f = 0; f < o.floors; f++) {
      const wy = H - (0.95 + f * FLOOR + 2.5) * PX;
      if (f === 0 && i === o.door) {
        g.fillStyle = '#2a2f33'; g.fillRect(x - 0.3 * PX, H - 3.2 * PX, ww + 0.6 * PX, 3.2 * PX);
        for (const dx of [0, 1]) { const r = [x - 0.2 * PX + dx * (ww / 2 + 0.2 * PX), H - 2.9 * PX, ww / 2, 2.8 * PX]; sash(g, ...r, 1, 2); lit.push(r); }
        g.fillStyle = '#b89a3a'; g.fillRect(cx - 0.05 * PX, H - 1.8 * PX, 0.1 * PX, 0.6 * PX);
        continue;
      }
      const r = sash(g, x, wy, ww, 2.5 * PX, 3, 5);
      if (rng() < 0.7) lit.push(r);
      if (f < o.floors - 1) { g.fillStyle = '#39443f'; g.fillRect(x, wy - 1.3 * PX, ww, 1.3 * PX); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2; g.strokeRect(x, wy - 1.3 * PX, ww, 1.3 * PX); }
    }
  }
  if (o.name) {                                                                                   // raised metal letters over the doors
    const y = H - (o.nameY ?? 4.2) * PX;
    K.paintLetters(g, o.name, W / 2, y, W * 0.5, (o.nameH ?? 0.75) * PX, '#1c2b44', 'rgba(255,255,255,0.3)');
  }
  return lit;
}
// a flat-roofed concrete block w by d by h, its four walls painted with moderneWall; front is +z
function moderneBlock(S, F, w, d, h, floors, o = {}) {
  const sc = 0.5, bays = Math.round(w / 4.2), ends = Math.max(2, Math.round(d / 4.2));
  S.front(Site.sub(F, 0, 0, d / 2), -w / 2, 0, w / 2, h, 0, (g, W, H) => moderneWall(g, W, H, { floors, bays, door: o.door ? (bays - 1) / 2 : null, name: o.name, nameY: o.nameY, nameH: o.nameH, seed: o.seed }), sc);
  S.front(Site.sub(F, 0, 0, -d / 2, Math.PI), -w / 2, 0, w / 2, h, 0, (g, W, H) => moderneWall(g, W, H, { floors, bays, door: o.backDoor ? (bays - 1) / 2 : null, name: o.backName, nameY: o.nameY, nameH: o.nameH, seed: (o.seed || 1) + 5 }), sc);
  for (const sx of [-1, 1]) if (!(sx < 0 ? o.noLeft : o.noRight)) S.front(Site.sub(F, sx * w / 2, 0, 0, sx * Math.PI / 2), -d / 2, 0, d / 2, h, 0, (g, W, H) => moderneWall(g, W, H, { floors, bays: ends, seed: (o.seed || 1) + 9 + sx }), sc);
  S.quad('paint', F, [-w / 2, h - 0.5, d / 2], [w / 2, h - 0.5, d / 2], [w / 2, h - 0.5, -d / 2], [-w / 2, h - 0.5, -d / 2], [0, 0, 1, 1], 0x55585c, true);       // the roof, inside the parapet
  for (const [x, z, bw, bd] of [[0, d / 2 - 0.15, w, 0.3], [0, -d / 2 + 0.15, w, 0.3], [w / 2 - 0.15, 0, 0.3, d], [-w / 2 + 0.15, 0, 0.3, d]]) S.box(F, x, h + 0.06, z, bw + 0.12, 0.14, bd + 0.12, 0xcfc8b4);   // coping
  const rng = mulberry32((o.seed || 1) * 7);
  for (let i = 0; i < Math.round(w / 9); i++) S.box(F, -w / 2 + 3 + rng() * (w - 6), h - 0.5 + 0.55, (rng() - 0.5) * (d - 4), 1.4 + rng(), 1.1, 1.2 + rng(), 0x8c9198);              // vents and fans on the roof
  S.blocker(F, 0, 0, w / 2 + 0.1, d / 2 + 0.1, h);
}

// A hall of timber and stone under one big gabled roof (the Fairbanks depot, the Denali visitor centre): stone
// to the sills, boards above, wide eaves, and a cross gable in the middle of the front that is all glass.
// o = { w, d, h, wall, roof, name, surf, glassW, pal }
function lodge(S, F, o) {
  const w = o.w, d = o.d, H = o.h ?? 4.4, rise = d * 0.36, z = d / 2, p = o.pal, gw = o.glassW ?? 9, GH = H + rise * 0.9, gd = 3.2;
  const long = (G, mirror, cut) => S.front(G, -w / 2, 0, w / 2, H, 0, (g, W, Hp) => {
    const lit = [];
    K.paintSiding(g, 0, 0, W, Hp, p.body, o.surf === 'log' ? 'plank' : 'clap');
    if (o.surf === 'log') for (let y = 0; y < Hp; y += 21) { g.fillStyle = 'rgba(255,250,240,0.4)'; g.fillRect(0, y, W, 2.5); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y + 2.5, W, 2); }
    g.fillStyle = rgb(0x8a8479); g.fillRect(0, Hp - 1.0 * PX, W, 1.0 * PX);                                         // stone to the sills
    for (let x = 0; x < W; x += 0.6 * PX) for (let y = Hp - 1.0 * PX; y < Hp; y += 0.33 * PX) { g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.5; g.strokeRect(x + ((y / 21 | 0) % 2) * 0.3 * PX, y, 0.6 * PX, 0.33 * PX); }
    g.fillStyle = rgb(p.trim); g.fillRect(0, 0, W, 0.22 * PX);
    const n = Math.round(w / 3.4);
    for (let i = 0; i < n; i++) {
      const cx = W * (i + 0.5) / n;
      if (cut && Math.abs(cx - W / 2) < (gw / 2 + 0.4) * PX) continue;                                               // behind the glass gable
      if ((i + (mirror ? 2 : 0)) % 5 === 3) K.paintDoor(g, cx - 0.9 * PX, Hp - 2.3 * PX, 1.8 * PX, 2.3 * PX, p, { double: true, glass: true, color: p.accent, transom: 0.4 * PX });
      else lit.push(K.paintWindow(g, cx - 0.75 * PX, Hp - 3.0 * PX, 1.5 * PX, 1.9 * PX, p, { curtain: false }));
    }
    return lit;
  }, 0.5);
  long(Site.sub(F, 0, 0, z), false, true);
  long(Site.sub(F, 0, 0, -z, Math.PI), true, false);
  for (const sx of [-1, 1]) {
    const G = Site.sub(F, sx * w / 2, 0, 0, sx * Math.PI / 2);
    S.wall(o.surf === 'log' ? 'log' : 'clap', G, -z, 0, z, 0, 1.0, H, p.body); S.wall('stone', G, -z, 0, z, 0, 0, 1.0, 0xffffff);
    S.gable(o.surf === 'log' ? 'log' : 'clap', G, -z, 0, z, 0, H, H + rise, p.body);
    K.sideWindow(S, G, 0, 1.2, 0.02, 0, 1.4, 1.8, p, true);
    if (o.name) S.front(G, -2.6, H + 0.2, 2.6, H + 1.0, 0.06, (g, W, Hp) => { g.fillStyle = rgb(BLUE); g.fillRect(0, 0, W, Hp); g.strokeStyle = rgb(YELLOW); g.lineWidth = 4; g.strokeRect(4, 4, W - 8, Hp - 8); K.paintLetters(g, o.name, W / 2, Hp / 2 + 1, W - 26, Hp * 0.6, rgb(YELLOW), 'rgba(0,0,0,0.35)'); });
  }
  K.gableRoof(S, F, w, d, H, rise, { ridge: 'x', surf: 'tin', col: o.roof, over: 1.5, trim: p.trim });
  // the glass gable: a porch-high wall of glass under its own roof, timber posts, the name over the doors
  const C = Site.sub(F, 0, 0, z + gd / 2);
  S.front(Site.sub(C, 0, 0, gd / 2), -gw / 2, 0, gw / 2, GH - 0.9, 0, (g, W, Hp) => {
    g.fillStyle = rgb(p.trim); g.fillRect(0, 0, W, Hp);
    const lit = [], n = Math.round(gw / 1.8);
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const r = [W * i / n + 5, j ? Hp * 0.46 : Hp * 0.1, W / n - 10, j ? Hp * 0.54 - 6 : Hp * 0.34]; sash(g, ...r, 1, 1); lit.push(r); }
    g.fillStyle = rgb(p.accent); g.fillRect(W / 2 - 1.0 * PX, Hp - 2.35 * PX, 2.0 * PX, 2.35 * PX); sash(g, W / 2 - 0.9 * PX, Hp - 2.25 * PX, 0.85 * PX, 2.0 * PX, 1, 1); sash(g, W / 2 + 0.05 * PX, Hp - 2.25 * PX, 0.85 * PX, 2.0 * PX, 1, 1);
    if (o.name) { g.fillStyle = rgb(p.trim); g.fillRect(W * 0.14, Hp * 0.01, W * 0.72, 0.7 * PX); K.paintLetters(g, o.name, W / 2, Hp * 0.01 + 0.36 * PX, W * 0.66, 0.5 * PX, '#f3ecd8', 'rgba(0,0,0,0.4)'); }
    return lit;
  }, 0.5);
  S.gable('clap', C, -gw / 2, gd / 2, gw / 2, gd / 2, GH - 0.9, GH - 0.9 + gw * 0.3, p.body);
  for (const sx of [-1, 1]) S.wall('clap', C, sx * gw / 2, sx > 0 ? gd / 2 : -gd / 2, sx * gw / 2, sx > 0 ? -gd / 2 : gd / 2, 0, GH - 0.9, p.body);
  K.gableRoof(S, Site.sub(C, 0, 0, -z / 2), gw, gd + z, GH - 0.9, gw * 0.3, { surf: 'tin', col: o.roof, over: 0.9, trim: p.trim });
  for (const sx of [-1, 1]) S.box(C, sx * (gw / 2 + 0.25), (GH - 0.9) / 2, gd / 2 + 0.25, 0.4, GH - 0.9, 0.4, 0x6b4a2e);
  K.chimney(S, F, w * 0.32, -d * 0.2, H + rise * 0.5, 2.4, 0x8a8479);
  S.blocker(F, 0, 0, w / 2 + 0.1, d / 2 + 0.1, H + rise); S.blocker(C, 0, 0, gw / 2 + 0.3, gd / 2 + 0.3, GH);
}

// a platform with a yellow line and a white edge, lamps down its length, benches against the building side
function platform(k, al0, al1, out1, top, col = CONC, lamps = true) {
  k.slab(al0, al1, 2.3, out1, top, col);
  k.paint(al0, al1, 2.3, 2.5, top, 0xe8e8e2); k.paint(al0, al1, 2.9, 3.15, top, 0xe2b21c);
  if (lamps) for (let al = al0 + 6; al < al1 - 3; al += 24) k.mast(al, out1 - 0.45, k.pt(al).y + top, 6.2, 1.3);
}
// a flagpole with the flag of Alaska (eight gold stars on blue: the Big Dipper and the North Star) or the Stars and Stripes
function flag(S, F, x, z, which) {
  S.tube(F, x, 0, z, 0.07, 0.04, 9, 0xc9ced4, 8, 'iron'); S.tube(F, x, 9, z, 0.09, 0.02, 0.14, 0xd9b23c, 8);
  for (const face of [0, Math.PI]) S.front(Site.sub(F, x + (face ? -1.0 : 1.0), 0, z, face), -0.95, 7.6, 0.95, 8.85, 0.02, (g, W, H) => {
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

// ================================================================== the towns
const TOWNS = [
  // ------------------------------------------------------------ Anchorage
  { id: 'anchorage', centre: [0, 30], spot: [6, 5.4], clear: [[0, 40, 200], [-290, -30, 95], [0, -20, 110], [150, 60, 120], [-150, 60, 120]],
    build(k, S, env) {
      const TOP = 0.3, y0 = k.pt(0).y + TOP;
      // one level slab for the platform, the depot and the forecourt; the platform runs on north and south of it
      k.slab(-62, 62, 2.3, 58, TOP, CONC, { step: 8 });
      platform(k, -108, -62, 8.5, TOP); platform(k, 62, 108, 8.5, TOP);
      k.paint(-62, 62, 2.3, 2.5, TOP, 0xe8e8e2); k.paint(-62, 62, 2.9, 3.15, TOP, 0xe2b21c);
      // the depot: three storeys in the middle, a two-storey wing each side; its doors are on the town side
      const D = k.on(0, 18, TOP);
      moderneBlock(S, D, 34, 13, 12.6, 3, { backDoor: true, backName: 'ALASKA RAILROAD', name: 'ANCHORAGE', nameY: 11.5, nameH: 0.8, door: true, seed: 3 });
      moderneBlock(S, Site.sub(D, -27.4, 0, 0), 20.8, 11, 8.8, 2, { noRight: true, seed: 11 });
      moderneBlock(S, Site.sub(D, 27.4, 0, 0), 20.8, 11, 8.8, 2, { noLeft: true, seed: 17 });
      S.box(D, 0, 3.55, -8.2, 9, 0.3, 3.4, 0xd9dcdf); for (const sx of [-4, 4]) S.tube(D, sx, 0, -9.6, 0.12, 0.12, 3.4, STEEL, 8, 'iron');   // the canopy over the street doors
      k.canopy(-37, 37, 2.6, 11.2, 9.6, TOP);
      for (const al of [-30, -18, 18, 30]) K.bench(S, k.on(al, 10.6, TOP), 0, 0);
      // two baggage carts on the platform
      for (const al of [-44, 46]) { const C = k.on(al, 6.5, TOP, Math.PI / 2); S.box(C, 0, 0.62, 0, 1.3, 0.1, 2.6, 0x2a5a8a); for (const e of [-1, 1]) { S.box(C, 0, 1.0, e * 1.28, 1.3, 0.8, 0.05, 0x2a5a8a); for (const sx of [-0.6, 0.6]) S.tube(Site.sub(C, sx, 0.26, e * 0.9, 0), 0, -0.26, 0, 0.26, 0.26, 0.5, 0x1b1c1e, 10); } for (let i = 0; i < 4; i++) S.box(C, (i % 2 - 0.5) * 0.55, 0.9 + (i > 1 ? 0.36 : 0), (i % 3 - 1) * 0.6, 0.5, 0.36, 0.7, [0x7a5a3a, 0x33506e, 0x6e2f2a, 0x2f5f3a][i]); }
      // the forecourt: a drop-off lane at the doors, then the car park; flags by the door
      k.paint(-58, 58, 27, 56, TOP, ASPH);
      for (const out of [36, 47.5]) for (let al = -55; al <= 55; al += 2.9) k.paint(al - 0.07, al + 0.07, out - 2.6, out + 2.6, TOP + 0.01, 0xe8e8e2);
      k.carRow(-53.5, 53.5, 33.6, y0, Math.PI, 0.62); k.carRow(-53.5, 53.5, 38.4, y0, 0, 0.5); k.carRow(-53.5, 53.5, 45.1, y0, Math.PI, 0.55); k.carRow(-53.5, 53.5, 49.9, y0, 0, 0.4);
      k.car('taxi', -8, 29, y0, Math.PI / 2, 0xf2c417); k.car('taxi', -2, 29, y0, Math.PI / 2, 0xf2c417); k.car('bus', 14, 29.3, y0, Math.PI / 2, 0xe9e9e6);
      { const Fg = k.on(0, 25.6, TOP); flag(S, Fg, -6.5, 0, 'us'); flag(S, Fg, 6.5, 0, 'ak'); }
      for (const al of [-50, -25, 25, 50]) { k.mast(al, 42, y0, 9, 2.2); }
      k.board(-70, 7.6, y0, 'ANCHORAGE'); k.board(70, 7.6, y0, 'ANCHORAGE');
      // First Avenue along the back of the car park, and downtown on the bluff beyond it
      k.drape(-170, 170, 59, 68, ASPH, 'paint', 0.1);
      const rng = k.rng, blocks = [[-140, 92, 30, 24, 16, 'brick'], [-104, 96, 26, 26, 34, 'office'], [-66, 92, 32, 22, 22, 'brick'], [-24, 100, 30, 30, 74, 'glass'], [22, 94, 34, 24, 28, 'office'], [64, 98, 28, 28, 52, 'glass'], [104, 92, 30, 22, 18, 'brick'], [142, 96, 28, 26, 40, 'office'], [-90, 136, 30, 26, 46, 'glass'], [0, 140, 36, 26, 30, 'office'], [84, 138, 30, 26, 62, 'glass']];
      for (const [al, out, w, d, h, style] of blocks) {
        const F = k.stand(al, out, w + 4, d + 4, Math.PI, 0x9b9d99), tint = [0xffffff, 0xe9dcc4, 0xd8e2ea, 0xf0e6d2][Math.floor(rng() * 4)];
        const b = h > 45 ? buildTower({ w, d, h, style, tint, seed: 20 + al, crown: ['flat', 'step', 'slab'][Math.floor(rng() * 3)], podium: false }) : buildBlock({ w, d, h, style, tint, seed: 20 + al });
        k.add(b, F); k.block(F, w / 2 + 0.3, d / 2 + 0.3, h);
      }
      // ---- across the tracks: the engine shop, with its apron, a shop track and an engine on it, fuel and sand ----
      {
        const F = k.stand(-290, -46, 50, 26, 0, 0x9b9d99);
        const shed = buildShed({ w: 48, d: 24, eave: 9.5, roof: 'gable', rise: 3.2, wall: 0xd3d8dc, trim: BLUE, roofColor: 0x8d959c, seed: 41, windows: { sill: 5.6, h: 1.6 },
          doors: [{ side: 'front', at: -14, w: 5.4, h: 6.6, kind: 'roller' }, { side: 'front', at: 0, w: 5.4, h: 6.6, kind: 'roller' }, { side: 'front', at: 14, w: 5.4, h: 6.6, kind: 'roller' }, { side: 'left', at: 0, w: 2.4, h: 2.6, kind: 'glass' }] });
        k.add(shed.group, Site.sub(F, 0, -0.35, 0)); k.block(F, 24.3, 12.3, 13);
        S.front(Site.sub(F, 0, 0, 12.2), -9, 7.4, 9, 9.0, 0.05, (g, W, H) => { g.fillStyle = rgb(BLUE); g.fillRect(0, 0, W, H); K.paintLetters(g, 'ALASKA RAILROAD  ·  LOCOMOTIVE SHOP', W / 2, H / 2, W - 30, H * 0.5, rgb(YELLOW), 'rgba(0,0,0,0.3)'); }, 0.5);
        k.slab(-322, -258, -9.5, -33.8, -0.25, 0xa9a69c, { step: 8 });
        // the shop track: ballast, ties, two rails, a stop at each end; a GP40-2 stands on it
        const yT = k.pt(-290).y;
        k.slab(-316, -262, -19.2, -22.8, -0.18, 0x7d776c, { skirt: 0, walk: false, step: 6 });
        for (let al = -315; al <= -263; al += 0.6) { const T = k.on(al, -21, -0.18); S.box(T, 0, 0.07, 0, 0.24, 0.14, 2.6, 0x4a3a2a); }
        for (const e of [-0.7175, 0.7175]) k.slab(-316, -262, -21 + e - 0.04, -21 + e + 0.04, 0, 0x6a625a, { skirt: 0.16, walk: false, step: 6 });
        for (const al of [-316, -262]) K.bufferStop(S, k.on(al, -21, -0.14, al < -290 ? -Math.PI / 2 * 1 : Math.PI / 2));
        const eng = buildARRGP40('3004'), E = k.on(-281, -21, 0, Math.PI / 2);
        k.add(eng.group, E); k.block(E, 1.6, eng.length / 2 + 0.2, eng.topY + 0.4);
        // fuel tanks in a bund, the sand tower, a rack of spare wheel sets
        const U = k.stand(-236, -30, 16, 9, 0, 0xa9a69c);
        for (const sx of [-4, 4]) { S.tube(U, sx, 0.4, 0, 3.0, 3.0, 6.5, 0xe6e8ea, 20); S.tube(U, sx, 6.9, 0, 3.0, 0.4, 0.7, 0xd0d3d6, 20); S.box(U, sx, 3.6, 3.03, 0.5, 6.4, 0.06, STEEL, 0, 'iron'); }
        for (const [bx, bz, bw, bd] of [[0, 4.6, 16.4, 0.3], [0, -4.6, 16.4, 0.3], [8.1, 0, 0.3, 9.4], [-8.1, 0, 0.3, 9.4]]) S.box(U, bx, 0.45, bz, bw, 0.9, bd, 0xb9b6ad);
        S.blocker(U, 0, 0, 8.3, 4.8, 7.5);
        const N = k.on(-250, -14.5, -0.25);
        S.tube(N, 0, 5.2, 0, 1.3, 1.3, 4.2, 0xb9bec5, 14, 'iron'); S.tube(N, 0, 3.8, 0, 0.25, 1.3, 1.4, 0xb9bec5, 14, 'iron'); S.tube(N, 0, 9.4, 0, 1.3, 0.2, 0.7, 0xa9aeb5, 14, 'iron');
        for (const [lx, lz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) S.box(N, lx, 2.6, lz, 0.18, 5.2, 0.18, STEEL, 0, 'iron');
        S.beam(N, [0, 3.8, 0], [0, 3.3, 4.2], 0.14, STEEL, 'iron'); S.blocker(N, 0, 0, 1.4, 1.4, 10);
        for (let i = 0; i < 4; i++) { const Wh = k.on(-304 + i * 1.4, -12.5, -0.25, Math.PI / 2); for (const sx of [-0.72, 0.72]) S.tube(Site.sub(Wh, sx, 0.46, 0), 0, -0.05, 0, 0.46, 0.46, 0.1, 0x3a3835, 14, 'iron'); S.box(Wh, 0, 0.46, 0, 1.5, 0.14, 0.14, 0x4a4d52, 0, 'iron'); }
        for (const al of [-316, -292, -268]) k.mast(al, -32.5, yT - 0.25, 10, 3);
        k.car('pickup', -252, -27, yT - 0.25, 0, 0xe9e9e6); k.car('pickup', -256, -27, yT - 0.25, 0, 0xf2c417); k.car('truck', -324, -24, yT - 0.25, Math.PI / 2, 0x1f3a66);
        k.person(-270, -14, yT - 0.25, 0.5, 5); k.person(-268.6, -14.6, yT - 0.25, -1.9, 3);
      }
      // people: waiting on the platform, coming out of the doors
      for (const [al, out, turn] of [[-22, 5, 0], [-20.6, 5.4, 0.4], [-9, 4.4, 0], [-3, 6.2, 2.4], [-1.8, 6.6, -1], [8, 4.2, 0.2], [15, 5.6, 0], [16.2, 5.2, -0.6], [28, 4.6, 0.1], [40, 5.2, 0], [-36, 6, 0.3], [52, 7, 3.0]]) k.person(al, out, y0, turn);
      for (const [al, out, turn] of [[-3, 27.5, 3.1], [2, 26.8, 2.6], [9, 28, 1.6], [-12, 31, 0]]) k.person(al, out, y0, turn);
      k.person(46.8, 5.2, y0, 1.6, 5);
    } },
  // ------------------------------------------------------------ Talkeetna
  { id: 'talkeetna', centre: [20, 50], spot: [0, 4.6], clear: [[10, 45, 120]],
    build(k, S, env) {
      const TOP = 0.3, y0 = k.pt(0).y + TOP, rng = k.rng;
      k.slab(-46, 46, 2.3, 7.0, TOP, 0xb5a488);
      for (const al of [-34, -12, 12, 34]) K.lampPost(S, k.on(al, 6.6, TOP), 0, 0);
      K.depot(S, k.stand(0, 11.6, 16, 7), { len: 15, d: 6.5, name: 'TALKEETNA', pal: ARR_PAL, seed: 33 });
      k.board(-30, 6.4, y0, 'TALKEETNA', 3.8); k.board(30, 6.4, y0, 'TALKEETNA', 3.8);
      // Main Street runs away from the track at the north end of the platform: gravel, buildings facing it from both sides
      k.drape(28, 38, 9, 140, 0x8f8778, 'dirt');
      k.drape(-20, 28, 17, 24, 0x8f8778, 'dirt');
      const row = [
        [46.5, 24, 'store', { w: 10, d: 12, sign: "NAGLEY'S STORE", pal: { body: 0x8a3b2c, trim: 0xefe6d2, accent: 0x3a2a22 }, seed: 5 }],
        [19.5, 34, 'store', { w: 9, d: 12, floors: 2, sign: 'FAIRVIEW INN', pal: { body: 0xe4ded0, trim: 0x2f5a3a, accent: 0x2f5a3a }, balcony: true, seed: 6 }],
        [46.5, 42, 'cabin', { w: 8, d: 7, kind: 'log', porch: true, seed: 7, pal: { body: 0x8a6a48, trim: 0xe8e2d2, accent: 0x5a3a26 } }],
        [19.5, 52, 'store', { w: 11, d: 13, sign: 'ROADHOUSE', sub: 'BAKERY · ROOMS', pal: { body: 0x7a5c40, trim: 0xe8dcc0, accent: 0x4a2a22 }, seed: 8 }],
        [46.5, 60, 'store', { w: 8, d: 11, sign: 'AIR TAXI', sub: 'FLIGHTSEEING', pal: { body: 0x7e8ea0, trim: 0xe8e4da, accent: 0x34404e }, seed: 9 }],
        [19.5, 70, 'cabin', { w: 6.5, d: 7, kind: 'log', porch: true, seed: 10, pal: { body: 0x7a5a3c, trim: 0xd9cfae, accent: 0x5a3a26 } }],
        [46.5, 77, 'store', { w: 9, d: 12, sign: 'GENERAL STORE', pal: { body: 0xc9b458, trim: 0xf0ead8, accent: 0x5a4a22 }, seed: 12 }],
        [19.5, 88, 'cabin', { w: 7, d: 8, kind: 'log', porch: true, seed: 13, pal: { body: 0x8a6a48, trim: 0xe8e2d2, accent: 0x2f5a3a } }],
        [46.5, 96, 'cabin', { w: 6, d: 7, kind: 'batten', porch: true, seed: 14 }],
        [19.5, 106, 'cabin', { w: 6, d: 7, kind: 'log', seed: 15, pal: { body: 0x6f5238, trim: 0xd9cfae, accent: 0x5a3a26 } }],
      ];
      for (const [al, out, kind, o] of row) {
        const depth = (o.d || 7) + 3, F = k.stand(al, out, (o.w || 6) + 1, depth, al > 33 ? Math.PI / 2 : -Math.PI / 2);     // its front toward the street
        K[kind](S, F, o);
      }
      K.hitchRail(S, k.on(26.5, 30, 0, Math.PI / 2), 0, 0, 3);
      { const F = k.stand(33, 16, 3, 1, 0); for (const sx of [-1.6, 1.6]) S.box(F, sx, 1.4, 0, 0.16, 2.8, 0.16, 0x5a3a26); S.front(F, -1.9, 1.5, 1.9, 2.9, 0.09, (g, W, H) => { g.fillStyle = '#3b5a3a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#e8dcc0'; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8); K.paintLetters(g, 'WELCOME TO', W / 2, H * 0.24, W - 30, H * 0.2, '#e8dcc0'); K.paintLetters(g, 'BEAUTIFUL DOWNTOWN', W / 2, H * 0.5, W - 30, H * 0.22, '#e8dcc0'); K.paintLetters(g, 'TALKEETNA', W / 2, H * 0.78, W - 30, H * 0.26, '#f6c21c'); }); }
      const gAt = (al, out) => { const p = k.pt(al, out); return env.groundAt(p.x, p.z) + 0.1; };
      for (const [al, out, t] of [[29.6, 30, 0], [29.6, 47, 0], [36.4, 51, Math.PI], [29.6, 64, 0], [36.4, 84, Math.PI]]) k.car(['pickup', 'suv', 'pickup'][Math.floor(rng() * 3)], al, out, gAt(al, out), t);
      for (const [al, out, turn] of [[-8, 4.8, 0], [-6.8, 5.2, 0.5], [6, 4.6, 0], [20, 5, -0.3]]) k.person(al, out, y0, turn);
      for (const [al, out, turn] of [[32, 28, 1.2], [33.4, 28.6, -2], [31, 56, 3], [35, 70, 0.4]]) k.person(al, out, gAt(al, out), turn);
    } },
  // ------------------------------------------------------------ Denali Park
  { id: 'denali', centre: [0, 45], spot: [0, 4.8], clear: [[0, 45, 150]],
    build(k, S, env) {
      const TOP = 0.3, y0 = k.pt(0).y + TOP, PARK = { body: 0x6b4a2e, trim: 0x2f4a30, accent: 0x2f4a30 };
      platform(k, -70, 70, 8.0, TOP, 0xb0aa9c);
      k.slab(-34, 34, 8.0, 52, TOP, 0xa9a498, { step: 8 });
      K.depot(S, k.on(-16, 13.6, TOP), { len: 20, d: 7, name: 'DENALI PARK', pal: PARK, seed: 34 });
      // the visitor centre: a log hall with a glass gable, facing the track across the plaza
      lodge(S, k.on(12, 41, TOP), { w: 30, d: 13, h: 4.2, surf: 'log', roof: 0x3d5a45, name: 'DENALI VISITOR CENTER', glassW: 9, pal: { body: 0x7a5a3c, trim: 0x2f4a30, accent: 0x5a3a26 } });
      // the park's sign: routed boards on stone piers
      { const F = k.on(16, 21, TOP); for (const sx of [-2.6, 2.6]) S.box(F, sx, 0.9, 0, 0.9, 1.8, 0.9, 0xffffff, 0, 'stone');
        for (const face of [0, Math.PI]) S.front(Site.sub(F, 0, 0, 0, face), -2.2, 0.5, 2.2, 2.2, 0.12, (g, W, H) => { g.fillStyle = '#4a3220'; g.fillRect(0, 0, W, H); g.strokeStyle = '#2a1c10'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); K.paintLetters(g, 'DENALI', W / 2, H * 0.3, W - 40, H * 0.36, '#f3ecd8'); K.paintLetters(g, 'NATIONAL PARK AND PRESERVE', W / 2, H * 0.62, W - 40, H * 0.16, '#f3ecd8'); K.paintLetters(g, 'NATIONAL PARK SERVICE', W / 2, H * 0.84, W - 60, H * 0.11, '#d9b23c'); }, 0.75, 'nps-sign'); }
      { const Fg = k.on(-4, 22, TOP); flag(S, Fg, 0, 0, 'us'); flag(S, Fg, 3, 0, 'ak'); }
      for (const [al, out] of [[4, 12], [10, 12], [-2, 30], [26, 30]]) K.bench(S, k.on(al, out, TOP), 0, 0);
      // the bus loop north of the plaza: the park's tan-and-green buses wait nose to tail; cars park south of it
      k.slab(34, 96, 10, 46, TOP, ASPH, { step: 8 });
      for (let i = 0; i < 5; i++) k.car('bus', 44 + i * 11.5, 14.5, y0, Math.PI / 2, i % 2 ? 0x6f8a55 : 0xc9b98a);
      for (let i = 0; i < 2; i++) k.car('bus', 52 + i * 11.5, 30, y0, -Math.PI / 2, 0xc9b98a);
      k.slab(-92, -34, 10, 40, TOP, ASPH, { step: 8 });
      for (const out of [17.5, 32.5]) for (let al = -89; al <= -37; al += 2.9) k.paint(al - 0.07, al + 0.07, out - 2.5, out + 2.5, TOP + 0.01, 0xe8e8e2);
      k.carRow(-87.5, -38, 15.1, y0, Math.PI, 0.6); k.carRow(-87.5, -38, 19.9, y0, 0, 0.5); k.carRow(-87.5, -38, 30.1, y0, Math.PI, 0.5, 'suv');
      for (const al of [-80, -50, 50, 80]) k.mast(al, 27, y0, 8, 2);
      k.board(-50, 7.2, y0, 'DENALI PARK', 4.6); k.board(50, 7.2, y0, 'DENALI PARK', 4.6);
      for (const [al, out, turn] of [[-12, 4.8, 0], [-10.8, 5.2, 0.4], [-2, 4.4, 0], [3, 6, 2.6], [4.2, 6.4, -0.8], [18, 4.6, 0.2], [30, 5.2, 0], [14, 24, 3.1], [15.4, 24.4, 2.7], [17, 24, -2.7], [8, 30, 1.2], [44, 19, -1.6], [47, 19.4, 1.5], [22, 31, 0.4]]) k.person(al, out, y0, turn);
    } },
  // ------------------------------------------------------------ Healy: the coal loadout over the mine spur
  { id: 'healy', side: 1, centre: [-20, -40], spot: [0, 5], clear: [[-20, -50, 130]],
    build(k, S, env) {
      const y0 = k.pt(0).y, DARK = 0x4f555c, CLAD = 0x8f979e, COAL = 0x17181b;
      // a section house and a short gravel platform on the east side
      k.slab(-14, 14, 2.3, 6, 0.3, 0x9a9488);
      K.railShed(S, k.stand(0, 9.5, 6, 5), { w: 5.5, d: 4.2, pal: ARR_PAL, sign: 'HEALY' }); K.lampPost(S, k.on(5, 5.4, 0.3), 0, 0);
      // the tipple stands over the spur (5.5 m west of the main): four legs clear of both tracks, the bin above, a chute down to the car
      const T = k.on(-20, -5.5, 0);
      for (const [lx, lz] of [[-4, -2.9], [4, -2.9], [-4, 3.6], [4, 3.6]]) { S.box(T, lx, 4, lz, 0.5, 8, 0.5, DARK, 0, 'iron'); S.box(T, lx, 0.25, lz, 1.1, 0.5, 1.1, 0xa9a69c); S.blockers.push([...Site.at(T, lx, 0, lz).filter((_, i) => i !== 1), T.yaw, 0.4, 0.4, T.y + 8]); }
      for (const lz of [-2.9, 3.6]) { S.beam(T, [-4, 0.6, lz], [4, 7.6, lz], 0.2, DARK, 'iron'); S.beam(T, [4, 0.6, lz], [-4, 7.6, lz], 0.2, DARK, 'iron'); }
      S.box(T, 0, 12.5, 0.35, 9, 9, 7.6, CLAD, 0, 'tin'); S.box(T, 0, 8.1, 0.35, 9.3, 0.4, 7.9, DARK, 0, 'iron');                       // the bin, clad in sheet iron
      S.box(T, 0, 17.6, 0.35, 9.4, 1.2, 8, 0x6f757c, 0, 'tin');
      S.tube(T, 0, 6.2, 0, 1.6, 0.5, 1.9, DARK, 12, 'iron', false); S.box(T, 0, 5.6, 0, 1.1, 1.2, 1.1, DARK, 0, 'iron');                // the loading chute over the car
      S.front(Site.sub(T, 0, 0, -3.47, Math.PI), -3.6, 12.6, 3.6, 14.4, 0.03, (g, W, H) => { g.fillStyle = '#1f3a66'; g.fillRect(0, 0, W, H); K.paintLetters(g, 'USIBELLI COAL MINE', W / 2, H / 2, W - 30, H * 0.5, '#f6c21c'); });
      for (const y of [9.6, 13.4]) for (const sx of [-2.5, 0, 2.5]) K.sideWindow(S, T, sx, y, 4.17, 0, 1.0, 1.2, { body: CLAD, trim: 0x3a3d42 }, true);
      // the conveyor: a covered gallery climbing from the stockpile to the top of the bin, on bents
      const A = [0, 16.5, -3.4], Bq = [0, 2.2, -62];
      S.beam(T, A, Bq, 2.4, CLAD, 'tin');
      for (const t of [0.25, 0.5, 0.75]) { const z = A[2] + (Bq[2] - A[2]) * t, y = A[1] + (Bq[1] - A[1]) * t; for (const sx of [-1.4, 1.4]) S.beam(T, [sx * 1.6, 0, z], [sx * 0.8, y - 1.1, z], 0.3, DARK, 'iron'); S.beam(T, [-2.2, y * 0.45, z], [2.2, y * 0.45, z], 0.18, DARK, 'iron'); }
      { const G = Site.sub(T, 0, 0, -66); G.y = env.groundTop(G.x, G.z, G.yaw, 14, 14); K.rockPile(S, G, 13, 7, COAL, 5); K.rockPile(S, Site.sub(G, 16, 0, -6), 9, 5, COAL, 9); K.rockPile(S, Site.sub(G, -15, 0, 4), 8, 4.5, 0x1f2023, 3);
        S.box(G, 0, 1.1, 5, 3.4, 2.2, 5, 0x6f757c, 0, 'tin'); S.blocker(G, 0, 0, 12, 12, 5); }
      for (const al of [-44, 4]) k.mast(al, -12, y0 - 0.3, 11, 3.5);
      k.car('pickup', -34, -14.5, y0 - 0.3, Math.PI / 2, 0xe9e9e6); k.car('truck', -52, -18, y0 - 0.3, Math.PI / 2, 0xc9a227);
      k.person(-28, -11.5, y0 - 0.3, 0.6, 3); k.person(2, 4.4, y0 + 0.3, 0, 5);
      k.board(-9, 5.2, y0 + 0.3, 'HEALY', 3);
    } },
  // ------------------------------------------------------------ Fairbanks
  { id: 'fairbanks', centre: [0, 35], spot: [4, 5], clear: [[0, 40, 170], [-300, -30, 80]],
    build(k, S, env) {
      const TOP = 0.3, y0 = k.pt(0).y + TOP;
      k.slab(-52, 52, 2.3, 60, TOP, CONC, { step: 8 });
      platform(k, -96, -52, 8.5, TOP); platform(k, 52, 96, 8.5, TOP);
      k.paint(-52, 52, 2.3, 2.5, TOP, 0xe8e8e2); k.paint(-52, 52, 2.9, 3.15, TOP, 0xe2b21c);
      // the depot of 2005: a long hall, its glass gable and doors toward the car park; the platform canopy on the track side
      lodge(S, k.on(0, 19.5, TOP, Math.PI), { w: 46, d: 15, h: 4.8, surf: 'clap', roof: 0x3f5f52, name: 'FAIRBANKS', glassW: 11, pal: { body: 0xc9a66a, trim: 0x5b3d2a, accent: 0x5b3d2a } });
      k.canopy(-30, 30, 2.6, 10.6, 9.6, TOP);
      for (const al of [-24, -8, 8, 24]) K.bench(S, k.on(al, 10.9, TOP), 0, 0);
      k.paint(-50, 50, 33, 59, TOP, ASPH);
      for (const out of [39.5, 51.5]) for (let al = -47; al <= 47; al += 2.9) k.paint(al - 0.07, al + 0.07, out - 2.6, out + 2.6, TOP + 0.01, 0xe8e8e2);
      k.carRow(-45.5, 45.5, 37.1, y0, Math.PI, 0.6); k.carRow(-45.5, 45.5, 41.9, y0, 0, 0.5); k.carRow(-45.5, 45.5, 49.1, y0, Math.PI, 0.5); k.carRow(-45.5, 45.5, 53.9, y0, 0, 0.35);
      k.car('bus', -14, 30.4, y0, Math.PI / 2, 0xe9e9e6); k.car('taxi', 6, 30.2, y0, Math.PI / 2, 0xf2c417);
      { const Fg = k.on(20, 30, TOP); flag(S, Fg, 0, 0, 'us'); flag(S, Fg, 3, 0, 'ak'); }
      for (const al of [-40, -14, 14, 40]) k.mast(al, 45.5, y0, 9, 2.2);
      k.board(-64, 7.6, y0, 'FAIRBANKS'); k.board(64, 7.6, y0, 'FAIRBANKS');
      k.drape(-150, 150, 61, 69, ASPH, 'paint', 0.1);
      // across the tracks beside the yard: the freight shed and its yard
      { const F = k.stand(-300, -42, 42, 20, 0, 0x9b9d99);
        const shed = buildShed({ w: 40, d: 18, eave: 7.5, roof: 'gable', rise: 2.8, wall: 0xcfd6dc, trim: BLUE, roofColor: 0x8d959c, seed: 43, doors: [{ side: 'front', at: -12, w: 4.6, h: 4.8, kind: 'dock' }, { side: 'front', at: 0, w: 4.6, h: 4.8, kind: 'dock' }, { side: 'front', at: 12, w: 4.6, h: 4.8, kind: 'dock' }] });
        k.add(shed.group, Site.sub(F, 0, -0.35, 0)); k.block(F, 20.3, 9.3, 11);
        const yT = k.pt(-300).y - 0.25; k.slab(-326, -274, -9.5, -32, -0.25, 0xa9a69c, { step: 8 });
        k.car('truck', -312, -24, yT, 0, 0xe9e9e6); k.car('truck', -292, -24, yT, 0, 0x1f3a66); k.car('pickup', -280, -14, yT, Math.PI / 2, 0xf2c417);
        for (const al of [-320, -280]) k.mast(al, -31, yT, 10, 3); }
      for (const [al, out, turn] of [[-18, 5, 0], [-16.6, 5.4, 0.4], [-6, 4.4, 0], [2, 6.2, 2.4], [3.2, 6.6, -1], [12, 4.2, 0.2], [24, 5.6, 0], [36, 5, 0.2], [-2, 31.5, 3.1], [3, 31, 2.6], [10, 32, 1.6]]) k.person(al, out, y0, turn);
    } },
  // ------------------------------------------------------------ Seward: the depot north of the port, the town's street behind it
  { id: 'seward', side: -1, centre: [300, 40], spot: [300, 4.8], clear: [[300, 45, 130]],
    build(k, S, env) {
      const TOP = 0.3, y0 = k.pt(300).y + TOP, rng = k.rng;
      platform(k, 262, 345, 8.0, TOP, 0xb0aa9c);
      K.depot(S, k.stand(300, 12.6, 19, 7.5), { len: 18, d: 7, name: 'SEWARD', pal: ARR_PAL, seed: 31 });
      k.board(272, 7.2, y0, 'SEWARD', 3.6); k.board(334, 7.2, y0, 'SEWARD', 3.6);
      k.drape(258, 348, 20, 28, ASPH, 'paint', 0.1);                                 // Port Avenue, along the tracks
      k.drape(318, 327, 28, 120, ASPH, 'paint', 0.1);                                // Fourth Avenue, away from them
      const row = [
        [310, 38, 'store', { w: 9, d: 12, sign: 'HARBOR CAFE', pal: { body: 0x7e8ea0, trim: 0xe8e4da, accent: 0x34404e }, seed: 51 }],
        [335, 40, 'brickBlock', { w: 12, d: 13, floors: 2, sign: 'SEWARD HOTEL', seed: 52 }],
        [310, 54, 'store', { w: 10, d: 12, floors: 2, sign: 'KENAI FJORDS TOURS', pal: { body: 0xe4ded0, trim: 0x1f3a66, accent: 0x1f3a66 }, seed: 53 }],
        [335, 58, 'store', { w: 9, d: 12, sign: 'FISH HOUSE', sub: 'TACKLE · CHARTERS', pal: { body: 0xa15a44, trim: 0xe9dcc4, accent: 0x4a2a22 }, seed: 54 }],
        [310, 70, 'cabin', { w: 7, d: 8, kind: 'clap', porch: true, seed: 55, pal: { body: 0xd8cdb4, trim: 0x6b4a36, accent: 0x6b4a36 } }],
        [335, 74, 'store', { w: 9, d: 12, sign: 'MERCANTILE', pal: { body: 0x8f9a8a, trim: 0xeae6d8, accent: 0x3f4f44 }, seed: 56 }],
        [310, 86, 'cabin', { w: 7, d: 8, kind: 'clap', porch: true, seed: 57, pal: { body: 0x7e8ea0, trim: 0xe8e4da, accent: 0x34404e } }],
        [335, 90, 'church', {}],
      ];
      for (const [al, out, kind, o] of row) K[kind](S, k.stand(al, out, (o.w || 8) + 1, (o.d || 15) + 3, al > 322 ? -Math.PI / 2 : Math.PI / 2), o);
      const gAt = (al, out) => { const p = k.pt(al, out); return env.groundAt(p.x, p.z) + 0.11; };
      for (let al = 262; al < 315; al += 6.5) if (rng() < 0.7) k.car(['pickup', 'suv', 'sedan'][Math.floor(rng() * 3)], al, 22.2, gAt(al, 22.2), Math.PI / 2);
      for (const [al, out, t] of [[320, 44, 0], [320, 62, 0], [325, 80, Math.PI]]) k.car('pickup', al, out, gAt(al, out), t);
      for (const al of [270, 300, 330]) K.lampPost(S, k.on(al, 7.5, TOP), 0, 0);
      for (const [al, out, turn] of [[292, 4.8, 0], [293.4, 5.2, 0.5], [304, 4.6, 0], [312, 5, -0.3]]) k.person(al, out, y0, turn);
      for (const [al, out, turn] of [[321, 34, 1.2], [323, 34.6, -2], [322, 66, 3]]) k.person(al, out, gAt(al, out), turn);
    } },
];

// env: { parent, tracks, addBlocker, addWalkable, groundTop(cx, cz, yaw, hw, hl), groundAt(x, z) }
// Returns { group, update(dt, viewer), setNight(k), sites, spots, stations, stats() }.
export function buildAlaskaTowns(env) {
  const group = new THREE.Group();
  group.name = 'alaska-towns';
  env.parent.add(group);
  const towns = [], sites = [], spots = {};
  let night = 0;
  for (const def of TOWNS) {
    const a = env.tracks.at[def.id];
    if (!a) continue;
    const side = def.side || a.side || 1, c = trackPoint(a, side, def.centre[0], def.centre[1]), sp = trackPoint(a, side, def.spot[0], def.spot[1]);
    towns.push({ id: def.id, def, a, side, x: c.x, z: c.z, rng: mulberry32(1923 + def.id.length * 131 + def.id.charCodeAt(0)), built: null });
    spots[def.id] = { x: sp.x, z: sp.z };
    for (const [al, out, r] of def.clear) { const p = trackPoint(a, side, al, out); sites.push({ x: p.x, z: p.z, r }); }
  }
  const tris = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return Math.round(n); };
  function build(t) {
    const t0 = performance.now(), S = new Site(), g = new THREE.Group(), detail = new THREE.Group();
    g.name = 'alaska-town-' + t.id; detail.name = 'alaska-town-detail';
    const k = makeKit(S, t, env);
    t.def.build(k, S, env);
    S.build(g, env.addBlocker, env.addWalkable);
    const n = k.finish(g, detail);
    g.add(detail);
    S.setNight(night);
    group.add(g);
    t.built = { S, g, detail, stats: { ...n, tris: tris(g), sheets: S.sheets.length, blockers: S.blockers.length, walkables: S.walkables.length, ms: Math.round(performance.now() - t0) } };
  }
  return {
    group, sites, spots, stations: towns.map((t) => t.id), towns,
    // viewer: { x, z }. Builds the nearest town that is not built yet and close enough (one a call), hides far ones.
    update(dt, viewer) {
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
}
