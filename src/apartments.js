// apartments.js — apartment homes in the three big Texas cities (the owner, 9 Dec 2026: "There should be apartments in
// Austin Houston and San Antonio.")
//
//   Austin       Bluebonnet Residences, on the levelled land north of downtown across the railroad (FIELD_LEVELS
//                atx_apts, x 1490..1640, z -40..150): a 15-storey tower you can walk into, an 11-storey tower, five-storey
//                brick flats at the back, a pool courtyard, a car park on Bandera Road.
//   Houston      Bayfront Lofts and Bayou City Residences on the bay front south of downtown, both sides of the Airport
//                Subway station (FIELD_LEVELS hou_apts_w / hou_apts_e, z 1478..1534): an 18-storey walk-in tower, then
//                22- and 14-storey towers with seven-storey brick flats between them, a pool deck facing the bay.
//   San Antonio  Alamo Plaza Residences (walk-in, 17 storeys) on the block north of the Hyatt, and the brick Mission Lofts
//                south of the Alamo (sanantonio.js SA_SITES aptNorth / aptSouth).
//
// Every building is the shared apartment builder (gfx/apartment.js). In each city one tower is walk-in: the lobby (front
// desk, mailboxes, parcel lockers, a lounge), the lift (E) to a furnished show apartment with a balcony high over the city,
// and to the roof garden. People live here: residents in the lobbies, on benches and loungers, and a few walking about.
// Every front door is put on the town's list of addresses (globalThis.__tcnmAddresses) so online orders can be delivered.
//
// Test hook: TCNM.apartmentsFx (sites, places, addresses, goFloor(site, 'lobby'|'flat'|'roof'), checkClear(), state()).
import * as THREE from 'three';
import { buildApartment, APT_STOREY } from './gfx/apartment.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { roadCarFleet, ROADCAR_COLORS } from './gfx/roadcar.js';
import { broadleafGeometry, broadleafGeometryLow, treeField } from './gfx/trees.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { addLamp } from './gfx/nightlights.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { buildF1Car } from './gfx/f1car.js';
import { TEAMS } from './cotarace.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, meshHeightAt, addBlocker, addInterior, addWalkable } from './world.js';
import { SITES } from './route.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const SA_PAVE = SITES.sanantonio.ground + 0.14;               // San Antonio's paved downtown (sanantonio.js PAVE_TOP)

// ------------------------------------------------------------------------------------------------ the places
// Each site: its middle (x, z), yaw (the site's +z is its front: yaw 0 faces south, PI faces north), Y the ground it
// stands on, ground: lay paving and lawns (false where the city is already paved). Buildings, in the site's frame:
// { x, z, w, d, floors, style, tint, accent, walkIn, name }. Everything else in the site's frame too.
export const APT_SITES = [
  {
    id: 'atx', city: 'Austin', name: 'Bluebonnet Residences', x: 1565, z: 55, yaw: 0, Y: 2.4, half: [75, 95], ground: true, seed: 71,
    buildings: [
      { key: 'A', x: -28, z: 50, w: 28.8, d: 19, floors: 15, style: 'flats', tint: 0xf4ead8, accent: 0x2f4a5f, walkIn: true, name: 'BLUEBONNET TOWER', number: '1100', showCar: 'Blue Pink Racing' },
      { key: 'B', x: 31, z: 50, w: 25.6, d: 18, floors: 11, style: 'flats', tint: 0xdfe6ee, accent: 0x5a3e4a, name: 'BLUEBONNET WEST', number: '1120', stagger: true },
      { key: 'C', x: -14, z: -60, w: 51.2, d: 16, floors: 5, style: 'brick', tint: 0xf2dcc8, accent: 0x3a3d42, name: 'THE BRICKYARD FLATS', number: '1140', balconies: 'front' },
    ],
    paving: [[-75, 64, 75, 95], [-46, -30, 22, 14], [-30, 14, -24, 64], [8, 14, 14, 64], [-75, -40, 48, -30], [-24, -48, -4, -40]],
    lawn: [[-75, -95, 48, 95]],
    asphalt: [[48, -95, 75, 40], [48, 26, 115, 36]],
    parking: { x0: 50, x1: 73, z0: -92, z1: 24, aisle: 61.5 },
    pool: { x: -12, z: -10, w: 20, d: 8 },
    trees: [[-70, 70], [-58, 88], [-40, 90], [-10, 88], [10, 90], [40, 88], [58, 70], [-70, 30], [-70, -10], [-70, -50], [-70, -88], [-50, -88], [-20, -88], [10, -88], [36, -88], [36, -40], [36, 0], [-38, 20], [16, 22], [-56, 5], [-56, -20]],
    lamps: [[-30, 70], [0, 70], [30, 70], [-46, 0], [22, 0], [-46, -26], [22, -26], [50, -30], [72, 0], [50, -70]],
    benches: [[-40, -24, 0], [10, -24, 0], [-27, 30, Math.PI / 2], [11, 30, -Math.PI / 2], [-40, 80, Math.PI], [40, 80, Math.PI]],
    walk: [[-27, 66], [11, 66], [11, 14], [20, -2], [20, -26], [-44, -26], [-44, -2], [-27, 14]],
    drive: true,
  },
  {
    id: 'houw', city: 'Houston', name: 'Bayfront Lofts', x: 2626, z: 1509, yaw: Math.PI, Y: 3.0, half: [52, 31], ground: true, seed: 72,
    buildings: [
      { key: 'A', x: 0, z: 7, w: 28.8, d: 18, floors: 18, style: 'flats', tint: 0xe9eef2, accent: 0x1f3a5f, walkIn: true, name: 'BAYFRONT LOFTS', number: '200' },
    ],
    paving: [[-52, 17, 52, 31], [-12, -31, 12, -2]],
    lawn: [[-52, -31, 52, 17]],
    pool: { x: 0, z: -16, w: 16, d: 7 },
    trees: [[-46, 26], [-30, 26], [30, 26], [46, 26], [-46, 0], [46, 0], [-46, -24], [-26, -26], [26, -26], [46, -24]],
    lamps: [[-22, 26], [22, 26], [-22, -22], [22, -22]],
    benches: [[-34, -24, Math.PI], [34, -24, Math.PI], [-36, 22, 0]],
    walk: [[-36, 22], [36, 22], [36, -26], [-36, -26]],
  },
  {
    id: 'houe', city: 'Houston', name: 'Bayou City Residences', x: 2828, z: 1509, yaw: Math.PI, Y: 3.0, half: [103, 31], ground: true, seed: 73,
    buildings: [
      { key: 'A', x: -70, z: 7, w: 25.6, d: 18, floors: 22, style: 'glass', tint: 0xcfe0ea, accent: 0x2b2e33, name: 'BAYOU CITY NORTH', number: '300', balconies: 'both' },
      { key: 'B', x: 0, z: 5, w: 44.8, d: 16, floors: 7, style: 'brick', tint: 0xe6c8b0, accent: 0x3a3d42, name: 'BAYOU CITY FLATS', number: '320' },
      { key: 'C', x: 70, z: 7, w: 25.6, d: 18, floors: 14, style: 'flats', tint: 0xf2e6d2, accent: 0x6e4a2f, name: 'BAYOU CITY SOUTH', number: '340', stagger: true },
    ],
    paving: [[-103, 17, 103, 31], [-14, -31, 14, -4]],
    lawn: [[-103, -31, 103, 17]],
    pool: { x: 0, z: -17, w: 18, d: 7 },
    trees: [[-98, 26], [-40, 26], [-30, 26], [30, 26], [40, 26], [98, 26], [-98, -10], [98, -10], [-40, -6], [40, -6], [-90, -26], [-50, -26], [-30, -26], [30, -26], [50, -26], [90, -26]],
    lamps: [[-85, 26], [-35, 26], [35, 26], [85, 26], [-35, -22], [35, -22]],
    benches: [[-22, -26, Math.PI], [22, -26, Math.PI], [-35, 22, 0], [35, 22, 0]],
    walk: [[-95, 22], [95, 22], [95, -26], [-95, -26]],
  },
  {
    id: 'san', city: 'San Antonio', name: 'Alamo Plaza Residences', x: 525, z: 1034, yaw: Math.PI, Y: SA_PAVE, half: [26, 25], ground: false, seed: 74,
    buildings: [
      { key: 'A', x: 0, z: 2, w: 35.2, d: 28, floors: 17, style: 'flats', tint: 0xf2e2c8, accent: 0x7a3a2a, walkIn: true, name: 'ALAMO PLAZA RESIDENCES', number: '410' },
    ],
    trees: [[-21, 21], [21, 21], [-21, -20], [21, -20]],
    lamps: [],
    benches: [[-12, 21, 0], [12, 21, 0]],
    walk: [[-22, 22], [22, 22], [22, -21], [-22, -21]],
  },
  {
    id: 'sas', city: 'San Antonio', name: 'Mission Lofts', x: 595, z: 1170, yaw: 0, Y: SA_PAVE, half: [26, 25], ground: false, seed: 75,
    buildings: [
      { key: 'A', x: 0, z: 2, w: 44.8, d: 34, floors: 8, style: 'brick', tint: 0xe8d2c0, accent: 0x3a3d42, name: 'MISSION LOFTS', number: '520', balconies: 'front', stagger: true },
    ],
    trees: [[-22, 22], [22, 22]],
    lamps: [],
    benches: [[-14, 22, 0]],
    walk: [],
  },
];

