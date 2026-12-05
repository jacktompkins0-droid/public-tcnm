// alaska-ports.js — the two ports: Seward (Resurrection Bay) and Whittier (Passage Canal).
// Each is laid out in the track's own measure (metres along the line, metres out toward the water), so the
// quay lies beside the rails whatever way the line runs:
//
//      land side            rails            water side
//   shed / tower | main | dock track | quay apron: container stacks, lamps | crane | ship in the water
//                  0 m     5.5 / 11 m    14 m ......................... 60–71 m   72 m = the quay wall
//
// Shared builders: the ship-to-shore crane is gfx/crane.js, the transit shed gfx/shed.js, the Begich Towers
// block gfx/city.js, the parked trucks gfx/roadcar.js. The quay, containers, bollards, fenders and lamp masts
// are merged into one mesh per port. The ship has no shared builder yet (ships.js keeps its own private);
// it is a shaped hull (a drawn waterline plan, extruded) with a deckhouse, funnel and container stacks.
//
// (This file used to set a 120 m box down centred ON the end of the Seward track, 0.5 m above the rails, and
// to treat buildGantryCrane()'s { group, update } as if it were the model itself, which throws.)
//
// Fetched lazily by alaska-boot.js.

import * as THREE from 'three';
import { buildGantryCrane } from './gfx/crane.js';
import { buildShed } from './gfx/shed.js';
import { buildBlock } from './gfx/city.js';
import { roadCarFleet } from './gfx/roadcar.js';
import { addLamp } from './gfx/nightlights.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { ALASKA_SEA_Y } from './alaska.js';
import { alaskaGroundTop } from './alaska-terrain.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r0, r1, h, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n);
const BOX_COLORS = [0x1e4d8c, 0xb3261e, 0x2e7d32, 0xf2c12e, 0x6d4c41, 0xd9dde2, 0x27657a, 0xc86a1e];
const CONCRETE = 0x9b9d99, COPING = 0x3a3d42, STEEL = 0x70767c, RUBBER = 0x1b1c1e;
const QUAY_EDGE = 72;          // the quay wall, metres out from the line the port lies beside
const CRANE_AT = QUAY_EDGE - 6.3;   // the crane's centre (its water-side leg stands 1.3 m in from the wall)
const SHIP_HALF = 15;          // half the ship's beam
const WHARF = CRANE_AT + 27 - SHIP_HALF - 0.9 - QUAY_EDGE;   // the piled deck in front of the wall: out to 0.9 m (a fender) from the ship's side
const SHIP_AT = CRANE_AT + 27; // the ship's centre line: where the crane sets a container down (gfx/crane.js SHIP_X)

const _p = new THREE.Vector3(), _t = new THREE.Vector3();

