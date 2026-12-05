// displayroom.js — display rooms at the player's homes: shelves where the things you have bought stand on show.
//
// At a home with a display room there is a small stand (the "unpack" stand). Press E there and everything you have
// bought comes out of your backpack, one after another, and flies onto the shelves, each as its own model (the same
// model you hold in your hand and look at with X). Walk along the shelves and look at them; stand in front of one and
// X picks it up to look at it close, E puts it back in your backpack. What stands on the shelves is remembered between
// visits (localStorage 'tcnm_display', one list per room).
//
// How a home gets a display room (the home's own file builds the shelves into its own merged mesh):
//   const slots = shelfUnit(parts, glow, { x, z, y, yaw, width, rows, depth, height, colors })   // a wall unit
//   addDisplayRoom({ id, name, slots, kiosk: { x, z, y }, center: { x, z }, radius })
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
let manager = null;

// ---------------------------------------------------------------- the shelves (geometry parts for the home's mesh)
// o: { x, z, y (floor), yaw, width, depth = 0.42, rows = [0.32, 0.82, 1.32, 1.82] (shelf tops above the floor),
//      cell = 0.5 (slot width), height (top of the unit) , colors: { frame, shelf, back, glow } }
// Returns the slots, left to right, bottom row first: { x, y, z, yaw, w, h, d }.
export function shelfUnit(parts, glow, o) {
  const yaw = o.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
  const W = o.width, D = o.depth || 0.42, rows = o.rows || [0.32, 0.82, 1.32, 1.82], cellW = o.cell || 0.5;
  const H = o.height || rows[rows.length - 1] + 0.55;
  const col = Object.assign({ frame: 0xd3101c, shelf: 0xf6f6f2, back: 0xe9e6df, glow: 0xdff4ff }, o.colors || {});
  const at = (lx, lz) => [o.x + c * lx + s * lz, o.z - s * lx + c * lz];
  const box = (lx, y, lz, w, h, d, color, list = parts) => { const [x, z] = at(lx, lz); list.push({ geo: BX(w, h, d), color, x, y, z, ry: yaw }); };
  const n = Math.max(1, Math.floor((W - 0.1) / cellW)), cw = (W - 0.1) / n;
  box(0, o.y + H / 2, 0.025, W, H, 0.05, col.back);                                   // the back board
  box(0, o.y + 0.06, D / 2, W, 0.12, D - 0.02, col.frame);                            // the plinth
  box(0, o.y + H - 0.04, D / 2, W + 0.04, 0.08, D + 0.02, col.frame);                 // the top
  const groups = Math.max(1, Math.round(W / 2.6));
  for (let k = 0; k <= groups; k++) box(-W / 2 + (W * k) / groups, o.y + H / 2, D / 2, 0.05, H, D, col.frame);   // uprights
  const slots = [];
  rows.forEach((ry, r) => {
    box(0, o.y + ry - 0.015, D / 2, W, 0.03, D - 0.02, col.shelf);                    // the shelf board
    box(0, o.y + ry - 0.04, D - 0.03, W - 0.1, 0.015, 0.02, col.glow, glow);         // a light strip under its front edge
    const room = (r + 1 < rows.length ? rows[r + 1] - 0.03 : H - 0.08) - ry;
    for (let i = 0; i < n; i++) {
      const lx = -W / 2 + 0.05 + (i + 0.5) * cw, [x, z] = at(lx, D / 2 + 0.02);
      slots.push({ x, y: o.y + ry, z, yaw, w: cw - 0.08, h: room - 0.06, d: D - 0.1 });
    }
  });
  return slots;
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

// ---------------------------------------------------------------- the manager (made once, in main.js)
// api: { scene, camera, make(id) -> Object3D at real size, name(id), toast(text, ms),
//        collect(max) -> ids taken out of the backpack (and hands) to put on show, putBack(id) -> true if it went in }
export function createDisplayRooms(api) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* this visit only */ } };
  const rooms = [], byId = {};
  const protos = new Map();                         // id -> a model at real size, made once
  const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _f = new THREE.Vector3(), _b = new THREE.Box3();

  function proto(id) {
    if (protos.has(id)) return protos.get(id);
    let o = null;
    try { o = api.make(id); } catch (e) { o = null; }
    if (o) { o.updateMatrixWorld(true); _b.setFromObject(o); }
    const p = o ? { o, box: _b.clone() } : null;
    protos.set(id, p);
    return p;
  }
  // a model fitted to a slot: standing on the shelf, in the middle, turned to show its side if it is long
  function fitted(id, slot) {
    const p = proto(id); if (!p) return null;
    const size = p.box.getSize(new THREE.Vector3()), mid = p.box.getCenter(new THREE.Vector3());
    const turn = size.z > size.x * 1.3 && size.z > slot.d;          // long things (trains, planes, cars) stand sideways
    const sx = turn ? size.z : size.x, sz = turn ? size.x : size.z;
    const k = Math.min(1, slot.w / Math.max(sx, 1e-3), slot.h / Math.max(size.y, 1e-3), slot.d / Math.max(sz, 1e-3));
    const inner = p.o.clone(); inner.position.set(-mid.x, -p.box.min.y, -mid.z);
    const g = new THREE.Group(); g.add(inner);
    g.scale.setScalar(k); g.rotation.y = slot.yaw + (turn ? Math.PI / 2 : 0);
    g.position.set(slot.x, slot.y + 0.002, slot.z);
    return g;
  }
  // all the plain item models of a room in one mesh; the rest stay their own meshes (sharing geometry and materials)
  function rebuild(room) {
    if (room.merged) { room.group.remove(room.merged); room.merged.geometry.dispose(); room.merged = null; }
    for (const e of room.extras) room.group.remove(e);
    room.extras.length = 0;
    const plain = [];
    room.list.forEach((id, i) => {
      if (!id || room.flying.has(i)) return;
      const g = fitted(id, room.slots[i]); if (!g) return;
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
    const list = Array.isArray(saved[def.id]) ? saved[def.id].slice(0, def.slots.length) : [];
    while (list.length < def.slots.length) list.push(null);
    const group = new THREE.Group(); group.name = 'display-' + def.id; group.visible = false; api.scene.add(group);
    const room = { ...def, list, group, merged: null, extras: [], flying: new Map(), built: false, dirty: true,
      radius: def.radius || 40, center: def.center || def.kiosk };
    rooms.push(room); byId[def.id] = room;
    return room;
  }
  const keep = (room) => { saved[room.id] = room.list; save(); };
  const count = (room) => room.list.filter(Boolean).length;

  // E at the stand: everything comes out and flies to the next free slots
  function unpack(room, from) {
    const free = []; room.list.forEach((id, i) => { if (!id) free.push(i); });
    if (!free.length) { api.toast(`🗄️ Every shelf in ${room.name} is full (${room.slots.length} things). Take something off first.`, 4000); return 0; }
    const ids = api.collect(free.length);
    if (!ids.length) { api.toast(`🎒 There is nothing in your backpack to put on show. Buy something in a shop, then come back! (${count(room)} things on the shelves)`, 4500); return 0; }
    if (!room.built) rebuild(room);
    const n = ids.length, spread = Math.min(4, n * 0.09);
    ids.forEach((id, k) => {
      const i = free[k]; room.list[i] = id;
      const obj = fitted(id, room.slots[i]);
      if (!obj) return;
      const end = obj.position.clone(), endScale = obj.scale.x;
      obj.position.copy(from); obj.scale.setScalar(endScale * 0.4);
      room.group.add(obj);
      room.flying.set(i, { obj, from: from.clone(), end, endScale, t: -(n > 1 ? (spread * k) / (n - 1) : 0), dur: 0.75, spin: obj.rotation.y });
    });
    keep(room);
    api.toast(`✨ ${n} thing${n > 1 ? 's' : ''} out of your backpack and onto the shelves! ${count(room)} on show in ${room.name}. Walk up to one: X to look at it, E to take it back.`, 6000);
    return n;
  }
  function takeBack(room, i) {
    const id = room.list[i]; if (!id) return false;
    if (!api.putBack(id)) return false;
    room.list[i] = null; keep(room); rebuild(room);
    api.toast(`🎒 ${api.name(id)} is back in your backpack.`, 2600);
    return true;
  }

  // the slot you are looking at: within reach and nearest the middle of the view
  function lookAt(room, px, py, pz) {
    api.camera.getWorldDirection(_f);
    const cp = api.camera.position;
    let best = -1, bestS = 0.42;
    for (let i = 0; i < room.slots.length; i++) {
      if (!room.list[i] || room.flying.has(i)) continue;
      const s = room.slots[i], dx = s.x - px, dz = s.z - pz;
      if (dx * dx + dz * dz > 2.4 * 2.4 || s.y < py - 0.6 || s.y > py + 2.6) continue;
      _v.set(s.x - cp.x, s.y + Math.min(0.15, s.h / 2) - cp.y, s.z - cp.z);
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
      if (near && !room.built) rebuild(room);
      if (near && !room.cardTried) cardWall(room);
      if (room.group.visible !== near) room.group.visible = near;
      if (!near) continue;
      if (room.flying.size) {
        let flying = 0;
        for (const f of room.flying.values()) {
          if (f.done) continue;
          f.t += dt;
          const u = Math.max(0, Math.min(1, f.t / f.dur));
          if (f.t <= 0) { f.obj.visible = false; flying++; continue; }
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
    for (const room of rooms) {
      if (!room.group.visible) continue;
      const k = room.kiosk, dk = Math.hypot(k.x - px, k.z - pz);
      if (dk < 2.6 && Math.abs((k.y || 0) - py) < 2.5 && (!best || dk < best.d)) {
        best = { d: dk, label: `🗄️ Press E — unpack your backpack onto the shelves in ${room.name} (${count(room)} of ${room.slots.length} on show)`, go: () => { api.camera.getWorldDirection(_f); unpack(room, new THREE.Vector3(px + _f.x * 0.4, py + 1.2, pz + _f.z * 0.4)); } };
      }
    }
    if (!best && looking) {
      const { room, i } = looking, id = room.list[i];
      best = { d: 1.2, label: `🔍 ${api.name(id)} · X to look at it · E to take it back`, go: () => takeBack(room, i) };
    }
    return best;
  }

  manager = {
    rooms, byId, addRoom, update, action, unpack, takeBack,
    looking: () => (looking ? looking.room.list[looking.i] : null),
    stats: () => rooms.map((r) => ({ id: r.id, slots: r.slots.length, shown: count(r), built: r.built, flying: r.flying.size, extras: r.extras.length, tris: r.merged ? r.merged.geometry.attributes.position.count / 3 : 0 })),
  };
  for (const d of PENDING.splice(0)) addRoom(d);
  return manager;
}