// ------------------------------------------------------------------------------------------------ helpers
const TINT = { asphalt: 0x62656b, paving: 0xc9c4b8, lawn: 0x6a9a4c, gravel: 0x9a958c };
const gy = (x, z) => Math.max(heightAt(x, z), meshHeightAt(x, z));
// a patch of ground (paving, lawn, asphalt) laid on the land as a grid of small faces, x0..x1, z0..z1 in the world
function patch(x0, z0, x1, z1, kind, lift, tint) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 8)), nz = Math.max(1, Math.ceil((z1 - z0) / 8)), tile = GROUND_TILE[kind] || 6;
  const pos = [], uv = [], idx = [], col = [], c = new THREE.Color(tint ?? TINT[kind] ?? 0xffffff);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
    pos.push(x, gy(x, z) + lift, z); uv.push(x / tile, z / tile); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, cc = a + nx + 1, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true;
  return m;
}
// a frame: local (lx, lz) to the world, and a yaw
function frame(cx, cz, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { cx, cz, yaw, c, s, w: (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c], dir: (lx, lz) => [lx * c + lz * s, -lx * s + lz * c] };
}
// a list of parts (in some frame) merged and moved into the world (yaw about y, then to x, y, z)
function placed(list, yaw, x, y, z) {
  if (!list.length) return null;
  const g = mergeParts(list); g.rotateY(yaw); g.translate(x, y, z); return g;
}
const LOOKS = [
  [0x2d5fa8, 0x23324a, 0xf0c8a0, 0x3a2a1c], [0xd0202e, 0x2b2d31, 0xe0b184, 0x1a1a1e, 1], [0xf2c12e, 0x3a4a5f, 0xc68a5a, 0x1a1a1e],
  [0x2f6a5f, 0xd9d2c0, 0x8d5a3b, 0x1a1a1e, 1], [0xf4f4f0, 0x1f3a5f, 0xf0c8a0, 0xd8b36a, 1], [0x7a3fb0, 0x2b2d31, 0xe0b184, 0x6b3a1e],
  [0xff7a00, 0x3a3d42, 0xc68a5a, 0x1a1a1e], [0x8fb3c4, 0x5a4a3e, 0xf0c8a0, 0x6b3a1e, 1], [0x3e6e32, 0xc9a27a, 0x8d5a3b, 0x1a1a1e],
];