// a 122 m ship, bow toward +z, waterline at y = 0. Parts for mergeParts, in the ship's own frame.
function shipParts(seed, lowBay) {
  const rng = mulberry32(seed), parts = [];
  const hb = SHIP_HALF, L = 122, zS = -L / 2, zB = L / 2;
  const plan = (k) => {                        // the hull's outline seen from above, k = how full (1 = the deck edge)
    const w = hb * k, sh = new THREE.Shape();
    sh.moveTo(-w * 0.78, zS); sh.lineTo(w * 0.78, zS);
    sh.quadraticCurveTo(w, zS + 2, w, zS + 14);
    sh.lineTo(w, zB - 34);
    sh.quadraticCurveTo(w, zB - 10, 0, zB);
    sh.quadraticCurveTo(-w, zB - 10, -w, zB - 34);
    sh.lineTo(-w, zS + 14);
    sh.quadraticCurveTo(-w, zS + 2, -w * 0.78, zS);
    return sh;
  };
  const slab = (k, y0, y1) => { const g = new THREE.ExtrudeGeometry(plan(k), { depth: y1 - y0, bevelEnabled: false, curveSegments: 12 }); g.rotateX(Math.PI / 2); g.translate(0, y1, 0); return g; };
  parts.push({ geo: slab(0.97, -2.8, 0.7), color: 0x8a2f23 });               // below the waterline: red
  parts.push({ geo: slab(1, 0.7, 6.2), color: 0x1c2b3d });                   // the hull
  parts.push({ geo: slab(0.985, 6.2, 6.35), color: 0x6b7178 });              // the deck
  // the raised bow
  { const g = new THREE.ExtrudeGeometry(plan(1), { depth: 2.2, bevelEnabled: false, curveSegments: 12 }); g.rotateX(Math.PI / 2); g.translate(0, 8.4, 0);
    // keep only the forward 24 m: squash everything behind it up to the cut
    const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) if (pa.getZ(i) < zB - 24) pa.setZ(i, zB - 24);
    g.computeVertexNormals(); parts.push({ geo: g, color: 0x1c2b3d }); }
  parts.push({ geo: CYL(0.16, 0.2, 9, 12), color: 0xd8d8d8, y: 12.9, z: zB - 14 });      // foremast
  // deckhouse aft, stepped back, with the bridge across the top
  const dz = zS + 20;
  parts.push({ geo: B(24, 3.2, 15), color: 0xeceeee, y: 7.95, z: dz });
  parts.push({ geo: B(22, 3.2, 13), color: 0xeceeee, y: 11.15, z: dz - 0.5 });
  parts.push({ geo: B(20, 3.2, 11), color: 0xeceeee, y: 14.35, z: dz - 1 });
  parts.push({ geo: B(29, 2.9, 7.5), color: 0xeceeee, y: 17.4, z: dz + 1.2 });          // the bridge, wings out to the ship's side
  parts.push({ geo: B(29.1, 1.1, 7.6), color: 0x22303c, y: 17.75, z: dz + 1.2 });       // its windows
  parts.push({ geo: B(29.3, 0.25, 7.9), color: 0xd9dcdf, y: 18.95, z: dz + 1.2 });
  for (let d = 0; d < 3; d++) for (let i = -4; i <= 4; i++) for (const sx of [-1, 1]) parts.push({ geo: B(0.06, 0.9, 0.9), color: 0x22303c, x: sx * (12.03 - d), y: 8.3 + d * 3.2, z: dz - 0.5 * d + i * 1.4 });   // portholes
  parts.push({ geo: CYL(2.1, 2.5, 6.4, 20), color: 0xf2c12e, y: 22.2, z: dz - 3.4 });   // funnel
  parts.push({ geo: CYL(2.14, 2.2, 1.4, 20), color: 0x1f3a66, y: 24.9, z: dz - 3.4 });
  parts.push({ geo: CYL(0.12, 0.16, 7, 10), color: 0xd8d8d8, y: 22.6, z: dz + 2.5 });   // radar mast
  parts.push({ geo: B(3.4, 0.2, 0.5), color: 0xd8d8d8, y: 25.2, z: dz + 2.5 });
  // containers on deck: bays of eight across, two to four high; one bay kept low for the crane to work
  for (let bz = dz + 14; bz < zB - 30; bz += 6.6) {
    const low = Math.abs(bz - lowBay) < 5;
    for (let r = -4; r < 4; r++) {
      const tiers = low ? 1 : 2 + Math.floor(rng() * 2.6);
      for (let t = 0; t < tiers; t++) parts.push({ geo: B(2.44, 2.6, 6.06), color: BOX_COLORS[Math.floor(rng() * BOX_COLORS.length)], x: (r + 0.5) * 2.6, y: 6.35 + 1.3 + t * 2.62, z: bz });
    }
  }
  return parts;
}

