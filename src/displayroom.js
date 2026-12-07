// displayroom.js — display rooms at the player's homes: shelves where the things you have bought stand on show.
//
// At a home with a display room there is a small stand (the "unpack" stand). Press E there and everything you have
// bought comes out of your backpack, one after another, and flies onto the shelves, each as its own model (the same
// model you hold in your hand and look at with X), packed side by side at its real size like a collector's shelf. Walk along the shelves and look at them; stand in front of one and
// X picks it up to look at it close, E puts it back in your backpack. What stands on the shelves is remembered between
// visits (localStorage 'tcnm_display', one list per room).
//
// How a home gets a display room (the home's own file builds the shelves into its own merged mesh):
//   const slots = shelfUnit(parts, glow, { x, z, y, yaw, width, rows, depth, height, colors })   // a wall unit
//   addDisplayRoom({ id, name, slots, kiosk: { x, z, y }, center: { x, z }, radius })
// "slots" are shelf runs: one per bay (between two uprights) and row. They are filled in the order given, each thing
// taking its own width, so put the runs you want filled first at the front of the list.
// Posters and paintings hang on the walls instead (Dec 2026): give the room wall runs, made with wallRun(), as
//   addDisplayRoom({ ..., walls: [wallRun({ x, z, y (bottom of the band), yaw (the way the wall faces), len, h })] })
// and anything the game says hangs (api.hangs(id): a poster, a painting, or a model with userData.poster / userData.hang)
// goes up there side by side, centred in the band, at its real size. When the walls are full, the rest go on a shelf.
// shelfUnit's front faces local +z turned by yaw (three.js rotation.y). An island is two units back to back
// (islandUnit). addDisplayRoom may be called before or after main.js makes the manager (createDisplayRooms).
//
// Speed: the items of a room are built only when you come within its radius + 40 m, and all the plain
// (vertex-coloured) item models of a room are merged into ONE mesh, so a full room of 300 things is one draw call
// plus the few textured ones (shirt prints, posters, small trains made from the real train builders).
import * as THREE from 'three';
import { PART_MAT } from './util.js';

const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const KEY = 'tcnm_display';
const PENDING = [];
let manager = null, unitCount = 0;

