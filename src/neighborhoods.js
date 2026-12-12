// neighborhoods.js — neighbourhoods of family houses (the owner, 9 Dec 2026: "I would like neighborhoods in Aspen, Vegas
// and one town of your choice.")
//
//   Guadalupe Hills   New Braunfels, east of town on the flat river valley (the third town: Texas Hill Country, and the
//                     real New Braunfels has grown just this kind of neighbourhood): brick ranches, farmhouses, bungalows
//   Aspen Meadows     Aspen, the meadow south of town: log cabins, mountain farmhouses, modern glass houses, aspens
//   Desert Rose       Las Vegas, on the desert south of the Strip: stucco ranches and flat-roofed modern houses in sand and
//                     terracotta, gravel yards and palms
// Each is one level pad (route.js FIELD_LEVELS nb_homes / aspen_homes / vegas_homes) laid out as a loop: two streets 87.6 m
// apart joined at both ends, houses on 36 m lots on both sides of both streets (22 houses), a playground in one lot, a way
// in with the neighbourhood's sign. Streets have kerbs, sidewalks, a grass verge with street trees, lamps, stop signs and
// street names. The houses are the Tool and Lumber's own designs (gfx/house.js planHouse), finished and furnished, with
// driveways, mailboxes, a car in the drive; some with a pool, a picket fence, flower beds. You can walk into them.
// Residents: people on their front steps and in their yards, kids at the playground, neighbours walking the sidewalks
// (one with her golden retriever).
//
// The houses are built when you come within 800 m (one a frame) and let go past 1100 m; the streets, trees, cars and
// people are always there. Walls, floors and fences are registered the first time a neighbourhood is built
// (buildAll() for tools). Every front door goes on the town's list of addresses (globalThis.__tcnmAddresses).
//
// Test hook: TCNM.neighborhoodsFx (hoods, places, addresses, buildAll(), state(), checkClear()).
import * as THREE from 'three';
import { planHouse, partShows, designById } from './gfx/house.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { roadCarFleet, ROADCAR_COLORS } from './gfx/roadcar.js';
import { broadleafGeometry, broadleafGeometryLow, palmGeometry, pineGeometry, pineGeometryLow, treeField } from './gfx/trees.js';
import { aspenGeometry, aspenGeometryLow } from './gfx/alpine.js';
import { animalParts } from './gfx/animals.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { addLamp } from './gfx/nightlights.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, meshHeightAt, addBlocker, addInterior, addWalkable } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

// ------------------------------------------------------------------------------------------------ the layout
export const LOT = 36;                         // a lot: 36 m along the street, 36 m deep (gfx/house.js LOT_HALF 18)
const ROW_N = 6;                               // lots in a row
const ST_HALF = 4.5, WALK0 = 4.5, WALK1 = 6.3, VERGE = 7.8;   // from a street's centre line: asphalt, sidewalk, grass verge
const SZ = LOT + VERGE;                        // the two streets' centre lines: z = +-43.8
const SX = ROW_N * LOT / 2 + VERGE;            // the cross streets': x = +-115.8
// the four rows of lots: z of their middles, and which way their fronts face (+1: toward +z)
const ROWS = [
  { key: 'n', z: SZ + VERGE + LOT / 2, face: -1, street: 0 },     // north of the north street, facing it
  { key: 'ni', z: LOT / 2, face: 1, street: 0 },                  // between the streets, facing the north street
  { key: 'si', z: -LOT / 2, face: -1, street: 1 },                // between the streets, facing the south street
  { key: 's', z: -(SZ + VERGE + LOT / 2), face: 1, street: 1 },   // south of the south street
];
const lotX = (i) => (i - (ROW_N - 1) / 2) * LOT;