// One port beside `table`, centred `sMid` metres along it. o = { s0, s1 (the quay, along the table), inner (the
// quay's land-side edge, metres out), craneAl (the crane, metres along from sMid), stacks: [[al0, al1], …],
// seed }. Positive "out" is the water side at both ports (see alaska-integration.js).
function buildPort(parent, table, sMid, o, env) {
  table.posAt(sMid, _p); table.tanAt(sMid, _t);
  const l = Math.hypot(_t.x, _t.z) || 1, dx = _t.x / l, dz = _t.z / l, nx = dz, nz = -dx;
  const ox = _p.x, oz = _p.z, R = _p.y, yaw = Math.atan2(dx, dz);
  const W = (al, out) => [ox + dx * al + nx * out, oz + dz * al + nz * out];
  const TOP = R - 0.3;                                   // the apron: a kerb above the track's ground, just under the rail head
  const group = new THREE.Group();
  group.name = 'alaska-port-' + o.name;
  group.position.set(ox, 0, oz);
  // parts are given along / out / height and turned to lie along the line
  const parts = [], P = (geo, color, al, out, y, r = {}) => parts.push({ geo, color, x: dx * al + nx * out, y, z: dz * al + nz * out, ry: yaw + (r.ry || 0), rx: r.rx || 0, rz: r.rz || 0 });
  const rng = mulberry32(o.seed);
  const a0 = o.s0 - sMid, a1 = o.s1 - sMid, len = a1 - a0, amid = (a0 + a1) / 2;
  const wq = QUAY_EDGE - o.inner, qmid = (QUAY_EDGE + o.inner) / 2;

  // the quay: a concrete wharf from beside the dock track out to the wall, standing on the sea bed
  P(B(wq, TOP + 9, len), CONCRETE, amid, qmid, (TOP - 9) / 2);
  P(B(0.93, 0.55, len), COPING, amid, QUAY_EDGE - 0.435, TOP - 0.215);                // the coping along the wall: 3 cm proud of it and 6 cm over the deck (level with them, the faces flicker)
  // The wharf: an open timber deck on piles from the wall out to the ship's side (there used to be 6 m of open water
  // between the wall and the ship). Bents every 4.5 m: two bearing piles and a cap, a fender pile at the face.
  const FACE = QUAY_EDGE + WHARF, PILE = 0x4a3b2c, sea = ALASKA_SEA_Y;
  P(B(WHARF, 0.4, len), 0x6f6252, amid, QUAY_EDGE + WHARF / 2, TOP - 0.2);
  P(B(0.3, 0.3, len), 0xc9a227, amid, FACE - 0.15, TOP + 0.15);                       // the bull rail along the edge
  for (let al = a0 + 2; al <= a1 - 2; al += 4.5) {
    for (const out of [QUAY_EDGE + 1.2, FACE - 0.6]) P(CYL(0.26, 0.3, TOP + 8.6, 10), PILE, al, out, (TOP - 0.4 - 9) / 2);
    P(B(WHARF, 0.4, 0.45), PILE, al, QUAY_EDGE + WHARF / 2, TOP - 0.6);
    P(B(0.3, TOP - sea + 1.6, 0.3), 0x2e241b, al, FACE + 0.15, (TOP + sea - 1.6) / 2);
  }
  env.addWalkable(...W(amid, QUAY_EDGE + WHARF / 2), yaw, WHARF / 2, len / 2, TOP);
  P(B(0.25, 0.04, len - 4), 0xe2b21c, amid, CRANE_AT - 8.2, TOP + 0.02);             // the line the crane's ground is kept clear behind
  env.addWalkable(...W(amid, qmid), yaw, wq / 2, len / 2, TOP);
  for (let al = a0 + 8; al < a1 - 4; al += 19) {
    P(CYL(0.22, 0.3, 0.7, 12), COPING, al, FACE - 1.1, TOP + 0.35);                   // bollards
    P(CYL(0.42, 0.42, 0.12, 12), COPING, al, FACE - 1.1, TOP + 0.72);
    P(CYL(0.42, 0.42, 2.8, 14).rotateX(Math.PI / 2), RUBBER, al + 9.5, FACE + 0.46, Math.min(TOP - 0.8, sea + 1.6));   // fenders on the face of the wharf (lying along it)
  }
  // lamp masts along the back of the crane's ground
  for (let al = a0 + 22; al < a1 - 10; al += 52) {
    if (o.big && Math.abs(al - 6) < 30) continue;                                     // (where the big port stacks its boxes)
    P(CYL(0.16, 0.26, 19, 12), STEEL, al, CRANE_AT - 10, TOP + 9.5);
    P(B(2.6, 0.35, 1.2), STEEL, al, CRANE_AT - 10, TOP + 19.1);
    P(B(2.4, 0.12, 1.0), 0xfff3c4, al, CRANE_AT - 10, TOP + 18.88);
    env.addBlocker(...W(al, CRANE_AT - 10), yaw, 0.4, 0.4, TOP + 19);
    { const [lx, lz] = W(al, CRANE_AT - 10); addLamp(lx, TOP + 18.8, lz, { floor: TOP, radius: 30, power: 1.5, color: 0xffe2b0 }); }
  }
  // container stacks: three rows, a lane, three rows; each row runs along the quay
  const rows = [o.inner + 9, o.inner + 11.6, o.inner + 14.2, o.inner + 23, o.inner + 25.6, o.inner + 28.2];
  for (const [s0, s1] of o.stacks) {
    for (let al = s0 + 3.1; al + 3.1 <= s1; al += 6.4) {
      for (const out of rows) {
        const tiers = Math.floor(rng() * 3.7);                                        // 0 to 3 high
        for (let t = 0; t < tiers; t++) {
          const c = BOX_COLORS[Math.floor(rng() * BOX_COLORS.length)];
          P(B(2.44, 2.6, 6.06), c, al, out, TOP + 1.3 + t * 2.62);
          P(B(2.2, 2.3, 0.06), 0x55595e, al + 3.04, out, TOP + 1.3 + t * 2.62);       // the doors' end
        }
      }
    }
    for (const mid of [o.inner + 11.6, o.inner + 25.6]) env.addBlocker(...W((s0 + s1) / 2, mid), yaw, 4.1, (s1 - s0) / 2, TOP + 8);
  }
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'alaska-quay';
  group.add(mesh);

  // the ship-to-shore crane (gfx/crane.js): its own -x is out over the water, its rails lie along the quay
  const crane = buildGantryCrane();
  { const [cx, cz] = W(o.craneAl, CRANE_AT); crane.group.position.set(cx - ox, TOP, cz - oz); crane.group.rotation.y = yaw + Math.PI; }
  group.add(crane.group);
  if (!o.big) for (const sgn of [-1, 1]) for (const leg of [-5, 5]) env.addBlocker(...W(o.craneAl + sgn * 7, CRANE_AT + leg), yaw, 0.9, 1.8, TOP + 26);
  // (the big port brings its own ships, and moves the crane)
  if (o.big) { parent.add(group); return { group, crane, x: ox, z: oz, top: TOP, sea: ALASKA_SEA_Y, W, yaw, n: { x: nx, z: nz }, dir: { x: dx, z: dz }, craneOut: CRANE_AT }; }

  // the ship, moored under the crane, bow down the bay
  const ship = new THREE.Mesh(mergeParts(shipParts(o.seed + 5, -(o.craneAl - o.shipAl))), PART_MAT);
  { const [sx, sz] = W(o.shipAl, SHIP_AT); ship.position.set(sx - ox, ALASKA_SEA_Y, sz - oz); ship.rotation.y = yaw + Math.PI; }
  ship.castShadow = true; ship.receiveShadow = true; ship.name = 'alaska-ship';
  group.add(ship);
  env.addBlocker(...W(o.shipAl, SHIP_AT), yaw, 15, 61, 6.3);
  env.addWalkable(...W(o.shipAl - 8, SHIP_AT), yaw, 13, 44, 6.35);                    // you can stand on her deck

  // trucks and pickups waiting on the apron (gfx/roadcar.js)
  const lane = o.inner + 18.6;
  const fleet = (type, list) => { const f = roadCarFleet(type, list.map(([al, out, turn, color]) => { const [x, z] = W(al, out); return { x: x - ox, y: TOP, z: z - oz, yaw: yaw + turn, color }; })); f.name = 'alaska-port-cars'; group.add(f); };
  fleet('truck', o.trucks.map((al, i) => [al, lane, i % 2 ? Math.PI : 0, [0xd9dde2, 0x1f3a66, 0xb3261e][i % 3]]));
  fleet('pickup', o.pickups.map((al, i) => [al, o.inner + 4.2, Math.PI / 2, [0xf2c12e, 0xd9dde2][i % 2]]));

  parent.add(group);
  return { group, crane, x: ox, z: oz, top: TOP, sea: ALASKA_SEA_Y, W, yaw, n: { x: nx, z: nz }, dir: { x: dx, z: dz } };
}