// ---------------------------------------------------------------- the shelves (geometry parts for the home's mesh)
// o: { x, z, y (floor), yaw, width, depth = 0.42, rows = [0.32, 0.82, 1.32, 1.82] (shelf tops above the floor),
//      height (top of the unit), colors: { frame, shelf, back, glow } }
// Returns the runs, bottom row first, left to right: { x, y, z (the run's middle, on the board, its front half),
// yaw, len (along the shelf), h (clear height), d (depth), ax, az (unit vector along it) }.
export function shelfUnit(parts, glow, o) {
  const yaw = o.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
  const W = o.width, D = o.depth || 0.42, rows = o.rows || [0.32, 0.82, 1.32, 1.82];
  const H = o.height || rows[rows.length - 1] + 0.55;
  const col = Object.assign({ frame: 0xd3101c, shelf: 0xf6f6f2, back: 0xe9e6df, glow: 0xdff4ff }, o.colors || {});
  const at = (lx, lz) => [o.x + c * lx + s * lz, o.z - s * lx + c * lz];
  const box = (lx, y, lz, w, h, d, color, list = parts) => { const [x, z] = at(lx, lz); list.push({ geo: BX(w, h, d), color, x, y, z, ry: yaw }); };
  box(0, o.y + H / 2, 0.025, W, H, 0.05, col.back);                                   // the back board
  box(0, o.y + 0.06, D / 2, W, 0.12, D - 0.02, col.frame);                            // the plinth
  box(0, o.y + H - 0.04, D / 2 + 0.01, W, 0.08, D, col.frame);                 // the top
  const groups = Math.max(1, Math.round(W / 2.6));
  for (let k = 0; k <= groups; k++) box(-W / 2 + (W * k) / groups, o.y + H / 2, D / 2, 0.05, H, D, col.frame);   // uprights
  const slots = [], unit = ++unitCount;
  rows.forEach((ry, r) => {
    box(0, o.y + ry - 0.015, D / 2, W, 0.03, D - 0.02, col.shelf);                    // the shelf board
    box(0, o.y + ry - 0.04, D - 0.03, W - 0.1, 0.015, 0.02, col.glow, glow);         // a light strip under its front edge
    const room = (r + 1 < rows.length ? rows[r + 1] - 0.03 : H - 0.08) - ry, bw = W / groups;
    for (let k = 0; k < groups; k++) {
      const lx = -W / 2 + (k + 0.5) * bw, [x, z] = at(lx, D / 2 + 0.02);
      slots.push({ x, y: o.y + ry, z, yaw, len: bw - 0.09, h: room - 0.06, d: D - 0.1, ax: c, az: -s, unit, row: r, bay: k });
    }
  });
  return slots;
}
// a band of wall where posters and paintings hang: { x, y (the band's bottom), z (on the wall's face), yaw (the way it
// faces, as shelfUnit), len (along the wall), h (the band's height) }. Several bands one above the other make rows.
export function wallRun(o) {
  const yaw = o.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: o.x, y: o.y, z: o.z, yaw, len: o.len, h: o.h || 0.9, ax: c, az: -s, nx: s, nz: c, wall: true };
}
// fill order: one unit face at a time (in the order of faceOrder, unit numbers), and in each face the rows in
// rowOrder (row indexes, eye height first by default), left to right
export function fillOrder(runs, faceOrder = null, rowOrder = [1, 2, 0, 3, 4, 5]) {
  const faces = faceOrder || [...new Set(runs.map((r) => r.unit))];
  const key = (r) => faces.indexOf(r.unit) * 1e4 + rowOrder.indexOf(r.row) * 100 + r.bay;
  return [...runs].sort((a, b) => key(a) - key(b));
}
// two units back to back: a free-standing island, both faces lined with slots
export function islandUnit(parts, glow, o) {
  const yaw = o.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw), off = 0.03;
  const a = shelfUnit(parts, glow, { ...o, x: o.x + s * off, z: o.z + c * off });
  const b = shelfUnit(parts, glow, { ...o, x: o.x - s * off, z: o.z - c * off, yaw: yaw + Math.PI });
  return [...a, ...b];
}
// the unpack stand: a waist-high post with a sloped top (and a light), in the home's colours
export function kioskParts(parts, glow, k, colors = {}) {
  const col = Object.assign({ body: 0xf6f6f2, top: 0xd3101c, glow: 0x7fd0f5 }, colors);
  const yaw = k.yaw || 0;
  parts.push({ geo: BX(0.7, 1.0, 0.5), color: col.body, x: k.x, y: k.y + 0.5, z: k.z, ry: yaw });
  parts.push({ geo: BX(0.76, 0.06, 0.56), color: col.top, x: k.x, y: k.y + 1.03, z: k.z, ry: yaw });
  glow.push({ geo: BX(0.5, 0.02, 0.3), color: col.glow, x: k.x, y: k.y + 1.07, z: k.z, ry: yaw });
  glow.push({ geo: BX(0.72, 0.05, 0.52), color: col.glow, x: k.x, y: k.y + 0.1, z: k.z, ry: yaw });
}

export function addDisplayRoom(def) { if (manager) manager.addRoom(def); else PENDING.push(def); }
// A sorting stand (Dec 2026, Jack's Collection Mansion): one stand for a house of several rooms. E there empties the
// backpack and sends each thing to the first room whose rule takes it, in the order of `rules`; when that room is full
// it tries the rooms in `fallback`, and what fits nowhere stays in the backpack. Rooms may then have no stand of their own
// (leave out `kiosk`). def: { id, name, kiosk: { x, y, z }, rules: [{ room, accept(id, hangs) }], fallback: [room ids] }
const PENDING_SORTERS = [];
export function addSorter(def) { if (manager) manager.addSorter(def); else PENDING_SORTERS.push(def); }