export const HOODS = [
  {
    id: 'nb', town: 'New Braunfels', name: 'Guadalupe Hills', x: 1130, z: 870, Y: 5.0, seed: 4101, park: ['ni', 2],
    streets: ['Comal Way', 'Sunset Ridge Drive', 'Cypress Bend', 'River Oaks Lane'],
    designs: ['ranch', 'farmhouse', 'craftsman', 'ranch', 'colonial', 'modern', 'victorian', 'farmhouse'],
    walls: [0xa5543a, 0xe9d8a6, 0xf4f4f0, 0x7d8f6a, 0xc9a27a, 0x8fb3c4, 0xb8643e, 0xf2e6c8],
    roofs: [0x4a4744, 0x3a3d42, 0x5a4a3e, 0x2b2d31, 0x6e6a62],
    trim: [0xffffff, 0xf2efe6, 0x1c1d20], doors: [0xa0303a, 0x7a2e1e, 0x1f3a5f, 0x2f6a5f, 0xb8864f],
    tree: 'oak', ground: 'lawn', lawn: 0x6f9a48, sign: ['#3a2a1c', '#f2e6c8'], stone: 0xd8c8a0,
  },
  {
    id: 'aspen', town: 'Aspen', name: 'Aspen Meadows', x: -1500, z: 1900, Y: 72, seed: 4102, park: ['si', 3],
    streets: ['Snowberry Lane', 'Silver Queen Drive', 'Elk Run', 'Maroon Bells Way'],
    designs: ['cabin', 'farmhouse', 'modern', 'craftsman', 'cabin', 'colonial', 'farmhouse', 'modern'],
    walls: [0xa8743e, 0x6e4a2f, 0x2f4a3a, 0x3a4a5f, 0xf4f4f0, 0x8a5a32, 0x9aa0a6, 0x2b2d31],
    roofs: [0x2b2d31, 0x2f4a3a, 0x4f4a3e, 0x3a4a5f, 0x7a3a2a],
    trim: [0xf2efe6, 0x1c1d20, 0x6e4a2f], doors: [0xa0303a, 0x2f6a5f, 0x6e2e1e, 0xf2c12e, 0x1f3a5f],
    tree: 'aspen', ground: 'lawn', lawn: 0x7aa05a, sign: ['#2f4a3a', '#f4ead8'], stone: 0x9aa0a6,
  },
  {
    id: 'vegas', town: 'Las Vegas', name: 'Desert Rose', x: -10660, z: 1300, Y: 46.5, seed: 4103, park: ['ni', 3],
    streets: ['Desert Willow Drive', 'Red Rock Loop', 'Joshua Way', 'Sunrise Mesa Lane'],
    designs: ['ranch', 'modern', 'ranch', 'modern', 'farmhouse', 'ranch'],
    walls: [0xe2c9a0, 0xd9a877, 0xf4f0e6, 0xc9825a, 0xe8d8c0, 0xb89a72, 0xf2e2c8],
    roofs: [0x9a4a2a, 0xb05a34, 0xb8a07a, 0x8a3a24, 0x9aa0a6],
    trim: [0xffffff, 0x6e4a2f, 0x2b2d31], doors: [0x6e4a2f, 0x2f6a5f, 0xa0303a, 0x1f3a5f, 0xc9a27a],
    tree: 'palm', ground: 'gravel', lawn: 0xc9b48e, sign: ['#7a3a2a', '#f8ecd4'], stone: 0xd9b88a,
  },
];

const TINT = { asphalt: 0x585b61, paving: 0xcfcac0, lawn: 0x6f9a48, gravel: 0xc9b48e };
const gy = (x, z) => Math.max(heightAt(x, z), meshHeightAt(x, z));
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
const LOOKS = [
  [0x2d5fa8, 0x23324a, 0xf0c8a0, 0x3a2a1c], [0xd0202e, 0x2b2d31, 0xe0b184, 0x1a1a1e, 1], [0xf2c12e, 0x3a4a5f, 0xc68a5a, 0x1a1a1e],
  [0x2f6a5f, 0xd9d2c0, 0x8d5a3b, 0x1a1a1e, 1], [0xf4f4f0, 0x1f3a5f, 0xf0c8a0, 0xd8b36a, 1], [0x7a3fb0, 0x2b2d31, 0xe0b184, 0x6b3a1e],
  [0xff7a00, 0x3a3d42, 0xc68a5a, 0x1a1a1e], [0x8fb3c4, 0x5a4a3e, 0xf0c8a0, 0x6b3a1e, 1], [0x3e6e32, 0xc9a27a, 0x8d5a3b, 0x1a1a1e],
  [0xff6fb5, 0x2b2d31, 0xf0c8a0, 0xd8b36a, 1], [0x5a6fd0, 0x3a3d42, 0xe0b184, 0x3a2a1c],
];

