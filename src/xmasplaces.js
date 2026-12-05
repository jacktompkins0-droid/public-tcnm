// xmasplaces.js — the two Christmas places: Santa's Workshop on the lakeside lawn by Austin's station, and the
// Gingerbread House on the green north of downtown Houston. (The year-round event fairgrounds stay at Bandera.)
//
// Asked for on 1 Dec 2026: an event area in Austin and one in Houston; a Santa's workshop you can go into with toys
// (toy trains like the airport shops') being made, and a gingerbread house; happy and festive; inside each you
// collect a special train. They stand from 1 December to 6 January (or any time with ?xmas in the address).
//
// Both are one big room at ground level with a wide open doorway facing south: walls are blockers, and nothing in
// them is a floor, so there is nothing to fall through. buildXmasPlaces(scene) returns { amenities, update(dt, t) }.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, heightAt, meshHeightAt, railsNear, BLOCKERS } from './world.js';
import { STATIONS } from './route.js';
import { sign } from './terminal.js';
import { SHOP_ITEMS, makeOf, productBaker } from './shop.js';
import { makeRig, dressRig } from './gfx/human.js';

export const XMAS_PLACES = {
  workshop: { x: 1720, z: 858, name: "SANTA'S WORKSHOP", city: 'Austin', trainId: 'northpole', trainName: 'North Pole Freight' },
  gingerbread: { x: 2712, z: 1311, name: 'GINGERBREAD HOUSE', city: 'Houston', trainId: 'gingerbread', trainName: 'Gingerbread Limited' },
};
export function isXmasSeason(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  return m === 12 || (m === 1 && day <= 6) || (typeof location !== 'undefined' && /[?&]xmas\b/.test(location.search));
}
const RED = 0xc8102e, GREEN = 0x1f6b3a, DKGREEN = 0x14532d, WHITE = 0xfbfdff, GOLD = 0xe2b33c, WOOD = 0x8a5a32, DKWOOD = 0x5e3d22, GINGER = 0xb5743c, ICING = 0xfff6ea;
const BULBS = [0xff3b30, 0x34c759, 0xffcc00, 0x3a8dff, 0xff7eb6];
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n);
const S = (r, n = 10) => new THREE.SphereGeometry(r, n, 8);
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
const ROOM = new THREE.MeshBasicMaterial({ vertexColors: true });          // inside walls and floor: evenly lit, so the room is never gloomy