// ---------------------------------------------------------------- the manager (made once, in main.js)
// api: { scene, camera, make(id) -> Object3D at real size, name(id), toast(text, ms),
//        collect(max) -> ids taken out of the backpack (and hands) to put on show, putBack(id) -> true if it went in }
// What is on show is a list per room, in the order it was put there; taking one off closes the gap.
export function createDisplayRooms(api) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* this visit only */ } };
  const rooms = [], byId = {};
  const protos = new Map();                         // id -> { o: model at real size, box }, made once
  const GAP = 0.05, PAD = 0.04, WGAP = 0.22;                     // between two things on a shelf; at each end of a run
  const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _b = new THREE.Box3();

  function proto(id) {
    if (protos.has(id)) return protos.get(id);
    let o = null;
    try { o = api.make(id); } catch (e) { o = null; }
    let p = null;
    if (o) { o.updateMatrixWorld(true); _b.setFromObject(o); if (!_b.isEmpty()) p = { o, box: _b.clone(), size: _b.getSize(new THREE.Vector3()), mid: _b.getCenter(new THREE.Vector3()) }; }
    protos.set(id, p);
    return p;
  }
  // how a thing stands on a run: long things (trains, planes, cars) turn to show their side; too big shrinks to fit
  function footprint(p, run) {
    const turn = p.size.z > p.size.x * 1.3 && p.size.z > run.d;
    const sx = turn ? p.size.z : p.size.x, sz = turn ? p.size.x : p.size.z;
    const k = Math.min(1, (run.len - 2 * PAD) / Math.max(sx, 1e-3), run.h / Math.max(p.size.y, 1e-3), run.d / Math.max(sz, 1e-3));
    return { turn, k, w: Math.max(0.03, sx * k) };
  }
  // where everything stands: the list in order, packed along the runs. Things that do not fit get place null.
  // a poster or painting: on the next wall band with room, centred in it, standing just off the wall
  function hang(room, p) {
    const W = room.walls;
    while (W && room.wr < W.length) {
      const run = W[room.wr], k = Math.min(1, run.h / Math.max(p.size.y, 1e-3), (run.len - 2 * PAD) / Math.max(p.size.x, 1e-3)), w = p.size.x * k;
      if (room.wused + w + PAD <= run.len) {
        const off = -run.len / 2 + room.wused + w / 2, out = 0.012 + (p.size.z * k) / 2;
        room.wused += w + WGAP;
        return { x: run.x + run.ax * off + run.nx * out, y: run.y + (run.h - p.size.y * k) / 2, z: run.z + run.az * off + run.nz * out, yaw: run.yaw, k, top: run.y + (run.h + p.size.y * k) / 2, wall: true };
      }
      room.wr++; room.wused = PAD;
    }
    return null;
  }
  const hangs = (id, p) => (api.hangs ? api.hangs(id) : false) || !!(p.o.userData && (p.o.userData.poster || p.o.userData.hang));
  function layout(room) {
    room.place = []; room.wr = 0; room.wused = PAD;
    let r = 0, used = PAD;
    for (const id of room.list) {
      const p = proto(id);
      if (!p) { room.place.push(null); continue; }
      let pl = hangs(id, p) ? hang(room, p) : null;
      if (pl) { room.place.push(pl); continue; }
      while (r < room.slots.length) {
        const run = room.slots[r], fp = footprint(p, run);
        if (used + fp.w + PAD <= run.len || used === PAD) {
          if (used + fp.w + PAD > run.len) { r++; used = PAD; continue; }   // (bigger than an empty run even shrunk: should not happen)
          const off = -run.len / 2 + used + fp.w / 2;
          pl = { x: run.x + run.ax * off, y: run.y + 0.002, z: run.z + run.az * off, yaw: run.yaw + (fp.turn ? Math.PI / 2 : 0), k: fp.k, top: run.y + p.size.y * fp.k };
          used += fp.w + GAP;
          break;
        }
        r++; used = PAD;
      }
      room.place.push(pl);
    }
  }
  function fitted(id, pl) {
    const p = proto(id); if (!p || !pl) return null;
    const inner = p.o.clone(); inner.position.set(-p.mid.x, -p.box.min.y, -p.mid.z);
    const g = new THREE.Group(); g.add(inner);
    g.scale.setScalar(pl.k); g.rotation.y = pl.yaw; g.position.set(pl.x, pl.y, pl.z);
    return g;
  }
  // all the plain item models of a room in one mesh; the rest stay their own meshes (sharing geometry and materials)
  function rebuild(room) {
    if (room.merged) { room.group.remove(room.merged); room.merged.geometry.dispose(); room.merged = null; }
    for (const e of room.extras) room.group.remove(e);
    room.extras.length = 0;
    const plain = [];
    room.list.forEach((id, i) => {
      if (room.flying.has(i)) return;
      const g = fitted(id, room.place[i]); if (!g) return;
      g.updateMatrixWorld(true);
      g.traverse((m) => {
        if (!m.isMesh) return;
        if (m.material === PART_MAT && m.geometry.attributes.color && !m.isInstancedMesh) plain.push({ geo: m.geometry, mat: m.matrixWorld.clone() });
        else { const e = new THREE.Mesh(m.geometry, m.material); e.matrixAutoUpdate = false; e.matrix.copy(m.matrixWorld); e.castShadow = false; e.receiveShadow = true; room.group.add(e); room.extras.push(e); }
      });
    });
    if (plain.length) {
      let n = 0;
      for (const p of plain) n += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), nm = new THREE.Matrix3();
      let o = 0;
      for (const p of plain) {
        const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
        const pa = g.attributes.position, na = g.attributes.normal, ca = g.attributes.color;
        nm.getNormalMatrix(p.mat);
        for (let i = 0; i < pa.count; i++, o++) {
          _v.fromBufferAttribute(pa, i).applyMatrix4(p.mat); pos[o * 3] = _v.x; pos[o * 3 + 1] = _v.y; pos[o * 3 + 2] = _v.z;
          if (na) { _v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); nor[o * 3] = _v.x; nor[o * 3 + 1] = _v.y; nor[o * 3 + 2] = _v.z; }
          col[o * 3] = ca.getX(i); col[o * 3 + 1] = ca.getY(i); col[o * 3 + 2] = ca.getZ(i);
        }
        if (g !== p.geo) g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.computeBoundingSphere();
      room.merged = new THREE.Mesh(geo, PART_MAT); room.merged.receiveShadow = true; room.merged.matrixAutoUpdate = false;
      room.group.add(room.merged);
    }
    room.built = true;
  }

  // the kept Turbo Attacks cards in a frame on the wall (the card game's own texture, window.TCNM.turboCards), made the
  // first time you come near, only if the card game is in this build. def.cardWall: { x, y (bottom), z, yaw, h, cols, rows }
  function cardWall(room) {
    room.cardTried = true;
    const cw = room.cardWall, tc = typeof window !== 'undefined' && window.TCNM && window.TCNM.turboCards;
    if (!cw || !tc || !tc.wallTexture) return;
    let tex = null; try { tex = tc.wallTexture(cw.cols || 12, cw.rows || 2); } catch (e) { tex = null; }
    if (!tex || !tex.image) return;
    const h = cw.h || 1, w = Math.min(cw.maxW || 12, h * (tex.image.width / tex.image.height));
    const g = new THREE.Group(); g.position.set(cw.x, cw.y + h / 2, cw.z); g.rotation.y = cw.yaw || 0;
    const frame = new THREE.Mesh(BX(w + 0.16, h + 0.16, 0.05), new THREE.MeshLambertMaterial({ color: cw.frame || 0x1c1e22 })); frame.position.z = 0.025; g.add(frame);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); pic.position.z = 0.052; g.add(pic);
    room.group.add(g);
  }

  function addRoom(def) {
    if (byId[def.id]) return byId[def.id];
    const list = Array.isArray(saved[def.id]) ? saved[def.id].filter((id) => typeof id === 'string') : [];
    const group = new THREE.Group(); group.name = 'display-' + def.id; group.visible = false; api.scene.add(group);
    const room = { ...def, list, place: null, group, merged: null, extras: [], flying: new Map(), built: false,
      radius: def.radius || 40, center: def.center || def.kiosk, shelfLen: def.slots.reduce((n, r) => n + r.len, 0) };
    rooms.push(room); byId[def.id] = room;
    return room;
  }
  const keep = (room) => { saved[room.id] = room.list; save(); };
  const ready = (room) => { if (!room.place) layout(room); if (!room.built) rebuild(room); };

  // E at the stand: everything comes out and flies to its place on the shelves
  function unpack(room, from) {
    ready(room);
    const ids = api.collect(1000);
    if (!ids.length) { api.toast(`🎒 There is nothing in your backpack to put on show. Buy something in a shop, then come back! (${room.list.length} things on the shelves)`, 4500); return 0; }
    const start = room.list.length;
    room.list.push(...ids); layout(room);
    const back = [];
    for (let i = room.list.length - 1; i >= start; i--) if (!room.place[i]) { back.push(room.list[i]); room.list.splice(i, 1); }
    for (const id of back) api.putBack(id);                                 // the shelves are full: those go back in the backpack
    layout(room);
    const added = room.list.length - start;
    fly(room, start, from);
    keep(room);
    if (added) api.toast(`✨ ${added} thing${added > 1 ? 's' : ''} out of your backpack and onto the shelves! ${room.list.length} on show in ${room.name}.${back.length ? ` The shelves are full: ${back.length} stayed in your backpack.` : ''} Walk up to one: X to look at it, E to take it back.`, 6500);
    else api.toast(`🗄️ Every shelf in ${room.name} is full. Take something off first.`, 4000);
    return added;
  }
  // the things from `start` on fly from `from` to their places, one after another
  function fly(room, start, from) {
    const added = room.list.length - start, spread = Math.min(4, added * 0.08);
    for (let i = start, n = 0; i < room.list.length; i++, n++) {
      const pl = room.place[i], obj = fitted(room.list[i], pl);
      if (!obj) continue;
      const end = obj.position.clone();
      obj.position.copy(from); obj.scale.setScalar(pl.k * 0.4); obj.visible = false;
      room.group.add(obj);
      room.flying.set(i, { obj, from: from.clone(), end, endScale: pl.k, t: -(added > 1 ? (spread * n) / (added - 1) : 0), dur: 0.75, spin: pl.yaw });
    }
  }
  // E at a sorting stand: each thing goes to its own room (see addSorter). Things for a room you are standing in fly
  // there from the stand; things for the other rooms simply appear on their shelves.
  const sorters = [];
  function addSorter(def) { const s = { ...def, fallback: def.fallback || [] }; sorters.push(s); return s; }
  function unpackSorted(sorter, from) {
    const roomsOf = [...new Set([...sorter.rules.map((r) => r.room), ...sorter.fallback])].map((id) => byId[id]).filter(Boolean);
    const total = () => roomsOf.reduce((n, r) => n + r.list.length, 0);
    const ids = api.collect(1000);
    if (!ids.length) { api.toast(`🎒 There is nothing in your backpack to put away. Buy something in a shop, then come back! (${total()} things on show in ${sorter.name})`, 4500); return 0; }
    for (const r of roomsOf) ready(r);
    let pending = ids.map((id) => {
      const p = proto(id), h = !!p && hangs(id, p);
      const prefs = [...new Set([...sorter.rules.filter((r) => { try { return r.accept(id, h); } catch (e) { return false; } }).map((r) => r.room), ...sorter.fallback])].filter((r) => byId[r]);
      return { id, prefs, k: 0 };
    });
    const start = new Map(), back = [];
    while (pending.length) {
      const next = [], by = new Map();
      for (const e of pending) { const r = e.prefs[e.k]; if (!r) { back.push(e.id); continue; } if (!by.has(r)) by.set(r, []); by.get(r).push(e); }
      for (const [rid, list] of by) {
        const room = byId[rid], s0 = room.list.length;
        if (!start.has(rid)) start.set(rid, s0);
        room.list.push(...list.map((e) => e.id)); layout(room);
        for (let i = room.list.length - 1; i >= s0; i--) if (!room.place[i]) { room.list.splice(i, 1); const e = list[i - s0]; e.k++; next.push(e); }
        layout(room);
      }
      pending = next;
    }
    for (const id of back) api.putBack(id);
    const parts = [];
    for (const [rid, s0] of start) {
      const room = byId[rid], n = room.list.length - s0;
      if (!n) continue;
      parts.push(`${n} to the ${room.name}`);
      const dx = from.x - room.center.x, dz = from.z - room.center.z;
      if (dx * dx + dz * dz < room.radius * room.radius) fly(room, s0, from); else rebuild(room);
      keep(room);
    }
    const added = ids.length - back.length;
    if (added) api.toast(`✨ ${added} thing${added > 1 ? 's' : ''} put away: ${parts.join(', ')}.${back.length ? ` Every room is full: ${back.length} stayed in your backpack.` : ''} ${total()} on show in ${sorter.name}.`, 7000);
    else api.toast(`🗄️ Every room in ${sorter.name} is full. Take something off a shelf first.`, 4000);
    return added;
  }
  function takeBack(room, i) {
    const id = room.list[i]; if (!id || room.flying.size) return false;
    if (!api.putBack(id)) return false;
    room.list.splice(i, 1); keep(room); layout(room); rebuild(room);
    api.toast(`🎒 ${api.name(id)} is back in your backpack.`, 2600);
    return true;
  }

  // the thing you are looking at: within reach and nearest the middle of the view
  function lookAt(room, px, py, pz) {
    api.camera.getWorldDirection(_f);
    const cp = api.camera.position;
    let best = -1, bestS = 0.3;
    for (let i = 0; i < room.list.length; i++) {
      const s = room.place[i];
      if (!s || room.flying.has(i)) continue;
      const dx = s.x - px, dz = s.z - pz;
      if (dx * dx + dz * dz > 2.4 * 2.4 || s.y < py - 0.6 || s.y > py + (s.wall ? 3.8 : 2.6)) continue;   // (posters can hang high)
      _v.set(s.x - cp.x, (s.y + s.top) / 2 - cp.y, s.z - cp.z);
      const d = _v.length(); if (d < 1e-3) continue;
      const ang = Math.acos(Math.max(-1, Math.min(1, _v.dot(_f) / d)));
      if (ang < bestS) { bestS = ang; best = i; }
    }
    return best;
  }
  let looking = null;           // { room, i } this frame

  function update(dt, px, py, pz) {
    looking = null;
    for (const room of rooms) {
      const dx = px - room.center.x, dz = pz - room.center.z, d2 = dx * dx + dz * dz, R = room.radius + 40;
      const near = d2 < R * R;
      if (near) ready(room);
      if (near && !room.cardTried) cardWall(room);
      if (room.group.visible !== near) room.group.visible = near;
      if (!near) continue;
      if (room.flying.size) {
        let flying = 0;
        for (const f of room.flying.values()) {
          if (f.done) continue;
          f.t += dt;
          const u = Math.max(0, Math.min(1, f.t / f.dur));
          if (f.t <= 0) { flying++; continue; }
          f.obj.visible = true;
          const e = u * u * (3 - 2 * u);
          f.obj.position.lerpVectors(f.from, f.end, e); f.obj.position.y += Math.sin(Math.PI * u) * 1.1;
          f.obj.scale.setScalar(f.endScale * (0.4 + 0.6 * e)); f.obj.rotation.y = f.spin + (1 - e) * Math.PI * 2;
          if (u >= 1) f.done = true; else flying++;
        }
        if (!flying) { for (const f of room.flying.values()) room.group.remove(f.obj); room.flying.clear(); rebuild(room); }   // all landed: one merge
      }
      if (d2 < (room.radius + 5) * (room.radius + 5)) { const i = lookAt(room, px, py, pz); if (i >= 0) looking = { room, i }; }
    }
  }
  // what E would do here (for main.js's nearest-action list): { d, label, go } or null
  function action(px, py, pz) {
    let best = null;
    for (const so of sorters) {
      const k = so.kiosk, dk = Math.hypot(k.x - px, k.z - pz);
      if (dk < 2.6 && Math.abs((k.y || 0) - py) < 2.5 && (!best || dk < best.d)) {
        best = { d: dk, label: `🗂️ Press E — unpack your backpack: everything goes to its own room in ${so.name}`, go: () => { api.camera.getWorldDirection(_f); unpackSorted(so, new THREE.Vector3(px + _f.x * 0.4, py + 1.2, pz + _f.z * 0.4)); } };
      }
    }
    for (const room of rooms) {
      if (!room.group.visible || !room.kiosk) continue;
      const k = room.kiosk, dk = Math.hypot(k.x - px, k.z - pz);
      if (dk < 2.6 && Math.abs((k.y || 0) - py) < 2.5 && (!best || dk < best.d)) {
        best = { d: dk, label: `🗄️ Press E — unpack your backpack onto the shelves in ${room.name} (${room.list.length} things on show)`, go: () => { api.camera.getWorldDirection(_f); unpack(room, new THREE.Vector3(px + _f.x * 0.4, py + 1.2, pz + _f.z * 0.4)); } };
      }
    }
    if (!best && looking) {
      const { room, i } = looking, id = room.list[i];
      best = { d: 1.2, label: `🔍 ${api.name(id)} · X to look at it · E to take it back`, go: () => takeBack(room, i) };
    }
    return best;
  }

  manager = {
    rooms, byId, addRoom, update, action, unpack, takeBack, sorters, addSorter, unpackSorted,
    looking: () => (looking ? looking.room.list[looking.i] : null),
    stats: () => rooms.map((r) => ({ id: r.id, shelfMetres: +r.shelfLen.toFixed(1), wallMetres: +(r.walls || []).reduce((n, w) => n + w.len, 0).toFixed(1), hung: r.place ? r.place.filter((p) => p && p.wall).length : null, shown: r.list.length, placed: r.place ? r.place.filter(Boolean).length : null, built: r.built, flying: r.flying.size, extras: r.extras.length, tris: r.merged ? r.merged.geometry.attributes.position.count / 3 : 0 })),
  };
  for (const d of PENDING.splice(0)) addRoom(d);
  for (const d of PENDING_SORTERS.splice(0)) addSorter(d);
  return manager;
}