export function createNeighborhoods(scene, env = {}) {
  const root = new THREE.Group(); root.name = 'neighborhoods'; scene.add(root);
  const addresses = (globalThis.__tcnmAddresses ||= []);
  const hoods = [], places = [], walkers = [], foot = [];

  for (const H of HOODS) {
    const rng = mulberry32(H.seed), Y = H.Y;
    const g = new THREE.Group(); g.name = 'hood:' + H.id; root.add(g);
    const W = (lx, lz) => [H.x + lx, H.z + lz];                  // (every neighbourhood is laid out square to the map)
    const hood = { H, g, houses: [], built: false, registered: false, queue: [], dyn: new THREE.Group() };
    g.add(hood.dyn);
    hoods.push(hood);
    const P = [], L = [], people = [], kidsList = [];
    const part = (geo, color, lx, y, lz, o = {}) => P.push({ geo, color, x: H.x + lx, y, z: H.z + lz, ...o });
    const person = (look, lx, lz, y, face, pose = 'stand', scale = 1) => {
      const q = mergeParts(personParts({ shirt: look[0], pants: look[1], skin: look[2], hair: look[3] ?? 0x3a2a1c, long: !!look[4] }, pose));
      if (scale !== 1) q.scale(scale, scale, scale);
      q.rotateY(face); q.translate(H.x + lx, y, H.z + lz); people.push(q);
    };
    const blk = (lx, lz, hx, hz, top, yaw = 0) => addBlocker(H.x + lx, H.z + lz, yaw, hx, hz, top);

    // ---- the ground: yards everywhere, then the streets and sidewalks ----
    g.add(patch(H.x - 126, H.z - 90, H.x + 126, H.z + 90, H.ground, 0.05, H.lawn));
    for (const s of [-1, 1]) g.add(patch(H.x - SX - ST_HALF, H.z + s * SZ - ST_HALF, H.x + SX + ST_HALF, H.z + s * SZ + ST_HALF, 'asphalt', 0.13));
    for (const s of [-1, 1]) g.add(patch(H.x + s * SX - ST_HALF, H.z - SZ + ST_HALF, H.x + s * SX + ST_HALF, H.z + SZ - ST_HALF, 'asphalt', 0.13));
    g.add(patch(H.x + SX + ST_HALF, H.z - ST_HALF, H.x + 150, H.z + ST_HALF, 'asphalt', 0.13));      // the way in, from the east
    // sidewalks along every street, both sides, stopping at the corners
    const walks = [];
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const zc = s * SZ + t * (WALK0 + WALK1) / 2, inner = t === -s;
      const xa = inner ? -SX + VERGE : -SX - WALK1, xb = inner ? SX - VERGE : SX + WALK1;
      walks.push([xa, zc - 0.9, xb, zc + 0.9]);
    }
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const xc = s * SX + t * (WALK0 + WALK1) / 2, inner = t === -s;
      const za = inner ? -SZ + VERGE : -SZ + ST_HALF, zb = inner ? SZ - VERGE : SZ - ST_HALF;
      if (inner) walks.push([xc - 0.9, za, xc + 0.9, zb]);
      else { walks.push([xc - 0.9, za + (s > 0 ? 0 : 0), xc + 0.9, -ST_HALF - 1]); walks.push([xc - 0.9, ST_HALF + 1, xc + 0.9, zb]); }
    }
    for (const [x0, z0, x1, z1] of walks) g.add(patch(H.x + Math.min(x0, x1), H.z + Math.min(z0, z1), H.x + Math.max(x0, x1), H.z + Math.max(z0, z1), 'paving', 0.16));
    // kerbs along the asphalt (not across the way in)
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (let x = -SX - ST_HALF; x < SX + ST_HALF; x += 6) {
      const cx = x + 3; if (Math.abs(Math.abs(cx) - SX) < ST_HALF + 0.5 && t === -s) continue;
      part(B(6, 0.18, 0.2), 0xb9b6ae, cx, Y + 0.16, s * SZ + t * (ST_HALF + 0.1));
    }
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (let z = -SZ + ST_HALF; z < SZ - ST_HALF; z += 6) {
      const cz = z + 3; if (s > 0 && t > 0 && Math.abs(cz) < ST_HALF + 2) continue;
      part(B(0.2, 0.18, 6), 0xb9b6ae, s * SX + t * (ST_HALF + 0.1), Y + 0.16, cz);
    }

    // ---- the lots ----
    const designs = H.designs, num = [101, 100, 201, 200];
    let n = 0;
    for (let r = 0; r < ROWS.length; r++) {
      const row = ROWS[r];
      for (let i = 0; i < ROW_N; i++) {
        const lx = lotX(i), lz = row.z, yaw = row.face > 0 ? 0 : Math.PI;
        if (H.park && H.park[0] === row.key && H.park[1] === i) { hood.park = { lx, lz, yaw, face: row.face }; continue; }
        const design = designById(designs[Math.floor(rng() * designs.length)]);
        const pick = (a) => a[Math.floor(rng() * a.length)];
        const colors = { wall: pick(H.walls), roof: pick(H.roofs), trim: pick(H.trim), door: pick(H.doors) };
        if (design.id === 'cabin') colors.wall = [0xa8743e, 0x8a5a32, 0x9a6a3e][Math.floor(rng() * 3)];
        if (design.wall === 'brick' && H.id === 'nb') colors.wall = pick([0xa5543a, 0xb8643e, 0x9a4a32, 0xe9d8a6]);
        const extras = { garage: true, pool: rng() < (H.id === 'vegas' ? 0.55 : 0.28), fence: rng() < 0.3, garden: rng() < 0.8 };
        const no = num[r] + (row.face > 0 ? 0 : 0) + 2 * (row.key === 'n' || row.key === 's' ? i : ROW_N - 1 - i);
        const street = H.streets[row.street];
        const hs = { n: n++, lx, lz, yaw, c: Math.cos(yaw), s: Math.sin(yaw), design: design.id, colors, extras, no, street, Y0: Y + 0.3 };
        hs.toWorld = (x, z) => [H.x + lx + x * hs.c + z * hs.s, H.z + lz - x * hs.s + z * hs.c];
        hs.groundY = (x, z) => { const [wx, wz] = hs.toWorld(x, z); return meshHeightAt(wx, wz) - hs.Y0; };
        hood.houses.push(hs);
        // where the house will stand, its drive and door (the same numbers planHouse uses)
        const D = design, X0 = -3.3, Z0 = -2.5, bx1 = X0 + D.w / 2, bz1 = Z0 + D.d / 2;
        const drive = { x: bx1 + 3.3, z: bz1 + 3.5 };
        hs.car = drive;
        const front = bz1 + (D.porch && D.porch !== 'portico' ? 2.6 : 1.4);
        const doorL = { x: X0 + (D.w / 2 - D.w * 0.3) * 0 + (D.porch === 'portico' ? 0 : 0), z: front + 1.2 };
        hs.doorLocal = doorL;
        foot.push([`${H.id} house ${no}`, ...rectOf(hs, X0 - D.w / 2, Z0 - D.d / 2, bx1 + 6.6, bz1 + 2.6)]);
        // the car in the drive (built now, always there)
        const [cx, cz] = hs.toWorld(drive.x, drive.z);
        hs.carW = { x: cx, z: cz, yaw: yaw + (rng() < 0.5 ? 0 : Math.PI), type: ['suv', 'sedan', 'pickup', 'suv', 'electric', 'van', 'coupe'][Math.floor(rng() * 7)], color: ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)] };
        // trees in the yard: one in the front corner away from the drive, two at the back
        hs.trees = [[-14.5, 12.5], [-12.5, -15], [13, -15.5]];
        // residents: on the front steps, in the yard, washing the car, a kid on the lawn
        const k = rng();
        const at = (x, z) => hs.toWorld(x, z);
        if (k < 0.3) { const [px, pz] = at(doorL.x - 0.4, doorL.z + 0.3); people.push(onePerson(LOOKS[Math.floor(rng() * LOOKS.length)], px, pz, Y + 0.35, yaw, 'sit')); }
        else if (k < 0.55) { const [px, pz] = at(-8, 12); people.push(onePerson(LOOKS[Math.floor(rng() * LOOKS.length)], px, pz, Y + 0.05, yaw + 0.6)); }
        else if (k < 0.72) { const [px, pz] = at(drive.x - 1.8, drive.z + 0.5); people.push(onePerson(LOOKS[Math.floor(rng() * LOOKS.length)], px, pz, Y + 0.05, yaw + Math.PI / 2)); }
        if (rng() < 0.3) { const [px, pz] = at(-5 + rng() * 4, 14); kidsList.push(onePerson(LOOKS[Math.floor(rng() * LOOKS.length)], px, pz, Y + 0.05, yaw + rng() * 6, 'stand', 0.62)); }
        // the address (the courier comes to the front door)
        const [dx, dz] = at(doorL.x, Math.min(17, doorL.z + 2.5)), [ox, oz] = [Math.sin(yaw), Math.cos(yaw)];
        addresses.push({ id: `home_${H.id}_${no}`, kind: 'house', name: `${no} ${street}, ${H.town}`, city: H.town, x: H.x + lx, z: H.z + lz, door: [+dx.toFixed(2), +dz.toFixed(2)], out: [+ox.toFixed(3), +oz.toFixed(3)] });
      }
    }
    function rectOf(hs, x0, z0, x1, z1) { const a = hs.toWorld(x0, z0), b = hs.toWorld(x1, z1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; }
    function onePerson(look, x, z, y, face, pose = 'stand', scale = 1) {
      const q = mergeParts(personParts({ shirt: look[0], pants: look[1], skin: look[2], hair: look[3] ?? 0x3a2a1c, long: !!look[4] }, pose));
      if (scale !== 1) q.scale(scale, scale, scale);
      q.rotateY(face); q.translate(x, y, z); return q;
    }
    people.push(...kidsList);

    // ---- cars in the drives ----
    { const byType = {};
      for (const hs of hood.houses) { const c = hs.carW; (byType[c.type] ||= []).push({ x: c.x, y: Y + 0.14, z: c.z, yaw: c.yaw, color: c.color }); addBlocker(c.x, c.z, hs.yaw, 1.0, 2.4, Y + 1.7); }
      for (const [t, list] of Object.entries(byType)) g.add(roadCarFleet(t, list));
    }

    // ---- street trees, yard trees, lamps, stop signs, street names ----
    const spots = [];
    const treeAt = (wx, wz, sc = 1) => { spots.push([wx, Y + 0.05, wz, sc]); addBlocker(wx, wz, 0, 0.32, 0.32, Y + 3); };
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (let i = 0; i <= ROW_N; i++) {
      if (i === 0 || i === ROW_N) continue;
      const x = lotX(0) - LOT / 2 + i * LOT, z = s * SZ + t * (WALK1 + VERGE) / 2;
      const inner = t === -s;
      if (H.park && !inner) { /* both sides */ }
      treeAt(H.x + x, H.z + z, 0.9 + ((i * 3 + s + t) % 4) * 0.08);
    }
    for (const hs of hood.houses) for (const [x, z] of hs.trees) { const [wx, wz] = hs.toWorld(x, z); treeAt(wx, wz, 0.85 + rng() * 0.3); }
    for (const [x, z] of [[-122, 70], [-122, -70], [122, 70], [122, -70], [-122, 20], [-122, -20]]) treeAt(H.x + x, H.z + z, 1.1);
    let hi, lo;
    if (H.tree === 'palm') { hi = palmGeometry(H.seed, { height: 8 }); lo = palmGeometry(H.seed, { height: 8, lo: true }); }
    else if (H.tree === 'aspen') { hi = aspenGeometry(H.seed); lo = aspenGeometryLow(H.seed); }
    else { const o = { height: 3.4, spread: 3.8 }; hi = broadleafGeometry(H.seed, o); lo = broadleafGeometryLow(H.seed, o); }
    g.add(treeField(spots, hi, lo, { rng: mulberry32(H.seed + 7) }));
    if (H.tree === 'aspen') {   // a few dark spruces among the aspens
      const sp2 = [];
      for (const [x, z] of [[-124, 84], [124, 84], [-124, -84], [124, -84], [-110, 84], [110, -84], [0, 86], [0, -86]]) { sp2.push([H.x + x, Y + 0.05, H.z + z, 1.1]); addBlocker(H.x + x, H.z + z, 0, 0.4, 0.4, Y + 3); }
      g.add(treeField(sp2, pineGeometry(H.seed), pineGeometryLow(H.seed), { rng: mulberry32(H.seed + 9) }));
    }
    for (const s of [-1, 1]) for (let i = 0; i <= ROW_N; i += 2) {
      const x = lotX(0) - LOT / 2 + i * LOT + (i === 0 ? 4 : i === ROW_N ? -4 : 0), z = s * (SZ + (WALK1 + VERGE) / 2) * (i % 4 === 0 ? 1 : 1);
      const lz = s * SZ + s * 7.05 * (i % 4 === 0 ? 1 : -1);
      part(CY(0.07, 0.1, 5.0, 10), 0x2c2f33, x + 2.5, Y + 2.5, lz); part(B(0.1, 0.1, 1.4), 0x2c2f33, x + 2.5, Y + 4.95, lz - Math.sign(lz - s * SZ) * 0.7);
      L.push({ geo: B(0.32, 0.1, 0.55), color: 0xfff1c4, x: H.x + x + 2.5, y: Y + 4.86, z: H.z + lz - Math.sign(lz - s * SZ) * 1.3 });
      addLamp(H.x + x + 2.5, Y + 4.8, H.z + lz - Math.sign(lz - s * SZ) * 1.3, { ground: Y + 0.1 });
      blk(x + 2.5, lz, 0.14, 0.14, Y + 5.1);
      void z;
    }
    // stop signs and street names at the four corners
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (SX - VERGE + 0.6), z = sz * (SZ - VERGE + 0.6);
      part(CY(0.04, 0.04, 2.9, 8), 0x9aa0a6, x, Y + 1.45, z);
      part(CY(0.38, 0.38, 0.03, 8), 0xc0151c, x, Y + 2.3, z, { rx: Math.PI / 2, ry: 0, rz: Math.PI / 8 });
      part(B(0.9, 0.18, 0.02), 0x1f6a3a, x, Y + 2.8, z + 0.03); part(B(0.02, 0.18, 0.9), 0x1f6a3a, x, Y + 2.95, z);
      sign(g, 'STOP', '#c0151c', '#ffffff', 0.52, 0.2, H.x + x, Y + 2.3, H.z + z + 0.025, 0);
      sign(g, H.streets[sz > 0 ? 0 : 1].toUpperCase(), '#1f6a3a', '#ffffff', 0.86, 0.15, H.x + x, Y + 2.8, H.z + z + 0.045, 0);
      sign(g, H.streets[sx > 0 ? 3 : 2].toUpperCase(), '#1f6a3a', '#ffffff', 0.86, 0.15, H.x + x + 0.015, Y + 2.95, H.z + z, Math.PI / 2);
      blk(x, z, 0.1, 0.1, Y + 3);
    }
    // the way in: the neighbourhood's stone sign and flower bed
    { const x = SX + 12, z = 9;
      part(B(7.0, 1.6, 0.9), H.stone, x, Y + 0.8, z); part(B(7.4, 0.22, 1.1), 0x8a8478, x, Y + 1.7, z);
      for (const s of [-1, 1]) part(B(0.9, 2.1, 1.1), H.stone, x + s * 3.9, Y + 1.05, z);
      sign(g, H.name.toUpperCase(), H.sign[0], H.sign[1], 6.0, 1.0, H.x + x, Y + 0.95, H.z + z + 0.46, 0, {});
      for (let k = -3; k <= 3; k++) part(new THREE.IcosahedronGeometry(0.32, 1), [0xd0202e, 0xf2c12e, 0x5a6fd0, 0xff6fb5][(k + 3) % 4], x + k * 0.95, Y + 0.25, z + 1.2);
      blk(x, z, 4.4, 0.6, Y + 2.1);
      places.push({ name: `🏡 ${H.name}, ${H.town}`, x: H.x + SX + 18, z: H.z + 4, kind: 'stop' });
    }
    // the playground in the park lot
    if (hood.park) {
      const { lx, lz, face } = hood.park, f = face;
      g.add(patch(H.x + lx - 12, H.z + lz - 9, H.x + lx + 12, H.z + lz + 9, 'paving', 0.09, 0x8a4a3a));     // rubber play surface
      // swings: an A-frame each end, a bar, three swings
      { const x = lx - 6, z = lz;
        for (const s of [-1, 1]) for (const t of [-1, 1]) part(CY(0.06, 0.06, 2.8, 10), 0x2f6aa8, x + s * 3.2 + t * 0, Y + 1.35, z + t * 0.8, { rx: -t * 0.3 });
        part(CY(0.06, 0.06, 6.6, 10), 0x2f6aa8, x, Y + 2.65, z, { rz: Math.PI / 2 });
        for (const k of [-1.9, 0, 1.9]) { for (const s of [-1, 1]) part(CY(0.012, 0.012, 2.0, 4), 0x9aa0a6, x + k + s * 0.25, Y + 1.62, z); part(B(0.6, 0.05, 0.22), 0x2b2e33, x + k, Y + 0.62, z); }
        blk(x, z, 3.4, 1.0, Y + 2.8);
      }
      // the slide: ladder, platform with a roof, the chute
      { const x = lx + 5, z = lz - f * 2;
        for (const s of [-1, 1]) for (const t of [-1, 1]) part(CY(0.06, 0.06, 2.4, 10), 0xf2c12e, x + s * 0.7, Y + 1.2, z + t * 0.7);
        part(B(1.6, 0.1, 1.6), 0xd0202e, x, Y + 1.5, z);
        part(new THREE.ConeGeometry(1.25, 0.9, 4), 0xd0202e, x, Y + 2.85, z, { ry: Math.PI / 4 });
        for (let k = 0; k < 5; k++) part(B(0.6, 0.05, 0.08), 0x9aa0a6, x, Y + 0.3 + k * 0.3, z - f * 0.95);
        part(B(0.7, 0.06, 3.4), 0x2fa86a, x, Y + 0.85, z + f * 2.2, { rx: f * 0.42 });
        for (const s of [-1, 1]) part(B(0.05, 0.25, 3.4), 0x2fa86a, x + s * 0.35, Y + 0.97, z + f * 2.2, { rx: f * 0.42 });
        blk(x, z + f * 1.0, 0.8, 2.6, Y + 1.6);
      }
      // a sandpit, benches with the grown-ups, a picnic table
      part(B(4, 0.3, 4), 0x9a6a3e, lx - 2, Y + 0.15, lz - f * 6.5); part(B(3.7, 0.05, 3.7), 0xe8d6a8, lx - 2, Y + 0.31, lz - f * 6.5);
      for (const s of [-1, 1]) {
        const bx = lx + s * 8, bz = lz + f * 7;
        part(B(1.8, 0.08, 0.5), 0x9a6a3e, bx, Y + 0.5, bz); part(B(1.8, 0.5, 0.06), 0x9a6a3e, bx, Y + 0.8, bz + f * 0.25);
        people.push(onePerson(LOOKS[(s + 3) % LOOKS.length], H.x + bx + 0.3, H.z + bz, Y + 0.05, f > 0 ? Math.PI : 0, 'sit'));
        blk(bx, bz, 0.9, 0.3, Y + 0.9);
      }
      // the kids playing
      people.push(onePerson(LOOKS[9], H.x + lx - 7.9, H.z + lz, Y + 0.3, 0, 'sit', 0.62));
      people.push(onePerson(LOOKS[2], H.x + lx - 4.1, H.z + lz, Y + 0.3, Math.PI, 'sit', 0.62));
      people.push(onePerson(LOOKS[10], H.x + lx + 5, H.z + lz - f * 2, Y + 1.55, 0, 'stand', 0.62));
      people.push(onePerson(LOOKS[5], H.x + lx - 2.6, H.z + lz - f * 6.2, Y + 0.32, 0.6, 'sit', 0.6));
      people.push(onePerson(LOOKS[7], H.x + lx - 1.3, H.z + lz - f * 7.0, Y + 0.32, 2.4, 'sit', 0.6));
      people.push(onePerson(LOOKS[0], H.x + lx + 2, H.z + lz + f * 3, Y + 0.05, 1.2, 'stand', 0.64));
      sign(g, `${H.name.toUpperCase()} PARK`, '#2f4a3a', '#f4ead8', 3.2, 0.7, H.x + lx + 10, Y + 1.6, H.z + lz + f * 16.5, f > 0 ? 0 : Math.PI);
      part(CY(0.05, 0.05, 1.6, 8), 0x6e4a2f, lx + 8.6, Y + 0.8, lz + f * 16.5); part(CY(0.05, 0.05, 1.6, 8), 0x6e4a2f, lx + 11.4, Y + 0.8, lz + f * 16.5);
      foot.push([`${H.id} park`, H.x + lx - 12, H.z + lz - 12, H.x + lx + 12, H.z + lz + 12]);
    }

    // ---- merge what is always there ----
    if (P.length) { const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.castShadow = true; m.receiveShadow = true; g.add(m); }
    if (L.length) g.add(new THREE.Mesh(mergeParts(L), LIGHT_MAT));
    if (people.length) { const m = new THREE.Mesh(mergeColored(people), PART_MAT); m.castShadow = true; g.add(m); }

    // ---- neighbours out walking: the inner sidewalk loop and the outer one, one with a dog ----
    const loops = [
      [[-SX + VERGE - 1.5, SZ - 5.4], [SX - VERGE + 1.5, SZ - 5.4], [SX - 5.4, SZ - VERGE + 1.5], [SX - 5.4, -SZ + VERGE - 1.5], [SX - VERGE + 1.5, -SZ + 5.4], [-SX + VERGE - 1.5, -SZ + 5.4], [-SX + 5.4, -SZ + VERGE - 1.5], [-SX + 5.4, SZ - VERGE + 1.5]],
      [[-SX - 5.4, SZ + 5.4], [SX + 5.4, SZ + 5.4], [SX + 5.4, -SZ - 5.4], [-SX - 5.4, -SZ - 5.4]],
    ];
    for (let li = 0; li < loops.length; li++) {
      const pts = loops[li].map(([x, z]) => [H.x + x, H.z + z]);
      let len = 0; const segs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length], Lg = Math.hypot(c[0] - a[0], c[1] - a[1]); segs.push({ a, c, L: Lg, s0: len }); len += Lg; }
      const nW = li === 0 ? 3 : 2;
      for (let i = 0; i < nW; i++) {
        const look = LOOKS[(H.seed + i * 4 + li) % LOOKS.length];
        const rig = makeRig(); dressRig(rig, { shirt: look[0], pants: look[1], skin: look[2], hair: look[3], shoes: 0x2b2b30, hatStyle: i === 2 ? 'cap' : 'none', hatColor: 0xd0202e, shortSleeve: true, dress: !!look[4] && i === 1 });
        const kid = li === 1 && i === 1;
        rig.root.scale.setScalar(kid ? 0.44 : 0.63);
        const h = new THREE.Group(); h.add(rig.root); h.visible = false; g.add(h);
        const wk = { rig, h, segs, len, s: (len * (i + 0.3 * li)) / nW, v: kid ? 1.0 : 1.1 + 0.12 * i, dir: (i + li) % 2 ? -1 : 1, y: Y + 0.18, hood };
        if (li === 0 && i === 0) {     // the dog on its lead, a step ahead
          const dogG = new THREE.Group(), legs = [0, 2].map((pose) => { const m = new THREE.Mesh(mergeParts(animalParts('dog', pose)), PART_MAT); m.castShadow = true; dogG.add(m); return m; });
          legs[1].visible = false; dogG.visible = false; g.add(dogG); wk.dog = { g: dogG, legs, t: 0 };
        }
        walkers.push(wk);
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ the houses
  // the walls, floors and fences of every house in a neighbourhood (once)
  function register(hood) {
    if (hood.registered) return;
    hood.registered = true;
    for (const hs of hood.houses) {
      const plan = hs.plan || planHouse({ design: hs.design, colors: hs.colors, extras: hs.extras, groundY: hs.groundY });
      for (const q of plan.solids) {
        if (q.end != null) continue;
        const [wx, wz] = hs.toWorld(q.x, q.z);
        addBlocker(wx, wz, hs.yaw + (q.ry || 0), q.hx, q.hz, hs.Y0 + q.top, Number.isFinite(q.bot) ? hs.Y0 + q.bot : -Infinity);
      }
      for (const fl of plan.floors) { const [wx, wz] = hs.toWorld(fl.x, fl.z); addInterior(wx, wz, hs.yaw, fl.hx, fl.hz, hs.Y0 + fl.y, hs.Y0 + fl.ceil); }
      for (const sl of plan.slabs) { const [wx, wz] = hs.toWorld(sl.x, sl.z); addWalkable(wx, wz, hs.yaw, sl.hx, sl.hz, hs.Y0 + sl.y); }
      hs.spots = plan.spots;
    }
  }
  // one house's meshes
  function buildHouse(hood, hs) {
    const plan = planHouse({ design: hs.design, colors: hs.colors, extras: hs.extras, groundY: hs.groundY });
    hs.plan = plan;
    const vis = plan.parts.filter((q) => partShows(q, 6));
    const solid = vis.filter((q) => !q.m), glass = vis.filter((q) => q.m === 'glass'), light = vis.filter((q) => q.m === 'light');
    const grp = new THREE.Group(); grp.position.set(hood.H.x + hs.lx, hs.Y0, hood.H.z + hs.lz); grp.rotation.y = hs.yaw;
    if (solid.length) { const m = new THREE.Mesh(mergeParts(solid), PART_MAT); m.castShadow = true; m.receiveShadow = true; grp.add(m); }
    if (glass.length) { const m = new THREE.Mesh(mergeParts(glass), GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; grp.add(m); }
    if (light.length) grp.add(new THREE.Mesh(mergeParts(light), LIGHT_MAT));
    // the house number on the mailbox post and over the door
    sign(grp, String(hs.no), '#20242a', '#f4ead8', 0.42, 0.18, plan.spots.door.x, 2.45, plan.spots.door.z - 1.15, 0, {});
    hood.dyn.add(grp); hs.mesh = grp;
    hs.plan = { solids: plan.solids, floors: plan.floors, slabs: plan.slabs, spots: plan.spots };      // (the parts can go)
  }
  function dropHouses(hood) {
    for (const hs of hood.houses) if (hs.mesh) { hs.mesh.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) { o.material.map.dispose(); o.material.dispose(); } } }); hood.dyn.remove(hs.mesh); hs.mesh = null; }
    hood.built = false; hood.queue.length = 0;
  }
  function buildAll() { for (const hood of hoods) { for (const hs of hood.houses) if (!hs.mesh) buildHouse(hood, hs); register(hood); hood.built = true; } }

  // ------------------------------------------------------------------------------------------------ every frame
  let tick = 0;
  function update(dt, px, pz) {
    tick++;
    for (const hood of hoods) {
      const d = Math.hypot(px - hood.H.x, pz - hood.H.z);
      if (d < 800 && !hood.built) { hood.built = true; hood.queue = hood.houses.filter((h) => !h.mesh); }
      else if (d > 1100 && hood.built) dropHouses(hood);
      if (hood.queue.length && tick % 2 === 0) {
        // the nearest house first
        hood.queue.sort((a, b) => Math.hypot(hood.H.x + a.lx - px, hood.H.z + a.lz - pz) - Math.hypot(hood.H.x + b.lx - px, hood.H.z + b.lz - pz));
        buildHouse(hood, hood.queue.shift());
        if (!hood.queue.length) register(hood);
      }
    }
    for (const k of walkers) {
      const near = Math.hypot(px - k.hood.H.x, pz - k.hood.H.z) < 380;
      k.h.visible = near; if (k.dog) k.dog.g.visible = near;
      if (!near) continue;
      k.s = (k.s + k.dir * k.v * dt + k.len) % k.len;
      const at = (s) => { s = (s + k.len) % k.len; let sg = k.segs[0]; for (const q of k.segs) if (s >= q.s0) sg = q; const t = (s - sg.s0) / sg.L; return [sg.a[0] + (sg.c[0] - sg.a[0]) * t, sg.a[1] + (sg.c[1] - sg.a[1]) * t, Math.atan2((sg.c[0] - sg.a[0]) * k.dir, (sg.c[1] - sg.a[1]) * k.dir)]; };
      const [x, z, yaw] = at(k.s);
      k.h.position.set(x, k.y, z); k.h.rotation.y = yaw;
      animateHuman(k.rig, { speed: k.v }, dt);
      if (k.dog) {
        const [dx, dz, dyaw] = at(k.s + k.dir * 1.6);
        k.dog.g.position.set(dx + Math.cos(dyaw) * 0.5, k.y - 0.1, dz - Math.sin(dyaw) * 0.5); k.dog.g.rotation.y = dyaw;
        k.dog.t += dt; const step = Math.floor(k.dog.t * 4) % 2; k.dog.legs[0].visible = !step; k.dog.legs[1].visible = !!step;
      }
    }
  }
  function checkClear() {
    const bad = [];
    for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) {
      const a = foot[i], b = foot[j];
      if (a[1] < b[3] && a[3] > b[1] && a[2] < b[4] && a[4] > b[2]) bad.push(a[0] + ' / ' + b[0]);
    }
    return bad;
  }
  function state() {
    return hoods.map((h) => ({ id: h.H.id, name: h.H.name, houses: h.houses.length, built: h.houses.filter((x) => x.mesh).length, registered: h.registered, designs: h.houses.map((x) => x.design).join(',') }));
  }
  return { root, hoods, places, addresses: addresses.filter((a) => String(a.id).startsWith('home_')), update, buildAll, state, checkClear, walkers, foot, env };
}