// tracks: layAlaskaTracks()'s result. env: { addBlocker, addWalkable }.
// Returns { group, seward, whittier, update(time), sites: [{ x, z, r }] (where no tree may stand), spots }.
export function buildAlaskaPorts(parent, tracks, env, opts = {}) {
  const { lay, S } = tracks;
  const group = new THREE.Group();
  group.name = 'alaska-ports';
  parent.add(group);
  const sites = [];

  // ---- Seward: the quay lies east of the dock tracks, from the end of track up toward the station ----
  const seward = buildPort(group, lay.main, 145, {
    name: 'seward', s0: 32, s1: 258, inner: 14.2, craneAl: 18, shipAl: 0, seed: 501,
    stacks: [[-100, -52], [-36, 12], [40, 100]], trucks: [-44, 24, 31], pickups: [-108, 70],
  }, env);
  sites.push({ x: seward.x + seward.n.x * 40, z: seward.z + seward.n.z * 40, r: 150 });
  // the transit shed (gfx/shed.js), on the land side, doors toward the rails
  {
    const [x, z] = seward.W(-52, -36), yaw = Math.atan2(seward.n.x, seward.n.z);
    const shed = buildShed({ w: 54, d: 22, eave: 8, roof: 'gable', rise: 3.6, wall: 0xcfd6dc, trim: 0x1f3a66, roofColor: 0x8d959c, seed: 77,
      doors: [{ side: 'front', at: -16, w: 5, h: 5.2, kind: 'roller' }, { side: 'front', at: 0, w: 5, h: 5.2, kind: 'roller' }, { side: 'front', at: 16, w: 5, h: 5.2, kind: 'roller' }, { side: 'right', at: 0, w: 2.4, h: 2.6, kind: 'glass' }] });
    const y = alaskaGroundTop(x, z, yaw, 27.5, 11.5) - 0.35;      // the plinth (0.7 m) stands half out of the highest ground under it
    shed.group.position.set(x, y, z); shed.group.rotation.y = yaw;
    shed.group.name = 'alaska-seward-shed';
    group.add(shed.group);
    env.addBlocker(x, z, yaw, 27.2, 11.2, y + 12);
    sites.push({ x, z, r: 40 });
  }

  // ---- Whittier: the quay lies south of the branch, out to the end of track ----
  const wl = lay.whittier.L;
  const whittier = buildPort(group, lay.whittier, wl - 112, {
    name: 'whittier', s0: wl - 232, s1: wl + 9, inner: 9.2, craneAl: opts.bigWhittier ? -23.8 : 6, shipAl: -6, seed: 502, big: !!opts.bigWhittier,
    stacks: [[-104, -40], [34, 98]], trucks: [-20, 12], pickups: [-112, 104],
  }, env);
  sites.push({ x: whittier.x + whittier.n.x * 40, z: whittier.z + whittier.n.z * 40, r: 160 });
  // the Begich Towers: the fourteen-storey block nearly everyone in Whittier lives in (gfx/city.js), on a
  // levelled concrete pad let into the hillside
  {
    const [x, z] = whittier.W(-44, -66), yaw = Math.atan2(whittier.n.x, whittier.n.z);
    const y = alaskaGroundTop(x, z, yaw, 31, 10) + 0.12;
    const pad = new THREE.Mesh(mergeParts([{ geo: B(62, 12, 20), color: CONCRETE, y: -6 }]), PART_MAT);
    pad.position.set(x, y, z); pad.rotation.y = yaw; pad.receiveShadow = true; pad.name = 'alaska-begich-pad';
    const tower = buildBlock({ w: 56, d: 15, h: 49, style: 'office', tint: 0xe9dcb8, seed: 14 });
    tower.position.set(x, y, z); tower.rotation.y = yaw; tower.name = 'alaska-begich-towers';
    group.add(pad, tower);
    env.addBlocker(x, z, yaw, 28.2, 7.7, y + 50);
    env.addWalkable(x, z, yaw, 31, 10, y);
    sites.push({ x, z, r: 48 });
  }

  const cranes = [seward.crane, whittier.crane];
  return {
    group, seward, whittier, sites,
    spots: {
      'Seward dock': (() => { const [x, z] = seward.W(-8, 20); return { x, z }; })(),
      'Whittier dock': (() => { const [x, z] = whittier.W(-6, 15); return { x, z }; })(),
    },
    update(time) { for (const c of cranes) c.update(time); },
  };
}