export function createApartments(scene, env = {}) {
  const say = (m, t = 5000) => env.toast && env.toast(m, t);
  const root = new THREE.Group(); root.name = 'apartments'; scene.add(root);
  const addresses = (globalThis.__tcnmAddresses ||= []);
  const places = [], amenities = [], walkers = [], sites = {}, foot = [];

  for (const S of APT_SITES) {
    const F = frame(S.x, S.z, S.yaw), rng = mulberry32(S.seed);
    const g = new THREE.Group(); g.name = 'apartments:' + S.id; root.add(g);
    const solid = [], glass = [], light = [], people = [];
    const site = { S, F, g, buildings: [], walkIns: [] };
    sites[S.id] = site;
    const worldRect = (x0, z0, x1, z1) => { const [ax, az] = F.w(x0, z0), [bx, bz] = F.w(x1, z1); return [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)]; };
    // local part (site frame) -> world part list
    const Ps = [], Gs = [], Ls = [];
    const P = (geo, color, x, y, z, o = {}) => Ps.push({ geo, color, x, y, z, ...o });
    const person = (look, lx, lz, y, face, sit = false) => {
      const q = mergeParts(personParts({ shirt: look[0], pants: look[1], skin: look[2], hair: look[3] ?? 0x3a2a1c, long: !!look[4] }, sit ? 'sit' : 'stand'));
      const [wx, wz] = F.w(lx, lz); q.rotateY(face + S.yaw); q.translate(wx, y, wz); people.push(q);
    };

    // ---- the ground ----
    if (S.ground) {
      for (const r of S.lawn || []) g.add(patch(...worldRect(...r), 'lawn', 0.05));
      for (const r of S.paving || []) g.add(patch(...worldRect(...r), 'paving', 0.1));
      for (const r of S.asphalt || []) g.add(patch(...worldRect(...r), 'asphalt', 0.12));
    }
    // ---- the buildings ----
    for (const b of S.buildings) {
      const A = buildApartment({ w: b.w, d: b.d, floors: b.floors, style: b.style, tint: b.tint, accent: b.accent, balconies: b.balconies || 'front', stagger: !!b.stagger, seed: S.seed * 10 + b.key.charCodeAt(0), roof: b.walkIn ? 'garden' : 'plain', hollow: !!b.walkIn, variant: (S.seed + b.key.charCodeAt(0)) % 3 });
      const yaw = S.yaw + (b.yaw || 0), [bx, bz] = F.w(b.x, b.z), Y0 = S.Y + 0.15;
      A.group.position.set(bx, Y0, bz); A.group.rotation.y = yaw; g.add(A.group);
      const bf = frame(bx, bz, yaw);
      const rec = { b, A, yaw, x: bx, z: bz, Y0, f: bf };
      site.buildings.push(rec);
      // the name over the door and on the roof edge, lit at night
      sign(A.group, b.name, '#20242a', '#f4ead8', Math.min(b.w * 0.6, 16), 1.1, 0, A.lobbyH - 0.55, b.d / 2 + 3.32, 0, { lit: true });
      sign(A.group, b.number, '#20242a', '#f4ead8', 1.8, 0.7, 0, A.lobbyH - 0.55, b.d / 2 + 3.32 + 0.01, 0, { lit: true }).position.x = Math.min(b.w * 0.6, 16) / 2 + 1.2;
      // blockers from the builder
      for (const q of A.blockers) { const [wx, wz] = bf.w(q.x, q.z); addBlocker(wx, wz, yaw, q.hx, q.hz, Y0 + q.top, Number.isFinite(q.bot) ? Y0 + q.bot : -Infinity); }
      foot.push([S.id + ':' + b.key, ...worldRect(b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2 + 3.4)]);
      // walk-in: the lobby, the lift, the show apartment, the roof garden
      const ex = { solid: [], glass: [], light: [] };
      if (b.walkIn) site.walkIns.push(fitOut(rec, ex, people, rng));
      const sm = placed([...A.parts, ...ex.solid], yaw, bx, Y0, bz); if (sm) solid.push(sm);
      const gm = placed([...A.glass, ...ex.glass], yaw, bx, Y0, bz); if (gm) glass.push(gm);
      const lm = placed([...A.light, ...ex.light], yaw, bx, Y0, bz); if (lm) light.push(lm);
      // its front door on the town's list of addresses (the courier hands parcels in at the lobby)
      const [dx, dz] = bf.w(0, b.d / 2 + 3.6), [ox, oz] = bf.dir(0, 1);
      addresses.push({ id: `apt_${S.id}_${b.key}`, kind: 'house', name: `${S.name} · ${b.name.replace(/\b(\w)(\w*)/g, (m, a, r) => a + r.toLowerCase())}`, city: S.city, x: bx, z: bz, door: [+dx.toFixed(2), +dz.toFixed(2)], out: [+ox.toFixed(3), +oz.toFixed(3)], apts: b.floors * Math.max(2, Math.round(b.w / 7)) });
      // residents coming and going by the door
      person(LOOKS[(S.seed + 1) % LOOKS.length], b.x + 4.2, b.z + b.d / 2 + 4.5, S.Y + 0.1, 0.4);
    }
    // ---- pool, benches, lamps, trees, parking ----
    if (S.pool) {
      const { x, z, w, d } = S.pool, y = S.Y + 0.14;
      for (const s of [-1, 1]) { P(B(w + 1.2, 0.16, 0.6), 0xe6e1d6, x, y, z + s * (d / 2 + 0.3)); P(B(0.6, 0.16, d), 0xe6e1d6, x + s * (w / 2 + 0.3), y, z); }
      Ls.push({ geo: B(w, 0.04, d), color: 0x3fb6d8, x, y: y - 0.06, z });
      for (let k = 0; k < Math.floor(w / 3); k++) {
        const lx = x - w / 2 + 1.5 + k * 3, lz = z + d / 2 + 2.2;
        P(B(0.7, 0.3, 1.9), 0xf4f4f0, lx, y + 0.2, lz); P(B(0.7, 0.06, 0.6), 0xf4f4f0, lx, y + 0.55, lz - 0.75, { rx: 0.6 });
        if (k % 2 === 0) person(LOOKS[(k + S.seed) % LOOKS.length], lx, lz + 0.1, y + 0.05, Math.PI, true);
        if (k % 3 === 1) { P(CY(0.03, 0.03, 2.4, 8), 0xe8e4dc, lx + 1.5, y + 1.2, lz); P(new THREE.ConeGeometry(1.4, 0.5, 16, 1, true), [0xd0202e, 0x1f3a5f, 0xf2c12e][k % 3], lx + 1.5, y + 2.35, lz); }
      }
      const [wx, wz] = F.w(x, z); addBlocker(wx, wz, S.yaw, w / 2 + 0.6, d / 2 + 0.6, S.Y + 0.4);
      foot.push([S.id + ':pool', ...worldRect(x - w / 2 - 0.6, z - d / 2 - 0.6, x + w / 2 + 0.6, z + d / 2 + 0.6)]);
    }
    for (const [x, z, face] of S.benches || []) {
      P(B(1.8, 0.08, 0.5), 0x9a6a3e, x, S.Y + 0.5, z, { ry: face }); P(B(1.8, 0.5, 0.06), 0x9a6a3e, x - Math.sin(face) * 0.25, S.Y + 0.8, z - Math.cos(face) * 0.25, { ry: face });
      for (const s of [-1, 1]) P(B(0.08, 0.5, 0.5), 0x2b2e33, x + Math.cos(face) * s * 0.8, S.Y + 0.25, z - Math.sin(face) * s * 0.8, { ry: face });
      person(LOOKS[Math.floor(rng() * LOOKS.length)], x + Math.cos(face) * 0.4 - Math.sin(face) * 0.1, z - Math.sin(face) * 0.4 - Math.cos(face) * 0.1, S.Y + 0.05, face, true);
      const [wx, wz] = F.w(x, z); addBlocker(wx, wz, S.yaw + face, 0.9, 0.3, S.Y + 0.9);
    }
    for (const [x, z] of S.lamps || []) {
      P(CY(0.07, 0.1, 5.2, 10), 0x2c2f33, x, S.Y + 2.6, z); P(CY(0.32, 0.18, 0.4, 14), 0x2c2f33, x, S.Y + 5.3, z); Ls.push({ geo: CY(0.26, 0.26, 0.05, 14), color: 0xfff1c4, x, y: S.Y + 5.08, z });
      const [wx, wz] = F.w(x, z); addLamp(wx, S.Y + 5.0, wz, { ground: S.Y + 0.1 }); addBlocker(wx, wz, 0, 0.15, 0.15, S.Y + 5.4);
    }
    if (S.trees && S.trees.length) {
      const o = { height: 3.4, spread: 3.6 };
      const spots = S.trees.map(([x, z], i) => { const [wx, wz] = F.w(x, z); addBlocker(wx, wz, 0, 0.35, 0.35, S.Y + 3); return [wx, S.Y + 0.05, wz, 0.9 + ((i * 7) % 5) * 0.08]; });
      g.add(treeField(spots, broadleafGeometry(S.seed, o), broadleafGeometryLow(S.seed, o), { rng: mulberry32(S.seed + 5) }));
      if (!S.ground) for (const [x, z] of S.trees) { P(B(2.4, 0.5, 2.4), 0x8a8478, x, S.Y + 0.25, z); }
    }
    if (S.parking) {
      const { x0, x1, z0, z1, aisle } = S.parking, cars = {}, types = ['sedan', 'suv', 'sedan', 'pickup', 'coupe', 'electric', 'suv', 'van'];
      for (const side of [-1, 1]) {
        const xc = aisle + side * 6.25;                     // the middle of a 5.5 m bay, beyond the 7 m aisle
        for (let z = z0 + 1.35, k = 0; z < z1 - 1.3; z += 2.7, k++) {
          P(B(5.4, 0.02, 0.12), 0xf2f2ee, xc, S.Y + 0.15, z - 1.35);
          if (rng() < 0.62) {
            const t = types[Math.floor(rng() * types.length)], [wx, wz] = F.w(xc, z);
            (cars[t] ||= []).push({ x: wx, y: S.Y + 0.14, z: wz, yaw: S.yaw + (side < 0 ? Math.PI / 2 : -Math.PI / 2), color: ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)] });
            addBlocker(wx, wz, S.yaw + Math.PI / 2, 2.4, 1.0, S.Y + 1.7);
          }
        }
      }
      for (const [t, list] of Object.entries(cars)) g.add(roadCarFleet(t, list));
      // a sign at the way in
      const [sx, sz] = F.w(x1 + 1.2, 38);
      sign(g, 'RESIDENTS PARKING', '#1f3a5f', '#ffffff', 2.4, 0.7, sx, S.Y + 1.9, sz, S.yaw + Math.PI / 2);
      P(CY(0.05, 0.05, 1.6, 8), 0x8a8f96, x1 + 1.25, S.Y + 0.8, 38);
    }
    if (S.drive) {
      // a monument sign with the name at the corner, on the way in from Bandera Road
      P(B(6.0, 1.4, 0.8), 0xcfc6b4, 60, S.Y + 0.7, 88); P(B(6.4, 0.2, 1.0), 0xa89f8e, 60, S.Y + 1.5, 88);
      const [sx, sz] = F.w(60, 88.42); sign(g, S.name.toUpperCase(), '#2f4a5f', '#f4ead8', 5.4, 0.9, sx, S.Y + 0.85, sz, S.yaw, {});
      const [bx, bz] = F.w(60, 88); addBlocker(bx, bz, S.yaw, 3.2, 0.5, S.Y + 1.6);
      for (let k = -2; k <= 2; k++) P(new THREE.IcosahedronGeometry(0.35, 1), [0x5a6fd0, 0x3e6e32, 0x5a6fd0, 0x3e6e32, 0x5a6fd0][k + 2], 60 + k * 1.2, S.Y + 0.25, 89.1);   // bluebonnets
    }

    // ---- merge ----
    const sp = placed(Ps, S.yaw, S.x, 0, S.z); if (sp) solid.push(sp);
    const lp = placed(Ls, S.yaw, S.x, 0, S.z); if (lp) light.push(lp);
    if (solid.length) { const m = new THREE.Mesh(mergeColored(solid), PART_MAT); m.castShadow = true; m.receiveShadow = true; g.add(m); }
    if (glass.length) { const m = new THREE.Mesh(mergeColored(glass), GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; g.add(m); }
    if (light.length) g.add(new THREE.Mesh(mergeColored(light), LIGHT_MAT));
    if (people.length) { const m = new THREE.Mesh(mergeColored(people), PART_MAT); m.castShadow = true; g.add(m); }

    // ---- a few residents out walking (rigs, moved when the player is near) ----
    if (S.walk && S.walk.length > 1) {
      const pts = S.walk.map(([x, z]) => F.w(x, z));
      let len = 0; const segs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); segs.push({ a, c, L, s0: len }); len += L; }
      const n = Math.min(3, Math.max(1, Math.round(len / 90)));
      for (let i = 0; i < n; i++) {
        const look = LOOKS[(S.seed + i * 3) % LOOKS.length];
        const rig = makeRig(); dressRig(rig, { shirt: look[0], pants: look[1], skin: look[2], hair: look[3], shoes: 0x2b2b30, hatStyle: i === 1 ? 'cap' : 'none', hatColor: 0x1f3a5f, shortSleeve: true });
        rig.root.scale.setScalar(0.63 - (i === 2 ? 0.12 : 0));
        const h = new THREE.Group(); h.add(rig.root); h.visible = false; g.add(h);
        walkers.push({ rig, h, segs, len, s: (len * i) / n, v: 1.15 + 0.15 * i, dir: i % 2 ? -1 : 1, y: S.Y + 0.12, site: S });
      }
    }
    places.push({ name: `🏢 ${S.name}, ${S.city}`, x: F.w(0, S.half[1] + 3)[0], z: F.w(0, S.half[1] + 3)[1], kind: 'stop' });
  }

  // ------------------------------------------------------------------------------------------------ walk-in towers
  // rec: { b, A, yaw, x, z, Y0, f }. Parts go into ex (the building's own frame, y = 0 the lobby floor).
  function fitOut(rec, ex, people, rng) {
    const { b, A, yaw, Y0, f } = rec, w = b.w, d = b.d, LH = A.lobbyH;
    const S = (geo, color, x, y, z, o = {}) => ex.solid.push({ geo, color, x, y, z, ...o });
    const Gl = (geo, x, y, z, o = {}) => ex.glass.push({ geo, color: 0xbcd8e6, x, y, z, ...o });
    const Li = (geo, color, x, y, z, o = {}) => ex.light.push({ geo, color, x, y, z, ...o });
    const blk = (x, z, hx, hz, bot, top, ry = 0) => { const [wx, wz] = f.w(x, z); addBlocker(wx, wz, yaw + ry, hx, hz, Y0 + top, Number.isFinite(bot) ? Y0 + bot : -Infinity); };
    const room = (x0, z0, x1, z1, fy, ceil) => { const [wx, wz] = f.w((x0 + x1) / 2, (z0 + z1) / 2); addInterior(wx, wz, yaw, (x1 - x0) / 2, (z1 - z0) / 2, Y0 + fy, Y0 + ceil); };
    const sit = (look, x, y, z, face, s = false) => { const q = mergeParts(personParts({ shirt: look[0], pants: look[1], skin: look[2], hair: look[3] ?? 0x3a2a1c, long: !!look[4] }, s ? 'sit' : 'stand')); q.rotateY(face + yaw); const [wx, wz] = f.w(x, z); q.translate(wx, Y0 + y, wz); people.push(q); };
    const top = A.top;
    const fl = b.floors - 3, FY = LH + fl * APT_STOREY + 0.02;                   // the show apartment's floor
    // the balcony it opens onto: the builder's balcony nearest the middle on that floor
    let bal = null;
    for (let k = 0; k < A.bays && !bal; k++) for (const bb of [Math.floor(A.bays / 2) - k, Math.floor(A.bays / 2) + k]) { const q = A.balconyAt(1, bb, fl); if (q && !bal) bal = q; }
    const fw = 12.8, cx = bal ? Math.max(-w / 2 + 0.6 + fw / 2, Math.min(w / 2 - 0.6 - fw / 2, bal.x)) : 0;
    const zf = d / 2 - 0.35, zb = zf - 8.8, zc = zb - 2.4, x0 = cx - fw / 2, x1 = cx + fw / 2;

    // ---- the outer walls (the building is hollow): full height at the back and sides; at the front the lobby's glass
    //      with the doors, and above it the facade, open only at the show apartment's balcony door
    blk(0, -d / 2 + 0.2, w / 2, 0.25, -Infinity, top + 0.3);
    for (const s of [-1, 1]) blk(s * (w / 2 - 0.2), 0, 0.25, d / 2, -Infinity, top + 0.3);
    for (const s of [-1, 1]) blk(s * (w / 4 + 0.7), d / 2 - 0.15, w / 4 - 0.7, 0.2, -Infinity, LH);     // either side of the 2.8 m doorway
    blk(0, d / 2 - 0.15, w / 2, 0.2, LH, FY);
    if (bal) for (const [a, c] of [[-w / 2, bal.x - 0.8], [bal.x + 0.8, w / 2]]) blk((a + c) / 2, d / 2 - 0.15, (c - a) / 2, 0.2, FY, FY + 3.3);
    blk(0, d / 2 - 0.15, w / 2, 0.2, bal ? FY + 3.3 : FY, top + 0.3);

    // ---- the lobby ----
    S(B(w - 0.7, 0.06, d - 0.7), 0xe2dccf, 0, 0.03, 0);
    for (let x = -w / 2 + 2; x < w / 2 - 1; x += 2) S(B(0.02, 0.005, d - 0.8), 0xc8c0b0, x, 0.065, 0);    // stone joints
    Li(B(w - 0.7, 0.12, d - 0.7), 0xd8d2c4, 0, LH - 0.5, 0);   // (drawn lit: a dark lit-from-below ceiling read as olive green)
    for (let x = -w / 2 + 3; x < w / 2 - 2; x += 4) for (let z = -d / 2 + 3; z < d / 2 - 1; z += 4) Li(CY(0.3, 0.3, 0.05, 14), 0xfff0d0, x, LH - 0.58, z);
    room(-w / 2 + 0.45, -d / 2 + 0.45, w / 2 - 0.45, d / 2 - 0.3, 0.06, LH - 0.6);
    // the lift lobby at the back: a stone wall with two steel lift doors and a lit call button
    const lz = -d / 2 + 3.2;
    S(B(9, LH - 0.5, 0.4), 0xb8ab94, 0, (LH - 0.5) / 2, lz);
    for (const s of [-1, 1]) { S(B(1.3, 2.3, 0.06), 0xb9bdc2, s * 1.4, 1.15, lz + 0.23); S(B(0.02, 2.3, 0.07), 0x6e7278, s * 1.4, 1.15, lz + 0.24); S(B(1.6, 0.12, 0.08), 0x8a8f96, s * 1.4, 2.4, lz + 0.23); }
    Li(B(0.12, 0.2, 0.04), 0xffe6a0, 0, 1.2, lz + 0.24);
    blk(0, (-d / 2 + lz) / 2, 4.6, (lz + d / 2) / 2 + 0.25, -Infinity, LH);
    // the front desk, with the concierge
    const dx = -w / 4, dz = d / 2 - 6;
    S(B(3.6, 1.1, 0.8), 0x6b4a32, dx, 0.55, dz); S(B(3.8, 0.06, 0.95), 0xe8e4dc, dx, 1.12, dz); S(B(0.5, 0.36, 0.06), 0x15171a, dx + 0.9, 1.33, dz - 0.15);
    blk(dx, dz, 1.9, 0.5, -Infinity, 1.2);
    sit(LOOKS[0], dx, 0.06, dz - 1.0, 0);
    // the lounge: a rug, two sofas facing over a low table, a resident reading
    const ox = w / 4, oz = -1;
    S(B(6, 0.02, 4.4), 0x8a5a4a, ox, 0.075, oz);
    for (const s of [-1, 1]) { S(B(2.6, 0.45, 0.9), 0x5a6a7a, ox, 0.28, oz + s * 1.6); S(B(2.6, 0.55, 0.22), 0x4a5a6a, ox, 0.6, oz + s * 2.0); blk(ox, oz + s * 1.7, 1.3, 0.55, -Infinity, 0.9); }
    S(B(1.6, 0.4, 0.8), 0x6b4a32, ox, 0.22, oz); blk(ox, oz, 0.8, 0.4, -Infinity, 0.5);
    sit(LOOKS[4], ox - 0.6, 0.05, oz - 1.55, 0, true);
    S(B(0.25, 0.32, 0.04), 0xf4f4f0, ox - 0.6, 0.98, oz - 1.05, { rx: -0.6 });
    // a Formula 1 show car on a lit plinth by the west wall (Michael's ask, 10 Dec 2026): length along x, nose to the lift
    let show = null;
    if (b.showCar) {
      const team = TEAMS.find((t) => t.name === b.showCar) || TEAMS[0];
      const sx = -9.2, sz = -3.6, PH = 0.28;
      S(B(6.6, PH, 3.0), 0x1d2228, sx, PH / 2, sz); S(B(6.7, 0.03, 3.1), team.c[0], sx, PH - 0.01, sz);      // plinth with a team-blue edge
      S(B(6.3, 0.012, 2.7), 0x2b3038, sx, PH + 0.006, sz);
      for (const [ddx, ddz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1]]) {                               // brass posts and red ropes
        S(CY(0.04, 0.05, 0.95, 12), 0xc9a352, sx + ddx * 3.7, 0.48, sz + ddz * 2.0); S(CY(0.16, 0.18, 0.04, 16), 0xc9a352, sx + ddx * 3.7, 0.02, sz + ddz * 2.0);
      }
      for (const [x0r, z0r, x1r, z1r] of [[-3.7, 2.0, 0, 2.0], [0, 2.0, 3.7, 2.0], [-3.7, -2.0, 3.7, -2.0], [-3.7, -2.0, -3.7, 2.0], [3.7, -2.0, 3.7, 2.0]]) {
        const L = Math.hypot(x1r - x0r, z1r - z0r); S(B(L, 0.035, 0.035), 0xa0141e, sx + (x0r + x1r) / 2, 0.84, sz + (z0r + z1r) / 2, { ry: Math.atan2(-(z1r - z0r), x1r - x0r) });
      }
      for (const ddx of [-2.2, 0, 2.2]) Li(CY(0.2, 0.2, 0.05, 16), 0xfff6e0, sx + ddx, LH - 0.58, sz);         // spotlights over it
      const car = buildF1Car({ base: team.c[0], accent: team.c[1], style: team.style, helmet: team.helmet, number: team.drivers[0][2], wheels: 'fixed' });
      car.rotation.y = Math.PI / 2; car.position.set(sx, PH, sz); A.group.add(car);
      sign(A.group, team.name.toUpperCase() + ' ' + team.car, '#' + team.c[0].toString(16).padStart(6, '0'), '#ffffff', 1.9, 0.42, sx + 2.4, 0.5, sz + 2.15, 0, { lit: true, sub: 'FORMULA 1 SHOW CAR' });   // (low, under the rope, so it does not hide the car)
      blk(sx, sz, 3.75, 2.05, -Infinity, 1.0);
      show = { at: f.w(sx, sz + 2.6), team };
    }
    // the mailboxes on the west wall and the parcel lockers on the east wall
    for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) S(B(0.06, 0.32, 0.42), c % 2 ? 0xc9a352 : 0xb89242, -w / 2 + 0.42, 0.45 + r * 0.36, -2.3 + c * 0.46);
    blk(-w / 2 + 0.5, 0, 0.2, 2.5, -Infinity, 2.6);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) S(B(0.08, 0.5, 0.62), [0x2f6a5f, 0x3a3d42][(r + c) % 2], w / 2 - 0.44, 0.35 + r * 0.55, -1.4 + c * 0.7);
    Li(B(0.04, 0.3, 0.5), 0x9ad8ff, w / 2 - 0.4, 1.3, 2.3);
    blk(w / 2 - 0.5, 0, 0.25, 1.9, -Infinity, 2.6);
    // tall plants, a painting
    for (const [x, z] of [[-w / 2 + 1.2, d / 2 - 1.2], [w / 2 - 1.2, d / 2 - 1.2], [-4.8, lz + 0.8], [4.8, lz + 0.8]]) { S(CY(0.32, 0.25, 0.6, 14), 0x8a8478, x, 0.3, z); S(new THREE.IcosahedronGeometry(0.6, 1), 0x3f6f3a, x, 1.3, z, { sy: 1.6 }); blk(x, z, 0.35, 0.35, -Infinity, 1.4); }
    S(B(3.2, 1.8, 0.05), [0xd98c3a, 0x2d5fa8, 0x7a3fb0][b.floors % 3], 0, 2.6, lz + 0.23 + 0.0001 - 0.0001 + 0.02, {}); S(B(3.4, 2.0, 0.03), 0x2b2e33, 0, 2.6, lz + 0.21);

    // ---- the show apartment: floor, ceiling, walls with windows, a balcony door ----
    S(B(fw, 0.08, zf - zc), 0xa87a4c, cx, FY - 0.04, (zf + zc) / 2);                                   // oak floor
    for (let x = x0 + 0.18; x < x1; x += 0.18 * 4) S(B(0.01, 0.004, zf - zc), 0x8a6238, x, FY + 0.002, (zf + zc) / 2);
    Li(B(fw, 0.1, zf - zc), 0xdcd8d0, cx, FY + 2.85, (zf + zc) / 2);                                    // ceiling
    for (const [x, z] of [[cx - 3.6, zf - 2.5], [cx - 3.6, zb + 2.5], [cx - 0.2, zf - 4.4], [cx + 4.3, zf - 2.5], [cx + 4.3, zb + 2.5], [cx, zc + 1.2]]) Li(CY(0.22, 0.22, 0.05, 16), 0xfff4dc, x, FY + 2.78, z);
    room(x0, zc, x1, zf, FY, FY + 2.8);
    const wallH = 2.8;
    const wallRun = (ax, az, bx2, bz2, ops = [], color = 0xf2efe8) => {
      // a straight wall with openings { c, w, y0, y1 } along it (c from a), plus blockers either side of door openings
      const L = Math.hypot(bx2 - ax, bz2 - az), ux = (bx2 - ax) / L, uz = (bz2 - az) / L, ry = Math.atan2(-uz, ux);
      const pts = ops.slice().sort((p, q) => p.c - q.c);
      let u = 0;
      const pier = (u0, u1, y0, y1) => { if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return; const m = (u0 + u1) / 2; S(B(u1 - u0, y1 - y0, 0.14), color, ax + ux * m, FY + (y0 + y1) / 2, az + uz * m, { ry }); };
      for (const p of pts) { pier(u, p.c - p.w / 2, 0, wallH); pier(p.c - p.w / 2, p.c + p.w / 2, 0, p.y0); pier(p.c - p.w / 2, p.c + p.w / 2, p.y1, wallH); u = p.c + p.w / 2; }
      pier(u, L, 0, wallH);
      // blockers: solid lengths between doors (windows block too)
      let a = 0;
      for (const p of [...pts.filter((q) => q.door), { c: L + 1, w: 0 }]) { const e = Math.min(L, p.c - p.w / 2); if (e - a > 0.05) { const m = (a + e) / 2; blk(ax + ux * m, az + uz * m, (e - a) / 2, 0.12, FY - 0.3, FY + wallH, ry); } a = p.c + p.w / 2; }
    };
    // the front: windows in every bay but the balcony's, which has a glass door
    const fOps = [];
    for (let k = 0; k < 4; k++) {
      const xc = x0 + 1.6 + k * 3.2;
      if (bal && Math.abs(xc - bal.x) < 1.0) fOps.push({ c: xc - x0, w: 1.6, y0: 0, y1: 2.35, door: true });
      else fOps.push({ c: xc - x0, w: 2.2, y0: 0.55, y1: 2.45 });
    }
    wallRun(x0, zf, x1, zf, fOps, 0xf2efe8);
    for (const p of fOps) { if (p.door) { Gl(B(0.75, 2.3, 0.03), x0 + p.c + 0.42, FY + 1.17, zf + 0.03); S(B(0.06, 2.35, 0.08), 0x2b2e33, x0 + p.c - 0.8, FY + 1.17, zf); S(B(0.06, 2.35, 0.08), 0x2b2e33, x0 + p.c + 0.8, FY + 1.17, zf); } else { Gl(B(p.w, p.y1 - p.y0, 0.03), x0 + p.c, FY + (p.y0 + p.y1) / 2, zf); S(B(p.w + 0.1, 0.05, 0.3), 0xe8e4dc, x0 + p.c, FY + p.y0 - 0.02, zf - 0.08); for (const s of [-1, 1]) S(B(0.35, p.y1 - p.y0 + 0.2, 0.06), [0xc9a27a, 0x8fb3c4, 0xd98c8c][b.floors % 3], x0 + p.c + s * (p.w / 2 + 0.1), FY + (p.y0 + p.y1) / 2, zf - 0.12); } }
    wallRun(x0, zc, x0, zf); wallRun(x1, zc, x1, zf);
    wallRun(x0, zb, x1, zb, [{ c: 3.2, w: 1.05, y0: 0, y1: 2.15, door: true }]);                      // the front door from the landing
    wallRun(x0, zc, x1, zc, [{ c: fw / 2, w: 1.4, y0: 0, y1: 2.2 }]);                                  // the lift wall (the doors are drawn)
    S(B(1.3, 2.2, 0.06), 0xb9bdc2, cx, FY + 1.1, zc + 0.09); S(B(0.02, 2.2, 0.07), 0x6e7278, cx, FY + 1.1, zc + 0.1);
    blk(cx, zc, 0.8, 0.12, FY - 0.3, FY + wallH);
    S(B(0.9, 2.1, 0.06), 0x6b4a32, x0 + 3.2 - 0.48, FY + 1.05, zb - 0.06, { ry: 0.0 });                // the flat's door, open
    S(B(0.5, 0.3, 0.02), 0xc9a352, x0 + 3.2, FY + 1.6, zb - 0.09);
    // the bedroom wall (a door at the back end)
    const xb = cx + 2.2;
    wallRun(xb, zb, xb, zf, [{ c: 1.2, w: 1.0, y0: 0, y1: 2.15, door: true }]);
    // furniture: the kitchen along the back wall, an island, the dining table, the sofa and TV, the bed
    S(B(5.0, 0.9, 0.62), 0xf4f4f0, x0 + 3.1, FY + 0.45, zb + 0.33); S(B(5.1, 0.05, 0.66), 0x2b2d31, x0 + 3.1, FY + 0.92, zb + 0.33);
    S(B(5.0, 0.7, 0.35), 0xf4f4f0, x0 + 3.1, FY + 1.95, zb + 0.2); S(B(0.9, 2.1, 0.7), 0xc9ccd0, x0 + 0.5, FY + 1.05, zb + 0.38);
    blk(x0 + 3.0, zb + 0.4, 2.6, 0.35, FY - 0.3, FY + 2);
    S(B(2.2, 0.92, 0.9), 0x2f4a5f, x0 + 3.6, FY + 0.46, zb + 2.3); S(B(2.3, 0.05, 1.0), 0xe8e4dc, x0 + 3.6, FY + 0.94, zb + 2.3);
    for (const s of [-1, 1]) S(CY(0.2, 0.18, 0.04, 12), 0x2b2d31, x0 + 3.6 + s * 0.7, FY + 0.75, zb + 3.1);
    blk(x0 + 3.6, zb + 2.3, 1.15, 0.5, FY - 0.3, FY + 1);
    S(B(1.8, 0.05, 0.95), 0x8a5a32, x0 + 1.6, FY + 0.76, zb + 4.8); for (const s of [-1, 1]) for (const t of [-1, 1]) S(B(0.05, 0.74, 0.05), 0x6b4a32, x0 + 1.6 + s * 0.8, FY + 0.37, zb + 4.8 + t * 0.4);
    for (const [ddx, ddz, ry] of [[-0.5, -0.75, 0], [0.5, -0.75, 0], [-0.5, 0.75, Math.PI], [0.5, 0.75, Math.PI]]) { S(B(0.45, 0.05, 0.45), 0x2b2e33, x0 + 1.6 + ddx, FY + 0.46, zb + 4.8 + ddz); S(B(0.45, 0.45, 0.05), 0x2b2e33, x0 + 1.6 + ddx, FY + 0.7, zb + 4.8 + ddz + (ry ? 0.2 : -0.2)); }
    blk(x0 + 1.6, zb + 4.8, 0.95, 0.85, FY - 0.3, FY + 0.8);
    S(new THREE.IcosahedronGeometry(0.18, 1), 0xd0202e, x0 + 1.6, FY + 0.88, zb + 4.8);                 // a bowl of apples
    // the sitting area by the windows: sofa facing the TV on the west wall
    S(B(3.0, 0.02, 2.4), 0xd8c8a8, x0 + 2.2, FY + 0.01, zf - 2.0);
    S(B(0.9, 0.45, 2.4), 0x5a6a7a, x0 + 3.3, FY + 0.28, zf - 2.0); S(B(0.22, 0.55, 2.4), 0x4a5a6a, x0 + 3.7, FY + 0.6, zf - 2.0);
    blk(x0 + 3.35, zf - 2.0, 0.5, 1.2, FY - 0.3, FY + 0.9);
    S(B(0.6, 0.35, 1.0), 0x6b4a32, x0 + 2.0, FY + 0.18, zf - 2.0);
    S(B(0.06, 0.95, 1.65), 0x15171a, x0 + 0.12, FY + 1.35, zf - 2.0); Li(B(0.01, 0.85, 1.55), 0x3a6ea8, x0 + 0.16, FY + 1.35, zf - 2.0);
    S(B(0.45, 0.5, 1.8), 0x6b4a32, x0 + 0.3, FY + 0.25, zf - 2.0);
    // the bedroom: a queen bed against the east wall, two night tables, a wardrobe
    const bx = x1 - 1.15, bz = zf - 3.2;
    S(B(2.1, 0.45, 1.7), 0xf4f1ea, bx, FY + 0.3, bz); S(B(0.1, 1.1, 1.8), 0x6b4a32, x1 - 0.12, FY + 0.6, bz); S(B(1.4, 0.06, 1.72), 0x2f6a5f, bx - 0.3, FY + 0.55, bz);
    for (const s of [-1, 1]) { S(B(0.45, 0.14, 0.6), 0xffffff, x1 - 0.5, FY + 0.6, bz + s * 0.42); S(B(0.45, 0.5, 0.45), 0x6b4a32, x1 - 0.3, FY + 0.25, bz + s * 1.2); Li(CY(0.12, 0.16, 0.22, 12), 0xffe6b0, x1 - 0.3, FY + 0.65, bz + s * 1.2); }
    blk(bx, bz, 1.1, 0.9, FY - 0.3, FY + 0.7);
    S(B(0.62, 2.2, 1.8), 0xe8e4dc, x1 - 0.35, FY + 1.1, zb + 2.6); blk(x1 - 0.35, zb + 2.6, 0.32, 0.9, FY - 0.3, FY + 2.2);
    // pictures and plants
    S(B(1.4, 0.9, 0.04), 0xd98c3a, x0 + 3.1, FY + 1.6, zb + 0.1 + 0.001); S(CY(0.25, 0.2, 0.5, 12), 0x8a8478, x1 - 2.2 - 0.6, FY + 0.25, zf - 0.5); S(new THREE.IcosahedronGeometry(0.45, 1), 0x3f6f3a, x1 - 2.8, FY + 0.9, zf - 0.5, { sy: 1.4 });
    // the landing outside the door
    S(B(fw, 0.02, 2.3), 0x6a3a3a, cx, FY + 0.01, (zb + zc) / 2);
    // the balcony: walk out (a floor) with its rails (blockers)
    if (bal) {
      const [wx, wz] = f.w(bal.x, bal.z); addWalkable(wx, wz, yaw, bal.w / 2 - 0.08, 0.74, Y0 + FY);
      blk(bal.x, d / 2 + 1.58, bal.w / 2, 0.06, FY - 0.3, FY + 1.1);
      for (const s of [-1, 1]) blk(bal.x + s * (bal.w / 2 - 0.02), d / 2 + 0.8, 0.06, 0.8, FY - 0.3, FY + 1.1);
    }
    // ---- the roof garden: a floor, the parapet as a rail, the lift hut ----
    { const [wx, wz] = f.w(0, 0); addWalkable(wx, wz, yaw, w / 2 - 0.3, d / 2 - 0.3, Y0 + top); }
    blk(0, d / 2 - 0.05, w / 2, 0.2, top - 0.3, top + 1.1); blk(0, -d / 2 + 0.05, w / 2, 0.2, top - 0.3, top + 1.1);
    for (const s of [-1, 1]) blk(s * (w / 2 - 0.05), 0, 0.2, d / 2, top - 0.3, top + 1.1);
    const ow = Math.min(9, w * 0.32), od = Math.min(6, d * 0.4), hz = -d / 2 + od / 2 + 1.5;
    blk(0, hz, ow / 2, od / 2, top - 0.3, top + 3.6);
    S(B(1.3, 2.2, 0.06), 0xb9bdc2, 0, top + 1.1, hz + od / 2 + 0.04);
    for (let i = 0; i < Math.max(2, Math.round(w / 9)); i++) { const n = Math.max(2, Math.round(w / 9)); blk(-w / 2 + 3 + (w - 6) * (i + 0.5) / n, -d / 2 + 1.6 + (i % 2) * 1.2, 0.8, 0.6, top - 0.3, top + 1.1); }
    for (const s of [-1, 1]) blk(s * (w / 2 - 1.2), d / 2 - 4.5 - 1, 0.45, d * 0.25, top - 0.3, top + 0.8);
    sit(LOOKS[6], 1.5, top + 0.05, d / 2 - 5.5 - 1.5, 0, true);
    // the stops
    const levelY = { lobby: Y0 + 0.07, flat: Y0 + FY, roof: Y0 + top };
    const spots = { lobby: f.w(0, lz + 1.4), flat: f.w(cx, zc + 1.0), roof: f.w(0, hz + od / 2 + 1.2) };
    const W = { rec, levelY, spots, fl, floorNo: fl + 2, bal, site: null, desk: f.w(dx, dz + 1.2), lounge: f.w(ox, oz), bed: f.w(bx - 1.3, bz), lockers: f.w(w / 2 - 1.3, 0), mail: f.w(-w / 2 + 1.3, 0), show, balcony: bal ? f.w(bal.x, d / 2 + 0.6) : null };
    return W;
  }

  // ------------------------------------------------------------------------------------------------ the lift and E
  let liftEl = null, liftKeys = null;
  function closeLift() { if (liftEl) { liftEl.remove(); liftEl = null; } if (liftKeys) { window.removeEventListener('keydown', liftKeys, true); liftKeys = null; } }
  function goFloor(W, to, ctx) {
    closeLift();
    if (typeof W === 'string') W = sites[W] && sites[W].walkIns[0];
    if (!W) return false;
    const moveTo = (ctx && ctx.moveTo) || env.moveTo; if (!moveTo) return false;
    const [x, z] = W.spots[to];
    moveTo(x, W.levelY[to] + 0.05, z);
    const b = W.rec.b;
    say(to === 'flat' ? `🛗 Ding! Floor ${W.floorNo}. The show apartment is open: walk in, and out onto the balcony. You are ${Math.round(W.levelY.flat - W.rec.Y0)} m up!` : to === 'roof' ? `🛗 Ding! The roof garden of ${b.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}.` : '🛗 Ding! The lobby.', 5500);
    return true;
  }
  function openLift(W, from, ctx) {
    closeLift();
    const stops = [['lobby', 'Lobby', 'Front desk, mailboxes, the lounge'], ['flat', `Floor ${W.floorNo}`, 'The show apartment (open house)'], ['roof', 'Roof garden', 'Benches, planters and the view']];
    liftEl = document.createElement('div');
    liftEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10002;background:#1f262e;border:2px solid #9ab8d0;border-radius:16px;padding:16px 18px;color:#eef3f7;font:15px sans-serif;min-width:300px;box-shadow:0 10px 40px #000a';
    liftEl.innerHTML = `<div style="font:700 17px sans-serif;color:#9ab8d0;margin-bottom:10px">🛗 ${W.rec.b.name}</div>${stops.map(([k, n, sub], i) => `<button type="button" data-k="${k}" style="display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px;border-radius:10px;border:1px solid ${k === from ? '#555' : '#9ab8d0'};background:${k === from ? '#2a323a' : '#2f3c48'};color:#eef3f7;font:15px sans-serif;cursor:pointer"><b>${i + 1} · ${n}</b><br><span style="color:#b8c8d6;font-size:13px">${sub}${k === from ? ' (you are here)' : ''}</span></button>`).join('')}<div style="color:#8a9aa8;font-size:12px;margin-top:8px">Press 1, 2 or 3, or Esc to stay.</div>`;
    document.body.appendChild(liftEl);
    liftEl.querySelectorAll('button').forEach((el) => el.addEventListener('click', () => { const k = el.dataset.k; if (k === from) closeLift(); else goFloor(W, k, ctx); }));
    liftKeys = (e) => {
      if (e.key === 'Escape') closeLift();
      else if (e.key === '1' || e.key === '2' || e.key === '3') { const k = stops[+e.key - 1][0]; if (k === from) closeLift(); else goFloor(W, k, ctx); }
      else return;
      e.stopPropagation(); e.preventDefault();
    };
    window.addEventListener('keydown', liftKeys, true);
  }
  const hour = () => (env.clockHour ? (env.clockHour() % 1) * 24 : 12);
  for (const site of Object.values(sites)) for (const W of site.walkIns) {
    W.site = site;
    const b = W.rec.b, S = site.S, title = b.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    const A = (where, y, r, label, use) => amenities.push({ x: where[0], z: where[1], y, r, label, use, site: S.id });
    A(W.spots.lobby, W.levelY.lobby, 2.4, '🛗 Press E — the lift', (ctx) => openLift(W, 'lobby', ctx));
    A(W.spots.flat, W.levelY.flat, 2.0, '🛗 Press E — the lift', (ctx) => openLift(W, 'flat', ctx));
    A(W.spots.roof, W.levelY.roof, 2.2, '🛗 Press E — the lift', (ctx) => openLift(W, 'roof', ctx));
    A(W.desk, W.levelY.lobby, 2.4, '🛎️ Press E — the front desk', () => say(`🛎️ "Welcome to ${title}! ${b.floors} floors of homes, ${b.floors * Math.max(2, Math.round(b.w / 7))} apartments. The show apartment on floor ${W.floorNo} is open today: take the lift behind you. The roof garden is open to everyone."`, 8000));
    A(W.mail, W.levelY.lobby, 2.0, '📬 Press E — the mailboxes', () => say('📬 Sixty little brass doors, one for every home on this side of the building. The mail carrier comes at 11 every morning.', 6000));
    A(W.lockers, W.levelY.lobby, 2.0, '📦 Press E — the parcel lockers', () => say('📦 The parcel lockers: when a delivery van brings a box for someone who lives here, it goes in a locker and the app sends them the code.', 6500));
    if (W.show) A(W.show.at, W.levelY.lobby, 2.4, `🏎️ Press E — the ${W.show.team.name} show car`, () => say(`🏎️ The ${W.show.team.name} ${W.show.team.car}, the real-size Formula 1 car of ${W.show.team.drivers.map((d) => d[0]).join(' and ')}, on loan to ${title} for race season. Look, don't touch!`, 7000));
    A(W.lounge, W.levelY.lobby, 2.6, '🛋️ Press E — the lounge', () => say('🛋️ The lobby lounge: comfy sofas, the morning paper and a neighbour who says hello.', 5000));
    A(W.bed, W.levelY.flat, 1.8, '🛏️ Press E — rest a while', () => {
      const h = hour(), hrs = (7 - h + 24) % 24;
      if (hrs < 0.25 || hrs > 16) { say('🛏️ The show bed is very comfy, but it is daytime! Look out of the window instead.', 4500); return; }
      if (env.sleep) env.sleep(hrs);
      say(`🛏️ A good night's sleep high over ${S.city}… ☀️ 7:00 AM. The city is waking up below.`, 6500);
    });
    if (W.balcony) A(W.balcony, W.levelY.flat, 1.6, '🌆 Press E — the view', () => say(`🌆 ${S.city} from floor ${W.floorNo} of ${title}. ${S.city === 'Austin' ? 'Downtown and the Capitol are just across the railroad.' : S.city === 'Houston' ? 'Galveston Bay one way, the downtown towers the other.' : 'The Alamo, the Hyatt and the Tower of the Americas are all right below you.'}`, 7000));
  }

  // ------------------------------------------------------------------------------------------------ every frame
  const _seen = new Set();
  function update(dt, px, py, pz) {
    for (const k of walkers) {
      const near = Math.hypot(px - k.segs[0].a[0], pz - k.segs[0].a[1]) < 320;
      k.h.visible = near;
      if (!near) continue;
      k.s = (k.s + k.dir * k.v * dt + k.len) % k.len;
      let sg = k.segs[0]; for (const q of k.segs) if (k.s >= q.s0) sg = q;
      const t = (k.s - sg.s0) / sg.L, x = sg.a[0] + (sg.c[0] - sg.a[0]) * t, z = sg.a[1] + (sg.c[1] - sg.a[1]) * t;
      k.h.position.set(x, k.y, z);
      k.h.rotation.y = Math.atan2((sg.c[0] - sg.a[0]) * k.dir, (sg.c[1] - sg.a[1]) * k.dir);
      animateHuman(k.rig, { speed: k.v }, dt);
    }
    void _seen;
  }
  function near(x, z) {
    const out = [];
    for (const a of amenities) if (Math.abs(a.x - x) < 40 && Math.abs(a.z - z) < 40) out.push(a);
    return out;
  }
  // everything solid we put down, as world rectangles (for the overlap check)
  function checkClear() {
    const bad = [];
    for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) {
      const a = foot[i], b = foot[j];
      if (a[1] < b[3] && a[3] > b[1] && a[2] < b[4] && a[4] > b[2]) bad.push(a[0] + ' / ' + b[0]);
    }
    return bad;
  }
  function state() {
    return Object.fromEntries(Object.entries(sites).map(([k, s]) => [k, { name: s.S.name, buildings: s.buildings.map((r) => ({ key: r.b.key, floors: r.b.floors, x: +r.x.toFixed(1), z: +r.z.toFixed(1), top: +(r.Y0 + r.A.top).toFixed(1) })), walkIn: s.walkIns.map((W) => ({ floor: W.floorNo, levelY: W.levelY, spots: W.spots })) }]));
  }
  return { root, sites, places, addresses: addresses.filter((a) => String(a.id).startsWith('apt_')), amenities, update, near, goFloor, openLift, closeLift, checkClear, state, foot, walkers, env };
}