export function buildXmasPlaces(scene) {
  const out = { amenities: [], update() {}, stationsDressed: 0 };
  if (!isXmasSeason()) return out;
  const group = new THREE.Group(); group.name = 'xmasplaces'; scene.add(group);
  const moving = [];

  function house(P, o) {
    const W = 20, D = 15, H = 4.6, DOOR = 5, gy = Math.max(heightAt(P.x, P.z), meshHeightAt(P.x, P.z)) + 0.1;
    const parts = [], glow = [], room = [];
    const A = (list, geo, color, x, y, z, extra) => list.push({ geo, color, x: P.x + x, y: gy + y, z: P.z + z, ...(extra || {}) });
    // a paved apron in front and the floor
    A(parts, B(W + 10, 0.1, D + 16), o.apron, 0, -0.03, 4);
    A(room, B(W - 0.4, 0.06, D - 0.4), o.floor, 0, 0.06, 0);
    // walls (outside skin, inside skin), with the doorway in the south wall
    const wall = (x, z, w, d) => { A(parts, B(w, H, d), o.wall, x, H / 2, z); addBlocker(P.x + x, P.z + z, 0, w / 2, d / 2, gy + H); };
    wall(0, -D / 2, W, 0.4); wall(-W / 2, 0, 0.4, D); wall(W / 2, 0, 0.4, D);
    for (const s of [-1, 1]) wall(s * (W / 4 + DOOR / 4), D / 2, W / 2 - DOOR / 2, 0.4);
    A(parts, B(DOOR, H - 3.1, 0.4), o.wall, 0, 3.1 + (H - 3.1) / 2, D / 2);
    A(room, B(W - 0.5, H, 0.05), o.inside, 0, H / 2, -D / 2 + 0.24); for (const s of [-1, 1]) { A(room, B(0.05, H, D - 0.5), o.inside, s * (W / 2 - 0.24), H / 2, 0); A(room, B(W / 2 - DOOR / 2 - 0.3, H, 0.05), o.inside, s * (W / 4 + DOOR / 4), H / 2, D / 2 - 0.24); }
    A(room, B(W - 0.5, 0.05, D - 0.5), o.ceiling, 0, H - 0.02, 0);
    // a steep snowy roof with wide eaves, and a chimney
    const RH = 4.2, half = W / 2 + 0.9, slope = Math.hypot(half, RH), ang = Math.atan2(RH, half);
    for (const s of [-1, 1]) { A(parts, B(slope, 0.3, D + 1.8), o.roof, s * half / 2, H + RH / 2, 0, { rz: -s * ang }); A(parts, B(slope * 0.72, 0.16, D + 1.9), WHITE, s * half * 0.36, H + RH * 0.64 + 0.2, 0, { rz: -s * ang }); }
    for (const z of [-D / 2 - 0.1, D / 2 + 0.1]) for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9, w = (W + 1.4) * (1 - t); A(parts, B(w, RH / 9 + 0.02, 0.36), o.gable, 0, H + (k + 0.5) * RH / 9, z); }
    A(parts, B(1.3, 3.2, 1.3), o.chimney, 5, H + 2.6, -2); A(parts, B(1.6, 0.3, 1.6), WHITE, 5, H + 4.3, -2);
    // lights along the eaves and round the door; the name over the door
    for (let x = -W / 2 - 0.6, k = 0; x <= W / 2 + 0.6; x += 0.6, k++) A(glow, S(0.11, 8), BULBS[k % 5], x, H - 0.05 - Math.abs(Math.sin(k * 0.9)) * 0.12, D / 2 + 0.75);
    for (let y = 0.3, k = 0; y < 3.2; y += 0.42, k++) for (const s of [-1, 1]) A(glow, S(0.09, 8), BULBS[(k + (s > 0 ? 2 : 0)) % 5], s * (DOOR / 2 + 0.12), y, D / 2 + 0.26);
    sign(group, P.name, o.signBg, o.signFg, 8.4, 1.1, P.x, gy + 3.85, P.z + D / 2 + 0.3, 0, { lit: true, px: 1024 });
    return { parts, glow, room, A, gy, W, D, H, DOOR };
  }
  const finish = (h) => {
    const m = new THREE.Mesh(mergeParts(h.parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
    group.add(new THREE.Mesh(mergeParts(h.room), ROOM)); if (h.glow.length) group.add(new THREE.Mesh(mergeParts(h.glow), GLOW));
  };
  const xtree = (h, x, z, ht) => { const r = ht * 0.3; h.A(h.parts, C(0.1, 0.13, ht * 0.18, 8), DKWOOD, x, ht * 0.09, z); for (let k = 0; k < 3; k++) h.A(h.parts, C(0.02, r * (1 - k * 0.24), ht * 0.36, 12), k % 2 ? 0x237a44 : GREEN, x, ht * (0.32 + k * 0.24), z);
    h.A(h.glow, new THREE.OctahedronGeometry(0.16), 0xffe066, x, ht * 1.02, z); for (let k = 0; k < 12; k++) { const a = k * 2.4, t = 0.2 + (k % 3) * 0.24, rr = r * (1 - (t - 0.14) * 1.02) * 0.92; h.A(h.glow, S(0.07, 8), BULBS[k % 5], x + Math.cos(a) * rr, ht * (t + 0.1), z + Math.sin(a) * rr); } };
  const gift = (h, x, y, z, w, ht, col, rib = GOLD) => { h.A(h.parts, B(w, ht, w), col, x, y + ht / 2, z); h.A(h.parts, B(w + 0.02, ht + 0.02, w * 0.16), rib, x, y + ht / 2, z); h.A(h.parts, B(w * 0.16, ht + 0.02, w + 0.02), rib, x, y + ht / 2, z); };
  const cane = (h, x, z, ht = 2.2) => { const n = 10; for (let k = 0; k < n; k++) h.A(h.parts, C(0.1, 0.1, ht / n + 0.004, 10), k % 2 ? RED : WHITE, x, (k + 0.5) * ht / n, z); for (let k = 0; k < 6; k++) { const a = Math.PI - k / 5 * Math.PI; h.A(h.parts, S(0.11, 8), k % 2 ? WHITE : RED, x + 0.28 + Math.cos(a) * 0.28, ht + Math.sin(a) * 0.28, z); } };
  const collect = (P, h, x, z, emoji) => out.amenities.push({ x: P.x + x, z: P.z + z, r: 2.4, kind: 'xmas', get label() { return `${emoji} Press E — collect the ${P.trainName}`; }, use: (ctx) => ctx.unlockTrain(P.trainId, P.trainName) });
  const elf = (h, P, x, z, yaw, k) => { const rig = makeRig(); dressRig(rig, { shirt: k % 2 ? RED : GREEN, pants: k % 2 ? GREEN : RED, skin: [0xf2c9a8, 0xc98f6b, 0x8d5a3b][k % 3], hair: 0x3a2a1c, shoes: 0x1f3d2e, hatStyle: 'cap', hatColor: k % 2 ? GREEN : RED, shortSleeve: false }); rig.root.scale.setScalar(0.72); rig.root.position.set(P.x + x, h.gy + 0.09, P.z + z); rig.root.rotation.y = yaw; group.add(rig.root); };

  // ---------------------------------------------------------------- Santa's Workshop (Austin)
  {
    const P = XMAS_PLACES.workshop;
    const h = house(P, { wall: RED, inside: 0xf3e2c4, floor: 0xc49a6c, ceiling: 0xe9d9b8, roof: DKGREEN, gable: 0x9b0d22, chimney: 0x8f4a36, apron: 0xe9eef2, signBg: '#14532d', signFg: '#ffe9a8' });
    const detail = new THREE.Group(); group.add(detail); const baker = productBaker(detail);
    const trains = Object.values(SHOP_ITEMS).filter((x) => x.train).slice(0, 18);
    // two long workbenches with toy trains on them at every stage, and tools
    for (const s of [-1, 1]) {
      h.A(h.parts, B(1.1, 0.1, 10), WOOD, s * 8.4, 0.95, -0.6); for (const z of [-5, -0.6, 3.8]) h.A(h.parts, B(1.0, 0.9, 0.14), DKWOOD, s * 8.4, 0.5, z);
      addBlocker(P.x + s * 8.4, P.z - 0.6, 0, 0.6, 5.1, h.gy + 1.2);
      for (let k = 0; k < 8; k++) { const it = trains[(k * 2 + (s > 0 ? 1 : 0)) % trains.length]; if (it) baker.show(makeOf(it)(), P.x + s * 8.4, h.gy + 1.0, P.z - 5 + k * 1.25, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1.5); }
      for (let k = 0; k < 4; k++) { h.A(h.parts, B(0.08, 0.3, 0.08), DKWOOD, s * 8.75, 1.15, -4.4 + k * 2.5); h.A(h.parts, B(0.2, 0.12, 0.3), 0x8a8f96, s * 8.75, 1.34, -4.4 + k * 2.5); }   // mallets
      for (let k = 0; k < 3; k++) elf(h, P, s * 7.3, -3.6 + k * 3, s > 0 ? Math.PI / 2 : -Math.PI / 2, k + (s > 0 ? 1 : 0));
    }
    // the belt down the middle: toy engines ride it from the back wall to the wrapping table
    h.A(h.parts, B(1.3, 0.75, 9), 0x3a3f46, 0, 0.42, -2.2); h.A(h.parts, B(1.1, 0.06, 9), 0x17181b, 0, 0.82, -2.2); for (const s of [-1, 1]) h.A(h.parts, B(0.08, 0.12, 9), RED, s * 0.62, 0.84, -2.2);
    addBlocker(P.x, P.z - 2.2, 0, 0.7, 4.6, h.gy + 1.1);
    for (let k = 0; k < 7; k++) { const it = trains[(k * 3 + 1) % trains.length]; if (!it) continue; const m = makeOf(it)(); m.scale.setScalar(1.6); m.rotation.y = 0; group.add(m); moving.push({ m, off: k / 7, x: P.x, y: h.gy + 0.86, z0: P.z - 6.6, z1: P.z + 2.2 }); }
    h.A(h.parts, B(3.2, 0.1, 1.6), WOOD, 0, 0.95, 3.4); for (const x of [-1.4, 1.4]) h.A(h.parts, B(0.14, 0.9, 1.4), DKWOOD, x, 0.5, 3.4);              // the wrapping table
    gift(h, -1.0, 1.0, 3.4, 0.6, 0.5, RED); gift(h, -0.2, 1.0, 3.5, 0.5, 0.4, 0x2f7fd6, WHITE); gift(h, 0.6, 1.0, 3.3, 0.7, 0.55, GREEN); gift(h, 1.2, 1.0, 3.6, 0.4, 0.35, 0xff7eb6, WHITE);
    addBlocker(P.x, P.z + 3.4, 0, 1.7, 0.9, h.gy + 1.2);
    // the back wall: a fireplace, the big list, shelves of finished toys; a tree in each front corner
    h.A(h.parts, B(3, 2.4, 0.7), 0x8f4a36, 5, 1.2, -6.9); h.A(h.parts, B(1.6, 1.3, 0.72), 0x17181b, 5, 0.75, -6.88); h.A(h.glow, B(1.2, 0.5, 0.1), 0xff8a2a, 5, 0.45, -6.5); h.A(h.glow, B(0.7, 0.8, 0.1), 0xffd23b, 5, 0.6, -6.48); h.A(h.parts, B(3.4, 0.14, 0.9), DKWOOD, 5, 2.46, -6.85);
    sign(group, 'NICE LIST', '#fff6ea', '#14532d', 3.4, 0.7, P.x - 4.5, h.gy + 3.3, P.z - h.D / 2 + 0.3, 0, { lit: true, px: 512 });
    for (let k = 0; k < 9; k++) h.A(h.parts, B(2.6, 0.035, 0.03), 0x8a8f96, -4.5, 2.7 - k * 0.2, -7.2);
    for (const y of [1.2, 2.0]) { h.A(h.parts, B(5.4, 0.08, 0.5), WOOD, -4.5, y, -7.0); for (let k = 0; k < 6; k++) gift(h, -6.8 + k * 0.9, y + 0.04, -7.0, 0.4 + (k % 2) * 0.1, 0.32 + (k % 3) * 0.1, [RED, GREEN, 0x2f7fd6, 0xff7eb6, GOLD, WHITE][k], k % 2 ? WHITE : GOLD); }
    for (const s of [-1, 1]) { xtree(h, s * 7.6, 5.6, 3.4); cane(h, s * 3.4, h.D / 2 + 1.6); xtree(h, s * 12.5, h.D / 2 + 3, 4.6); }
    // the train: a toy of it on a stand by the door, and the prompt
    h.A(h.parts, C(0.7, 0.8, 1.0, 16), RED, -5.2, 0.5, 4.6); h.A(h.parts, C(0.75, 0.75, 0.08, 16), GOLD, -5.2, 1.02, 4.6);
    if (trains[0]) baker.show(makeOf({ look: 'loco', c: DKGREEN, a: RED, o: {} })(), P.x - 5.2, h.gy + 1.06, P.z + 4.6, Math.PI / 2, 2.4);
    collect(P, h, -5.2, 3.2, '🎁');
    baker.finish(); finish(h);
  }
  // ---------------------------------------------------------------- the Gingerbread House (Houston)
  {
    const P = XMAS_PLACES.gingerbread;
    const h = house(P, { wall: GINGER, inside: 0xf7dfc0, floor: 0xd8b98a, ceiling: 0xfff6ea, roof: 0x9c5f2c, gable: GINGER, chimney: 0x9c5f2c, apron: 0xf4f6f8, signBg: '#7a4a22', signFg: '#fff6ea' });
    // icing along every edge, gumdrops on the roof, peppermints on the walls, candy canes by the door
    for (const s of [-1, 1]) { h.A(h.parts, B(0.5, 0.2, h.D + 2), ICING, s * (h.W / 2 + 0.75), h.H + 0.18, 0); for (let z = -7, k = 0; z <= 7; z += 1.0, k++) h.A(h.parts, S(0.3, 10), ICING, s * (h.W / 2 + 0.78), h.H - 0.02, z); }
    for (let x = -h.W / 2, k = 0; x <= h.W / 2; x += 1.0, k++) h.A(h.parts, S(0.24, 10), ICING, x, h.H + 0.02, h.D / 2 + 0.22);
    for (let k = 0; k < 14; k++) { const t = (k + 0.5) / 14, s = k % 2 ? 1 : -1, u = 0.15 + (k * 0.37 % 0.7); h.A(h.parts, S(0.34, 10), [RED, 0x34c759, 0xffcc00, 0xff7eb6, 0x7a3fb0][k % 5], s * (h.W / 2 + 0.9) * u, h.H + 4.2 * (1 - u) + 0.3, -6 + t * 12); }
    for (const s of [-1, 1]) for (const [x, y] of [[6.6, 1.6], [4.2, 2.9], [8.2, 3.2]]) { h.A(h.parts, C(0.5, 0.5, 0.1, 18), WHITE, s * x, y, h.D / 2 + 0.24, { rx: Math.PI / 2 }); for (let k = 0; k < 4; k++) h.A(h.parts, B(0.16, 0.5, 0.11), RED, s * x + Math.cos(k * Math.PI / 4) * 0.0, y, h.D / 2 + 0.25, { rz: k * Math.PI / 4 }); }
    for (const s of [-1, 1]) { cane(h, s * 3.2, h.D / 2 + 1.4, 2.6); cane(h, s * 6.2, h.D / 2 + 3.2, 2.0); for (let k = 0; k < 3; k++) { h.A(h.parts, C(0.07, 0.07, 1.2, 8), WHITE, s * (9 + k * 2.2), 0.6, h.D / 2 + 4); h.A(h.parts, S(0.5, 12), [RED, 0x34c759, 0xff7eb6][k], s * (9 + k * 2.2), 1.5, h.D / 2 + 4); } }   // lollipops
    // inside: a long table set for cocoa, a gingerbread family on the wall shelf, a fireplace, a tree
    h.A(h.parts, B(7, 0.12, 2), 0x9c5f2c, -2, 0.95, -1); for (const [x, z] of [[-5, -1.8], [1, -1.8], [-5, -0.2], [1, -0.2]]) h.A(h.parts, B(0.2, 0.9, 0.2), 0x7a4a22, x, 0.47, z);
    addBlocker(P.x - 2, P.z - 1, 0, 3.6, 1.1, h.gy + 1.2);
    for (let k = 0; k < 6; k++) { const x = -4.6 + (k % 3) * 2.6, z = k < 3 ? -1.6 : -0.4; h.A(h.parts, C(0.16, 0.13, 0.22, 12), k % 2 ? RED : WHITE, x, 1.12, z); h.A(h.parts, C(0.13, 0.13, 0.03, 12), 0x5a3a22, x, 1.235, z); h.A(h.parts, S(0.06, 6), WHITE, x + 0.03, 1.27, z); h.A(h.parts, C(0.3, 0.3, 0.03, 14), ICING, x + 0.6, 1.03, z); h.A(h.parts, C(0.2, 0.2, 0.05, 12), GINGER, x + 0.6, 1.06, z); }
    for (let k = 0; k < 5; k++) { const x = -6 + k * 2.2; h.A(h.parts, B(0.9, 0.4, 0.5), k % 2 ? RED : GREEN, x, 0.5, 1.1); h.A(h.parts, B(0.9, 0.4, 0.5), k % 2 ? GREEN : RED, x, 0.5, -3.1); }                    // benches
    h.A(h.parts, B(6, 0.1, 0.6), 0x9c5f2c, -4, 2.2, -7.0);
    for (let k = 0; k < 5; k++) { const x = -6.2 + k * 1.1, sc = k === 0 || k === 1 ? 1 : 0.7; h.A(h.parts, B(0.42 * sc, 0.5 * sc, 0.1), GINGER, x, 2.25 + 0.42 * sc, -7.0); h.A(h.parts, S(0.2 * sc, 10), GINGER, x, 2.25 + 0.86 * sc, -7.0); for (const s of [-1, 1]) { h.A(h.parts, B(0.14 * sc, 0.4 * sc, 0.1), GINGER, x + s * 0.3 * sc, 2.25 + 0.5 * sc, -7.0, { rz: s * 0.8 }); h.A(h.parts, B(0.16 * sc, 0.3 * sc, 0.1), GINGER, x + s * 0.12 * sc, 2.25 + 0.1 * sc, -7.0); }
      for (let b = 0; b < 2; b++) h.A(h.parts, S(0.035 * sc, 6), b ? RED : 0x34c759, x, 2.25 + (0.35 + b * 0.16) * sc, -6.94); h.A(h.parts, B(0.2 * sc, 0.025, 0.02), ICING, x, 2.25 + 0.8 * sc, -6.9); }
    h.A(h.parts, B(3, 2.4, 0.7), 0x9c5f2c, 5, 1.2, -6.9); h.A(h.parts, B(1.6, 1.3, 0.72), 0x17181b, 5, 0.75, -6.88); h.A(h.glow, B(1.2, 0.5, 0.1), 0xff8a2a, 5, 0.45, -6.5); h.A(h.glow, B(0.7, 0.8, 0.1), 0xffd23b, 5, 0.6, -6.48); h.A(h.parts, B(3.4, 0.2, 0.9), ICING, 5, 2.5, -6.85);
    for (let k = 0; k < 4; k++) { h.A(h.parts, B(0.4, 0.6, 0.06), [RED, GREEN, WHITE, RED][k], 3.9 + k * 0.75, 2.05, -6.42); h.A(h.parts, B(0.42, 0.14, 0.07), WHITE, 3.9 + k * 0.75, 2.36, -6.42); }                    // stockings
    xtree(h, 7.6, 5.4, 3.6); gift(h, 6.6, 0.06, 4.6, 0.7, 0.5, RED); gift(h, 7.4, 0.06, 4.1, 0.5, 0.4, 0x2f7fd6, WHITE); gift(h, 8.4, 0.06, 4.8, 0.6, 0.6, GREEN);
    for (const s of [-1, 1]) xtree(h, s * 12.5, h.D / 2 + 6, 4.4);
    // the train: a gingerbread engine on an icing stand by the door, and the prompt
    h.A(h.parts, C(0.7, 0.8, 1.0, 16), ICING, -6, 0.5, 4.8); h.A(h.parts, C(0.75, 0.75, 0.08, 16), RED, -6, 1.02, 4.8);
    { const m = makeOf({ look: 'loco', c: GINGER, a: 0x7a4a22, o: {} })(); m.scale.setScalar(2.4); m.position.set(P.x - 6, h.gy + 1.06, P.z + 4.8); m.rotation.y = Math.PI / 2; group.add(m); }
    collect(P, h, -6, 3.4, '🍪');
    finish(h);
  }
  // ---------------------------------------------------------------- little things at stations all over the map
  // By every third station with a known spot, and by a few named ones (the Durango & Silverton's among them): a pair
  // of candy canes, a small lit tree, and a gingerbread man who has plainly just missed his train (suitcase and all).
  {
    const parts = [], glow = [], always = /Durango|Silverton|Rockwood|Telluride|Aspen|Austin|Houston|Bandera|New Braunfels|San Antonio/;
    const clear = (x, z) => !railsNear(x, z, 4.5).length && !BLOCKERS.some((b) => Math.abs(b.cx - x) < b.halfW + b.halfL + 2.5 && Math.abs(b.cz - z) < b.halfW + b.halfL + 2.5);
    let n = 0;
    STATIONS.forEach((st, i) => {
      if (!st.anchor || !(always.test(st.name) || i % 3 === 0)) return;
      const y0 = heightAt(st.anchor[0], st.anchor[1]), level = (x, z) => Math.abs(heightAt(x, z) - y0) < 1.5;   // on the station's own ground (New Braunfels' stood 27 m down, in the cutting at the tunnel mouth)
      let spot = null; for (let r = 9; r <= 26 && !spot; r += 3) for (let a = 0.6 + i; a < 0.6 + i + 6.28 && !spot; a += 0.7) { const x = st.anchor[0] + Math.cos(a) * r, z = st.anchor[1] + Math.sin(a) * r; if (clear(x, z) && clear(x + 1.5, z) && clear(x - 1.5, z) && level(x, z) && level(x + 1.5, z) && level(x - 1.5, z)) spot = [x, z]; }
      if (!spot) return; n++; (out.spots = out.spots || []).push({ name: st.name, x: spot[0], z: spot[1] });   // (kept for tests: is anything built later standing on a trimming?)
      const [x, z] = spot, y = Math.max(heightAt(x, z), meshHeightAt(x, z)) + 0.02, A = (list, geo, color, dx, dy, dz, extra) => list.push({ geo, color, x: x + dx, y: y + dy, z: z + dz, ...(extra || {}) });
      for (const s of [-1, 1]) { const N = 8, ht = 1.5; for (let k = 0; k < N; k++) A(parts, C(0.07, 0.07, ht / N + 0.004, 8), k % 2 ? RED : WHITE, s * 1.3, (k + 0.5) * ht / N, 0); for (let k = 0; k < 5; k++) { const a = Math.PI - k / 4 * Math.PI; A(parts, S(0.075, 8), k % 2 ? WHITE : RED, s * 1.3 - s * (0.18 + Math.cos(a) * 0.18), ht + Math.sin(a) * 0.18, 0); } }
      const ht = 1.9, r = ht * 0.3; A(parts, C(0.08, 0.1, ht * 0.18, 8), DKWOOD, 0, ht * 0.09, -0.6); for (let k = 0; k < 3; k++) A(parts, C(0.02, r * (1 - k * 0.24), ht * 0.36, 10), k % 2 ? 0x237a44 : GREEN, 0, ht * (0.32 + k * 0.24), -0.6);
      A(glow, new THREE.OctahedronGeometry(0.12), 0xffe066, 0, ht * 1.02, -0.6); for (let k = 0; k < 8; k++) { const a = k * 2.4, t = 0.2 + (k % 3) * 0.24, rr = r * (1 - (t - 0.14) * 1.02) * 0.92; A(glow, S(0.055, 8), BULBS[k % 5], Math.cos(a) * rr, ht * (t + 0.1), -0.6 + Math.sin(a) * rr); }
      // the gingerbread man: flat biscuit body, icing cuffs and smile, two buttons, a little suitcase, one arm up waving
      const gx = 0.55, gz = 0.5; A(parts, B(0.5, 0.6, 0.1), GINGER, gx, 0.75, gz); A(parts, C(0.24, 0.24, 0.1, 14), GINGER, gx, 1.28, gz, { rx: Math.PI / 2 });
      for (const s of [-1, 1]) { A(parts, B(0.18, 0.5, 0.1), GINGER, gx + s * 0.15, 0.25, gz); A(parts, B(0.2, 0.05, 0.11), ICING, gx + s * 0.15, 0.08, gz); }
      A(parts, B(0.16, 0.46, 0.1), GINGER, gx - 0.36, 0.8, gz, { rz: -0.5 }); A(parts, B(0.16, 0.46, 0.1), GINGER, gx + 0.34, 1.12, gz, { rz: -2.3 }); A(parts, B(0.17, 0.05, 0.11), ICING, gx + 0.48, 1.28, gz, { rz: -2.3 });
      for (const dy of [0.66, 0.86]) A(parts, S(0.045, 8), dy > 0.7 ? RED : 0x34c759, gx, dy, gz + 0.06); for (const s of [-1, 1]) A(parts, S(0.03, 6), 0x1b1d21, gx + s * 0.09, 1.33, gz + 0.06); A(parts, B(0.16, 0.025, 0.02), ICING, gx, 1.2, gz + 0.06);
      A(parts, B(0.34, 0.26, 0.12), 0x7a4a22, gx - 0.6, 0.15, gz); A(parts, B(0.1, 0.04, 0.03), GOLD, gx - 0.6, 0.3, gz);
    });
    if (parts.length) { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; group.add(m); group.add(new THREE.Mesh(mergeParts(glow), GLOW)); }
    out.stationsDressed = n;
  }
  out.update = (dt, t) => { for (const o of moving) { const u = (t * 0.06 + o.off) % 1; o.m.position.set(o.x, o.y, o.z0 + (o.z1 - o.z0) * u); } };
  return out;
}
