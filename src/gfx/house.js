// gfx/house.js — the houses the Tool and Lumber builds (src/homedepot.js): seven designs at real size, each laid out as one
// list of parts in which every part carries the build stage that adds it. The same house can then be drawn at any point
// of its build, from the stakes in the dirt to the finished, furnished home, and the crew always works where the last
// parts went in.
//
//   planHouse({ design, colors, extras, groundY(lx, lz) }) -> {
//     parts    [{ geo, color, x, y, z, rx, ry, rz, st, k, end, m }]   st = the stage that adds it (0..5), k = when in that
//              stage (0..1), end = the stage whose end takes it away again (scaffolds, forms, the site fence), m = 'glass'
//              | 'light' | undefined (solid)
//     solids   [{ x, z, hx, hz, ry, top, bot, st }]  walls and furniture for blockers (the house's own frame)
//     floors   [{ x, z, hx, hz, y, ceil, st }]       rooms to walk in (world.js interiors: stairs are steps of these)
//     slabs    [{ x, z, hx, hz, y }]                 the ground floor, garage, porch (walkables)
//     spots    { door, shelf, kiosk, laydown, excavator, mixer, telehandler, car }
//   }
// The house's frame: x across the front, +z out of the front door, y = 0 the ground-floor's finished floor. The lot is
// 36 x 36 m round the origin; the house body stands a little behind the middle so the front yard is the bigger one.
//
// Stages: 0 site (stakes, safety fence, footing trench), 1 slab (forms, rebar, concrete), 2 framing (studs, plates,
// joists, the upper floor), 3 roof (trusses, sheathing, shingles or metal), 4 walls and windows (cladding, glass, doors,
// ceilings, inside walls), 5 finish (floors, trim, porch rails, kitchen, furniture, lights, the yard).
import * as THREE from 'three';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const STAGES = ['Site and footings', 'Slab', 'Framing', 'Roof', 'Walls and windows', 'Finishing and yard'];
// how much of the build each stage takes (sums to 1)
export const STAGE_SHARE = [0.08, 0.14, 0.26, 0.17, 0.2, 0.15];
export const LOT_HALF = 18;
const TIMBER = 0xc9a26a, TIMBER2 = 0xb38a52, OSB = 0xb99a62, CONCRETE = 0xbdbab2, REBAR = 0x7a5a3e, DIRT = 0x6e5536;
const DRYWALL = 0xeeebe4, CEIL = 0xf6f4ef, FLOOR_WOOD = 0xa87a4c, TILE = 0xd8d4cc, ORANGE = 0xf96302;

// ---------------------------------------------------------------------------------------------------- the designs
// w, d: the body; storeys; wall: how it is clad; roof: its shape; pitch: rise over run; porch: kind; old: fits an
// old-fashioned town (Durango); garage: offered; price in coins (the yard, fence, pool cost extra, homedepot.js)
export const HOUSE_DESIGNS = [
  { id: 'ranch', name: 'Texas Ranch', blurb: 'One long, low storey of brick under a hip roof, with a shady front porch and a stone chimney.', w: 16, d: 10, storeys: 1, wall: 'brick', roof: 'hip', pitch: 0.42, porch: 'front', chimney: true, garage: true, price: 24000, colors: { wall: 0xa5543a, roof: 0x4a4744, trim: 0xf2efe6, door: 0x7a2e1e } },
  { id: 'craftsman', name: 'Craftsman Bungalow', blurb: 'A cosy 1920s bungalow: lap siding, wide eaves, and a porch under its own gable on stone piers.', w: 12, d: 11, storeys: 1, wall: 'siding', roof: 'gable', pitch: 0.48, porch: 'gable', old: true, garage: true, price: 19000, colors: { wall: 0x7d8f6a, roof: 0x5a4a3e, trim: 0xf2efe6, door: 0x8a5a32 } },
  { id: 'colonial', name: 'Colonial', blurb: 'Two storeys, perfectly even: nine windows with shutters, a columned porch over the door and a chimney at the end.', w: 13, d: 9, storeys: 2, wall: 'siding', roof: 'gable', pitch: 0.6, porch: 'portico', shutters: true, chimney: true, old: true, garage: true, price: 32000, colors: { wall: 0xf2efe6, roof: 0x3a3d42, trim: 0xffffff, door: 0x1f3a5f } },
  { id: 'farmhouse', name: 'Modern Farmhouse', blurb: 'Board and batten under a steep standing-seam metal roof, black windows and a porch along the whole front.', w: 14, d: 10, storeys: 2, wall: 'board', roof: 'metal', pitch: 0.8, porch: 'full', garage: true, price: 36000, colors: { wall: 0xf4f4f0, roof: 0x2b2d31, trim: 0x1c1d20, door: 0xb8864f } },
  { id: 'modern', name: 'Modern Glass House', blurb: 'Smooth white walls, a flat roof and floor-to-ceiling glass on the front, with a wood-clad entrance.', w: 14, d: 10, storeys: 2, wall: 'stucco', roof: 'flat', bigGlass: true, garage: true, price: 45000, colors: { wall: 0xf4f4f0, roof: 0x5b6068, trim: 0x2b2d31, door: 0xa87a4c } },
  { id: 'victorian', name: 'Victorian', blurb: 'A painted lady from the 1890s: steep gables, a round tower with a pointed roof, and a porch that wraps the corner.', w: 12, d: 11, storeys: 2, wall: 'siding', roof: 'steep', pitch: 1.0, porch: 'wrap', turret: true, shutters: false, old: true, price: 42000, colors: { wall: 0x8fb3c4, roof: 0x5a3e4a, trim: 0xf2efe6, door: 0xa0303a } },
  // an event prize (buildrewards.js): offered only to a player who won it, built free. `future` adds the glowing light
  // lines, silver corner columns, the glass rail and sky dome on the roof; `fireworks` the launcher (homedepot.js fires it)
  { id: 'nyskyhouse', name: 'New Year Sky House', exclusive: 'nyskyhouse', blurb: 'The New Year prize: a futuristic house in pearl white, silver and gold. Glass all round, gold light lines that glow at night, a glass sky dome on the roof, and a fireworks launcher that puts on a show every night.', w: 15, d: 10, storeys: 2, wall: 'stucco', roof: 'flat', bigGlass: true, future: true, fireworks: true, garage: true, price: 0, colors: { wall: 0xf2f3f5, roof: 0x9aa0a6, trim: 0xc9962b, door: 0xc8102e } },
  { id: 'cabin', name: 'Log Cabin', blurb: 'Round logs notched at the corners, a big stone chimney and a porch for rocking chairs. Old-fashioned and snug.', w: 10, d: 8, storeys: 1, wall: 'logs', roof: 'gable', pitch: 0.75, porch: 'front', chimney: true, stone: true, old: true, price: 14000, colors: { wall: 0xa8743e, roof: 0x4f4a3e, trim: 0x6e4a2f, door: 0x6e2e1e } },
];
export const designById = (id) => HOUSE_DESIGNS.find((d) => d.id === id) || HOUSE_DESIGNS[0];
// paint and roof colours the design desk offers (a house's own colours come first)
export const WALL_COLORS = [0xf4f4f0, 0xf2e6c8, 0xe9d8a6, 0x8fb3c4, 0x7d8f6a, 0x9aa0a6, 0x2b3a55, 0xa5543a, 0xc9a27a, 0xa8743e, 0x2b2d31, 0xd98c8c];
export const ROOF_COLORS = [0x3a3d42, 0x2b2d31, 0x4a4744, 0x5a4a3e, 0x7a3a2a, 0x2f4a3a, 0x3a4a5f, 0x9aa0a6, 0x5a3e4a];
export const TRIM_COLORS = [0xffffff, 0xf2efe6, 0x1c1d20, 0x2f4a3a, 0x1f3a5f, 0x6e4a2f];
export const DOOR_COLORS = [0xa0303a, 0x7a2e1e, 0x1f3a5f, 0x1c1d20, 0x2f6a5f, 0xf2c12e, 0xb8864f, 0x6e2e1e];
export const EXTRAS = [
  { id: 'garage', name: 'Two-car garage', price: 3000, emoji: '🚗' },
  { id: 'pool', name: 'Swimming pool', price: 6000, emoji: '🏊' },
  { id: 'fence', name: 'White picket fence', price: 1000, emoji: '🪵' },
  { id: 'garden', name: 'Trees and flower beds', price: 800, emoji: '🌳' },
];
export const priceOf = (design, extras) => designById(design).exclusive ? 0 : designById(design).price + EXTRAS.reduce((s, e) => s + (extras && extras[e.id] && (e.id !== 'garage' || designById(design).garage) ? e.price : 0), 0);

// ---------------------------------------------------------------------------------------------------- the plan
const shade = (c, k) => { const r = Math.min(255, Math.round(((c >> 16) & 255) * k)), g = Math.min(255, Math.round(((c >> 8) & 255) * k)), b = Math.min(255, Math.round((c & 255) * k)); return (r << 16) | (g << 8) | b; };
const SH = 3.0;                    // storey: floor to floor
const CH = 2.75;                   // ceiling height
const T = 0.22;                    // outside wall thickness

export function planHouse({ design, colors = {}, extras = {}, groundY = () => -0.4 }) {
  const D = typeof design === 'string' ? designById(design) : design;
  const C = { ...D.colors, ...colors };
  const parts = [], solids = [], floors = [], slabs = [];
  const garage = !!(extras.garage && D.garage);
  const w = D.w, d = D.d, n = D.storeys, top = n * SH - (SH - CH);          // the top of the walls (eave height)
  const gw = 6.6, gd = 7.0;                                                    // the garage
  const X0 = garage ? -gw / 2 : 0, Z0 = -2.5;                                 // the body's middle in the lot
  const bx0 = X0 - w / 2, bx1 = X0 + w / 2, bz0 = Z0 - d / 2, bz1 = Z0 + d / 2;
  const P = (o) => { parts.push(o); return o; };
  const box = (w2, h, d2, color, x, y, z, st, k, extra = {}) => P({ geo: B(w2, h, d2), color, x, y, z, st, k, ...extra });
  // the lowest ground under the house, garage and porch: the slab reaches down to it
  let gMin = 0;
  for (let x = bx0 - 3; x <= bx1 + (garage ? gw : 0) + 3; x += 2) for (let z = bz0 - 1; z <= bz1 + 3.5; z += 2) gMin = Math.min(gMin, groundY(x, z));
  const slabBot = gMin - 0.25;

  // ---- stage 0: the site ----
  {
    const ex0 = bx0 - 1.5, ex1 = bx1 + (garage ? gw : 0) + 1.5, ez0 = bz0 - 1.5, ez1 = bz1 + 4;
    // the bare dirt where the house will stand (gone when the yard is laid)
    const flat = (x0, z0, x1, z1, color, st, k, end, lift = 0.03) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; box(x1 - x0, 0.06, z1 - z0, color, cx, groundY(cx, cz) + lift, cz, st, k, { end, ground: true }); };
    flat(ex0, ez0, ex1, ez1, DIRT, 0, 0.05, 5);
    // the stakes and string lines that mark the corners
    for (const [x, z] of [[bx0, bz0], [bx1, bz0], [bx0, bz1], [bx1, bz1]]) box(0.05, 0.8, 0.05, TIMBER, x, groundY(x, z) + 0.4, z, 0, 0.12, { end: 1 });
    box(w, 0.012, 0.012, 0xf2f2ee, X0, groundY(X0, bz0) + 0.5, bz0, 0, 0.16, { end: 1 }); box(w, 0.012, 0.012, 0xf2f2ee, X0, groundY(X0, bz1) + 0.5, bz1, 0, 0.16, { end: 1 });
    box(0.012, 0.012, d, 0xf2f2ee, bx0, groundY(bx0, Z0) + 0.5, Z0, 0, 0.17, { end: 1 }); box(0.012, 0.012, d, 0xf2f2ee, bx1, groundY(bx1, Z0) + 0.5, Z0, 0, 0.17, { end: 1 });
    // the orange safety fence round the lot, with a gap at the front for the trucks
    const F = LOT_HALF - 0.6;
    const fenceRun = (ax, az, bx, bz, k) => {
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, ry = Math.atan2(-uz, ux), N = Math.max(1, Math.round(L / 2.5));
      for (let i = 0; i <= N; i++) { const x = ax + ux * L * i / N, z = az + uz * L * i / N; box(0.05, 1.3, 0.05, 0x8a8f96, x, groundY(x, z) + 0.65, z, 0, k + 0.1 * i / N, { end: 4 }); }
      for (let i = 0; i < N; i++) { const x = ax + ux * L * (i + 0.5) / N, z = az + uz * L * (i + 0.5) / N; P({ geo: B(L / N - 0.06, 1.0, 0.02), color: ORANGE, x, y: groundY(x, z) + 0.7, z, ry, st: 0, k: k + 0.1 * (i + 0.5) / N, end: 4 }); }
    };
    fenceRun(-F, -F, F, -F, 0.2); fenceRun(-F, -F, -F, F, 0.3); fenceRun(F, -F, F, F, 0.4); fenceRun(-F, F, -6, F, 0.5); fenceRun(6, F, F, F, 0.5);
    // the portable toilet and the dumpster in the back corner
    { const x = -F + 1.6, z = -F + 1.8, g = groundY(x, z); box(1.15, 2.3, 1.15, 0x2f6fb5, x, g + 1.15, z, 0, 0.62, { end: 5 }); box(1.2, 0.12, 1.2, 0xe8e8e2, x, g + 2.35, z, 0, 0.62, { end: 5 }); solids.push({ x, z, hx: 0.6, hz: 0.6, ry: 0, top: g + 2.4, st: 0, end: 5 }); }
    { const x = -F + 5.5, z = -F + 2.0, g = groundY(x, z); box(5.5, 1.6, 2.3, 0x2e6a3e, x, g + 0.8, z, 0, 0.64, { end: 5 }); box(5.6, 0.1, 2.4, 0x245832, x, g + 1.62, z, 0, 0.64, { end: 5 }); for (const s of [-1, 1]) box(0.5, 0.05, 2.0, TIMBER2, x + s * 1.2, g + 1.7, z, 3, 0.3, { end: 5 }); solids.push({ x, z, hx: 2.8, hz: 1.2, ry: 0, top: g + 1.7, st: 0, end: 5 }); }
    // the footing trench round the edge of the slab
    for (const [x0, z0, x1, z1] of [[bx0, bz0, bx1, bz0], [bx0, bz1, bx1, bz1], [bx0, bz0, bx0, bz1], [bx1, bz0, bx1, bz1]]) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; box(Math.abs(x1 - x0) + 0.6, 0.07, Math.abs(z1 - z0) + 0.6, 0x3e2e1e, cx, groundY(cx, cz) + 0.06, cz, 0, 0.35 + 0.15 * (x0 === x1 ? 1 : 0), { end: 1, ground: true });
    }
    // the dug-out earth in a pile by the trench (taken away with the forms)
    { const x = bx1 + (garage ? gw : 0) + 3.2, z = bz0 + 1, g = groundY(x, z); const m = new THREE.SphereGeometry(1.8, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); P({ geo: m, color: 0x5e4630, x, y: g, z, sy: 0.6, st: 0, k: 0.5, end: 1 }); }
  }

  // ---- stage 1: the slab ----
  const slab = (x0, z0, x1, z1, y, k0, k1) => {
    const hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // forms round it, a grid of rebar on chairs, then the concrete poured from the back to the front in strips
    for (const s of [-1, 1]) { box(x1 - x0 + 0.1, 0.3, 0.04, TIMBER, cx, y - 0.15, cz + s * (hz + 0.02), 1, k0, { end: 1 }); box(0.04, 0.3, z1 - z0 + 0.1, TIMBER, cx + s * (hx + 0.02), y - 0.15, cz, 1, k0, { end: 1 }); }
    for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.6) box(0.025, 0.025, z1 - z0 - 0.3, REBAR, x, y - 0.18, cz, 1, k0 + (k1 - k0) * 0.15 + 0.1 * (x - x0) / (x1 - x0), { end: 1 });
    for (let z = z0 + 0.4; z < z1 - 0.2; z += 0.6) box(x1 - x0 - 0.3, 0.025, 0.025, REBAR, cx, y - 0.16, z, 1, k0 + (k1 - k0) * 0.3, { end: 1 });
    const N = Math.max(2, Math.round((z1 - z0) / 1.6)), th = y - slabBot;
    for (let i = 0; i < N; i++) { const za = z0 + (z1 - z0) * i / N, zb = z0 + (z1 - z0) * (i + 1) / N; box(x1 - x0, th, zb - za, CONCRETE, cx, y - th / 2, (za + zb) / 2, 1, k0 + (k1 - k0) * (0.4 + 0.6 * (i + 1) / N)); }
    slabs.push({ x: cx, z: cz, hx, hz, y });
  };
  slab(bx0, bz0, bx1, bz1, 0, 0.0, 0.75);
  if (garage) slab(bx1, bz1 - gd, bx1 + gw, bz1, -0.12, 0.2, 0.85);
  // plumbing stubs poking up before the pour
  for (const [x, z] of [[bx0 + 2, bz0 + 1.2], [bx0 + 2.6, bz0 + 1.2], [X0 + 1, bz0 + 1.5]]) box(0.1, 0.5, 0.1, 0xf2f2ee, x, 0.05, z, 1, 0.2, { end: 2 });

  // ---- the walls: one helper for a straight run, with its openings ----
  // a run from (ax, az) to (bx, bz) on storey s (y0), h tall, its outside toward (nx, nz); ops: [{ c, w, y0, y1, kind }]
  const clad = D.wall, wallC = C.wall, wallC2 = shade(C.wall, clad === 'brick' ? 0.82 : 0.9);
  const run = (ax, az, bx, bz, y0, h, nx, nz, ops = [], o = {}) => {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, ry = Math.atan2(-uz, ux);
    const at = (u, v = 0) => [ax + ux * u + nx * v, az + uz * u + nz * v];
    const th = o.th || T, inner = !!o.inner, kBase = o.k || 0, color = o.color ?? wallC;
    const sorted = [...ops].sort((a, b) => a.c - b.c);
    // framing: plates, studs every 0.6 m (not in the openings), headers
    if (!o.noFrame) {
      const [px, pz] = at(L / 2);
      box(L, 0.045, 0.14, TIMBER, px, y0 + 0.03, pz, 2, kBase, { ry, end: 4 });
      box(L, 0.09, 0.14, TIMBER, px, y0 + h - 0.05, pz, 2, kBase + 0.12, { ry, end: 4 });
      for (let u = 0.05; u <= L - 0.04; u += 0.6) {
        if (sorted.some((p) => Math.abs(u - p.c) < p.w / 2 + 0.03)) continue;
        const [sx, sz] = at(u); box(0.045, h - 0.14, 0.14, TIMBER, sx, y0 + h / 2, sz, 2, kBase + 0.1 * u / L, { ry, end: 4 });
      }
      for (const p of sorted) { const [sx, sz] = at(p.c); box(p.w + 0.1, 0.22, 0.14, TIMBER2, sx, y0 + p.y1 + 0.11, sz, 2, kBase + 0.1, { ry, end: 4 }); if (p.y0 > 0.1) box(p.w, 0.045, 0.14, TIMBER, sx, y0 + p.y0 - 0.03, sz, 2, kBase + 0.1, { ry, end: 4 }); }
    }
    // the cladding in pieces round the openings (and the courses / laps / battens / logs drawn on its outside)
    const pieces = [];
    let u = 0;
    for (const p of sorted) {
      const a = p.c - p.w / 2, b = p.c + p.w / 2;
      if (a - u > 0.01) pieces.push([u, a, 0, h]);
      if (p.y0 > 0.01) pieces.push([a, b, 0, p.y0]);
      if (p.y1 < h - 0.01) pieces.push([a, b, p.y1, h]);
      u = b;
    }
    if (L - u > 0.01) pieces.push([u, L, 0, h]);
    const st = o.st ?? 4;
    pieces.forEach(([u0, u1, v0, v1], i) => {
      const [cx, cz] = at((u0 + u1) / 2), k = (o.kc ?? 0) + (0.6 * (v0 + v1) / 2 / h + 0.4 * i / pieces.length) * (o.ks ?? 1);
      box(u1 - u0, v1 - v0, th, color, cx, y0 + (v0 + v1) / 2, cz, st, k, { ry });
      if (inner) return;
      // inside face: painted drywall
      const [ix, iz] = at((u0 + u1) / 2, -th / 2 - 0.01);
      box(u1 - u0, v1 - v0, 0.015, DRYWALL, ix, y0 + (v0 + v1) / 2, iz, 4, Math.min(1, k + 0.3), { ry });
      const [ox, oz] = at((u0 + u1) / 2, th / 2 + 0.008);
      if (clad === 'siding') for (let y = Math.ceil(v0 / 0.3) * 0.3 + 0.15; y < v1; y += 0.3) box(u1 - u0, 0.025, 0.012, wallC2, ox, y0 + y, oz, st, k, { ry });
      if (clad === 'brick') for (let y = Math.ceil(v0 / 0.45) * 0.45 + 0.2; y < v1; y += 0.45) box(u1 - u0, 0.015, 0.01, 0xd9d2c4, ox, y0 + y, oz, st, k, { ry });
      if (clad === 'board') for (let uu = u0 + 0.2; uu < u1 - 0.05; uu += 0.45) { const [bx2, bz2] = at(uu, th / 2 + 0.02); box(0.06, v1 - v0, 0.03, wallC, bx2, y0 + (v0 + v1) / 2, bz2, st, k, { ry }); }
      if (clad === 'logs') for (let y = Math.ceil(v0 / 0.3) * 0.3 + 0.15; y < v1; y += 0.3) { const g = CY(0.16, 0.16, u1 - u0, 12); g.rotateZ(Math.PI / 2); const [lx, lz] = at((u0 + u1) / 2, th / 2 - 0.05); P({ geo: g, color: ((y / 0.3) | 0) % 2 ? wallC : wallC2, x: lx, y: y0 + y, z: lz, ry, st, k }); }
    });
    // the openings: windows (glass, frame, sill, muntins, shutters) and the door
    for (const p of sorted) {
      const [cx, cz] = at(p.c), ym = y0 + (p.y0 + p.y1) / 2, hh = p.y1 - p.y0;
      if (p.kind === 'window') {
        P({ geo: B(p.w, hh, 0.02), color: 0xffffff, x: cx, y: ym, z: cz, ry, st: 4, k: 0.5 + 0.4 * p.c / L, m: 'glass' });
        const [fx, fz] = at(p.c, th / 2 + 0.02), kk = 0.55 + 0.4 * p.c / L;
        box(p.w + 0.16, 0.08, 0.06, C.trim, fx, y0 + p.y1 + 0.04, fz, 4, kk, { ry }); box(p.w + 0.22, 0.06, 0.12, C.trim, fx, y0 + p.y0 - 0.03, fz, 4, kk, { ry });
        for (const s of [-1, 1]) { const [sx, sz] = at(p.c + s * (p.w / 2 + 0.04), th / 2 + 0.02); box(0.08, hh, 0.06, C.trim, sx, ym, sz, 4, kk, { ry }); }
        if (D.old || D.id === 'farmhouse') { box(p.w, 0.035, 0.03, C.trim, fx, ym, fz, 4, kk, { ry }); box(0.035, hh, 0.03, C.trim, fx, ym, fz, 4, kk, { ry }); }
        if (D.shutters && !o.noShutter) for (const s of [-1, 1]) { const [sx, sz] = at(p.c + s * (p.w / 2 + 0.36), th / 2 + 0.03); box(0.5, hh + 0.1, 0.04, C.door, sx, ym, sz, 5, 0.3, { ry }); }
      } else if (p.kind === 'door') {
        // the door stands open into the room, so you can walk in
        const [hx, hz] = at(p.c - p.w / 2 + 0.05, -th / 2 - p.w / 2 + 0.05);
        P({ geo: B(p.w - 0.1, hh - 0.05, 0.05), color: C.door, x: hx, y: y0 + hh / 2, z: hz, ry: ry + Math.PI / 2, st: 4, k: 0.95 });
        const [fx, fz] = at(p.c, th / 2 + 0.02);
        box(p.w + 0.2, 0.1, 0.08, C.trim, fx, y0 + p.y1 + 0.05, fz, 4, 0.9, { ry });
        for (const s of [-1, 1]) { const [sx, sz] = at(p.c + s * (p.w / 2 + 0.05), th / 2 + 0.02); box(0.1, hh, 0.08, C.trim, sx, y0 + hh / 2, sz, 4, 0.9, { ry }); }
        if (p.light !== false) { const [lx, lz] = at(p.c + p.w / 2 + 0.35, th / 2 + 0.08); P({ geo: B(0.14, 0.24, 0.1), color: 0xffe7b0, x: lx, y: y0 + 1.9, z: lz, ry, st: 5, k: 0.6, m: 'light' }); }
      } else if (p.kind === 'garage') {
        // the garage door, rolled up under the ceiling
        const [gx, gz] = at(p.c, -0.6);
        box(p.w - 0.1, 0.06, 1.0, C.trim, gx, y0 + p.y1 - 0.1, gz, 4, 0.9, { ry });
        const [fx, fz] = at(p.c, th / 2 + 0.02);
        box(p.w + 0.2, 0.12, 0.08, C.trim, fx, y0 + p.y1 + 0.06, fz, 4, 0.9, { ry });
      }
    }
    // blockers: the solid lengths between doorways, full height
    if (!o.noSolid) {
      let a = 0;
      const doors = sorted.filter((p) => p.y0 < 0.05);
      for (const p of [...doors, { c: L + 1, w: 0 }]) {
        // (a doorway's gap is cut a little wider than the door: the walker is 1.1 m across)
        const gw = p.w ? p.w / 2 + (p.kind === 'door' || p.kind === 'opening' ? 0.3 : 0) : 0;
        const b = Math.min(L, p.c - gw);
        if (b - a > 0.05) { const [cx, cz] = at((a + b) / 2); solids.push({ x: cx, z: cz, hx: (b - a) / 2, hz: th / 2 + 0.04, ry, top: y0 + h, bot: o.bot ?? (y0 > 0.5 ? y0 : -Infinity), st: 4 }); }
        a = p.c + gw;
      }
    }
  };

  // ---- the body's outside walls, storey by storey ----
  const win = (c, wdt = 1.1, y0 = 0.9, y1 = 2.25) => ({ c, w: wdt, y0, y1, kind: 'window' });
  const frontDoorX = D.id === 'victorian' ? -w / 4 : 0;                       // (the tower takes the right of the front)
  // the inside wall across the middle, and the stairs up the left wall from the front (their well is left open)
  const zMid = Z0 - 0.6;
  const stairX = bx0 + T / 2 + 0.7, stairW = 1.3, rise = SH / 14, tread = 0.27, sz1 = bz1 - T - 1.0, sz0 = sz1 - 14 * tread;
  const wellX1 = stairX + stairW / 2 + 0.11;
  // a level sheet over the body (x0..x1, z0..z1 inside) with the stair well cut out of it on the upper storeys
  const sheet = (s, y, th, color, st, k, inset, o = {}) => {
    const ix0 = bx0 + inset, ix1 = bx1 - inset, iz0 = bz0 + inset, iz1 = bz1 - inset;
    if (s === 0 || n === 1) { box(ix1 - ix0, th, iz1 - iz0, color, (ix0 + ix1) / 2, y, (iz0 + iz1) / 2, st, k, o); return; }
    box(ix1 - wellX1, th, iz1 - iz0, color, (wellX1 + ix1) / 2, y, (iz0 + iz1) / 2, st, k, o);
    if (sz0 - iz0 > 0.05) box(wellX1 - ix0, th, sz0 - iz0, color, (ix0 + wellX1) / 2, y, (iz0 + sz0) / 2, st, k, o);
    if (iz1 - sz1 > 0.05) box(wellX1 - ix0, th, iz1 - sz1, color, (ix0 + wellX1) / 2, y, (sz1 + iz1) / 2, st, k, o);
  };
  for (let s = 0; s < n; s++) {
    const y0 = s * SH, h = s === n - 1 ? CH : SH;
    const kc = s / n;
    // front: windows spaced along it, the door in the middle on the ground floor
    const fo = [];
    const nf = Math.max(2, Math.round(w / 3.2));
    for (let i = 0; i < nf; i++) {
      const c = (w * (i + 0.5)) / nf;
      if (s === 0 && Math.abs(c - (w / 2 + frontDoorX)) < 1.3) continue;
      if (D.turret && c > w - 3) continue;
      fo.push(D.bigGlass ? win(c, Math.min(2.6, w / nf - 0.5), 0.15, 2.55) : win(c));
    }
    if (s === 0) fo.push({ c: w / 2 + frontDoorX, w: 1.0, y0: 0, y1: 2.1, kind: 'door' });
    run(bx0, bz1, bx1, bz1, y0, h, 0, 1, fo, { k: kc, kc });
    // back: a back door on the ground floor, windows
    const bo = [];
    for (let i = 0; i < nf; i++) { const c = (w * (i + 0.5)) / nf; if (s === 0 && i === 1) continue; bo.push(win(c)); }
    if (s === 0) bo.push({ c: (w * 1.5) / nf, w: 0.95, y0: 0, y1: 2.1, kind: 'door' });
    run(bx1, bz0, bx0, bz0, y0, h, 0, -1, bo, { k: kc + 0.05, kc });
    // the two ends
    const ns = Math.max(1, Math.round(d / 4));
    const eo = Array.from({ length: ns }, (_, i) => win((d * (i + 0.5)) / ns));
    run(bx0, bz0, bx0, bz1, y0, h, -1, 0, D.chimney ? eo.filter((p) => Math.abs(p.c - d / 2) > 1.2) : eo, { k: kc + 0.1, kc });
    run(bx1, bz1, bx1, bz0, y0, h, 1, 0, garage && s === 0 ? [{ c: d - (bz1 - (bz1 - gd)) / 2 - 0.5 + 0.0, w: 0.9, y0: 0, y1: 2.1, kind: 'door', light: false }] : eo, { k: kc + 0.15, kc, noShutter: garage });
    // the upper floor: joists and the subfloor, put in with the framing
    if (s > 0) {
      for (let x = bx0 + 0.3; x < bx1; x += 0.4) {
        if (x < wellX1) { box(0.045, 0.2, sz0 - bz0 - 0.1, TIMBER, x, y0 - 0.13, (bz0 + 0.1 + sz0) / 2, 2, 0.3 + 0.1 * s / n); continue; }
        box(0.045, 0.2, d - 0.2, TIMBER, x, y0 - 0.13, Z0, 2, 0.3 + 0.1 * s / n);
      }
      sheet(s, y0 - 0.02, 0.03, OSB, 2, 0.36 + 0.1 * s / n, 0.05);
    }
  }

  // ---- inside walls and stairs ----
  for (let s = 0; s < n; s++) {
    const y0 = s * SH, ops = [{ c: (stairX + 1.3 - bx0), w: 0.9, y0: 0, y1: 2.1, kind: 'opening' }, { c: w * 0.72, w: 0.9, y0: 0, y1: 2.1, kind: 'opening' }];
    if (n === 1) ops[0].c = w * 0.28;
    run(bx0 + T / 2, zMid, bx1 - T / 2, zMid, y0, CH, 0, 1, ops, { th: 0.12, color: DRYWALL, inner: true, st: 4, k: 0.5, kc: 0.6, ks: 0.3, bot: y0 - 0.1 });
    // the back half split in two (bedrooms upstairs, kitchen and a bedroom down)
    run(X0 + 0.6, bz0 + T / 2, X0 + 0.6, zMid - 0.06, y0, CH, 1, 0, [], { th: 0.12, color: DRYWALL, inner: true, st: 4, k: 0.55, kc: 0.7, ks: 0.2, bot: y0 - 0.1 });
    floors.push({ x: X0, z: Z0, hx: w / 2 - 0.15, hz: d / 2 - 0.15, y: y0, ceil: y0 + CH, st: s === 0 ? 1 : 2, upper: s > 0 });
  }
  if (n > 1) {
    // stairs up the left wall from the front: 14 steps, each its own little floor so you walk up them
    for (let i = 0; i < 14; i++) {
      const z = sz1 - (i + 0.5) * tread, y = (i + 1) * rise;
      box(stairW, 0.05, tread + 0.02, FLOOR_WOOD, stairX, y - 0.025, z, 4, 0.7 + 0.2 * i / 14);
      box(stairW, y - 0.05, 0.03, DRYWALL, stairX, (y - 0.05) / 2, z + tread / 2, 4, 0.7 + 0.2 * i / 14);
      floors.push({ x: stairX, z, hx: stairW / 2 + 0.05, hz: tread / 2, y, ceil: y + 2.6, st: 4, step: true });
    }
    // stringer, and the rail along the open side (solid: it stops you walking into the stairs from the side downstairs,
    // and stops you stepping into the stair well upstairs)
    const sxR = stairX + stairW / 2 + 0.05;
    box(0.06, 0.06, sz1 - sz0 - 1.2, TIMBER2, sxR, SH + 0.95, (sz0 + 1.2 + sz1) / 2, 5, 0.5);
    for (let z = sz0 + 1.3; z < sz1; z += 0.3) box(0.03, 0.95, 0.03, 0xf2efe6, sxR, SH + 0.47, z, 5, 0.5);
    box(0.08, SH - 0.1, sz1 - sz0 - 0.6, DRYWALL, sxR, (SH - 0.1) / 2, (sz0 + sz1) / 2 - 0.3, 4, 0.75);
    // solid: the wall under the stairs (downstairs), and the rail upstairs, each kept short of the ends so you
    // can walk round onto the foot of the stairs and step off the top onto the landing
    solids.push({ x: sxR, z: (sz0 + sz1 - 0.6) / 2, hx: 0.06, hz: (sz1 - 0.6 - sz0) / 2, ry: 0, top: SH - 0.1, st: 4 });
    solids.push({ x: sxR, z: (sz0 + 1.2 + sz1) / 2, hx: 0.06, hz: (sz1 - sz0 - 1.2) / 2, ry: 0, top: SH + 1.0, bot: SH, st: 4 });
    // the upper floor is two rooms of floor round the stair well: behind the stairs, and the rest beside them
    const up = floors.find((f) => f.upper);
    const hole = { x0: bx0, x1: sxR + 0.06, z0: sz0, z1: bz1 };
    up.hx = 0; // replaced by the two below
    floors.push({ x: (hole.x0 + hole.x1) / 2, z: (bz0 + sz0) / 2, hx: (hole.x1 - hole.x0) / 2 - 0.1, hz: (sz0 - bz0) / 2 - 0.1, y: SH, ceil: SH + CH, st: 2, upper: true });
    floors.push({ x: (hole.x1 + bx1) / 2, z: Z0, hx: (bx1 - hole.x1) / 2 - 0.12, hz: d / 2 - 0.15, y: SH, ceil: SH + CH, st: 2, upper: true });
    floors.push({ x: (bx0 + hole.x1) / 2, z: (sz1 + bz1 - T) / 2, hx: (hole.x1 - bx0) / 2 - 0.1, hz: (bz1 - T - sz1) / 2, y: SH, ceil: SH + CH, st: 2, upper: true });
  }
  // ceilings (one per storey, under the floor or roof above)
  for (let s = 0; s < n; s++) sheet(s + 1 < n ? s + 1 : 0, s * SH + CH + 0.015, 0.03, CEIL, 4, 0.4 + 0.1 * s, T);
  // floors: wood in the rooms, tile in the kitchen half
  for (let s = 0; s < n; s++) {
    if (s === 0) box(w - 2 * T, 0.02, (bz1 - zMid) - T, FLOOR_WOOD, X0, s * SH + 0.01, (zMid + bz1 - T) / 2, 5, 0.05);
    else {
      // round the stair well
      box(bx1 - T - wellX1, 0.02, (bz1 - zMid) - T, FLOOR_WOOD, (wellX1 + bx1 - T) / 2, s * SH + 0.01, (zMid + bz1 - T) / 2, 5, 0.05);
      if (sz0 - zMid > 0.05) box(wellX1 - bx0 - T, 0.02, sz0 - zMid, FLOOR_WOOD, (bx0 + T + wellX1) / 2, s * SH + 0.01, (zMid + sz0) / 2, 5, 0.05);
      if (bz1 - T - sz1 > 0.05) box(wellX1 - bx0 - T, 0.02, bz1 - T - sz1, FLOOR_WOOD, (bx0 + T + wellX1) / 2, s * SH + 0.01, (sz1 + bz1 - T) / 2, 5, 0.05);
    }
    box(w - 2 * T, 0.02, (zMid - bz0) - T, s === 0 ? TILE : FLOOR_WOOD, X0, s * SH + 0.01, (zMid + bz0 + T) / 2, 5, 0.08);
  }

  // ---- the roof ----
  const OV = 0.55, eave = top;
  const roofParts = (st0) => {
    const rw = w + 2 * OV, rd = d + 2 * OV;
    if (D.roof === 'flat') {
      // a flat roof: joists, deck, membrane and a parapet
      for (let x = bx0 + 0.3; x < bx1; x += 0.4) box(0.045, 0.24, d - 0.2, TIMBER, x, eave + 0.12, Z0, 3, 0.1 + 0.3 * (x - bx0) / w, { end: 4 });
      box(w + 0.6, 0.3, d + 0.6, C.roof, X0, eave + 0.3, Z0, 3, 0.55);
      box(w + 0.6, 0.06, d + 0.6, 0x4a4d52, X0, eave + 0.47, Z0, 3, 0.8);
      for (const s of [-1, 1]) { box(w + 0.6, 0.5, 0.2, wallC, X0, eave + 0.65, Z0 + s * (d / 2 + 0.2), 3, 0.9); box(0.2, 0.5, d + 0.6, wallC, X0 + s * (w / 2 + 0.2), eave + 0.65, Z0, 3, 0.9); }
      // a wood-clad box round the front door
      box(3.2, eave, 0.3, C.door, X0 + frontDoorX, eave / 2, bz1 + 0.15, 4, 0.92, { sx: 1 });
      solids.push({ x: X0 + frontDoorX - 1.35, z: bz1 + 0.15, hx: 0.25, hz: 0.18, ry: 0, top: eave, st: 4 });
      solids.push({ x: X0 + frontDoorX + 1.35, z: bz1 + 0.15, hx: 0.25, hz: 0.18, ry: 0, top: eave, st: 4 });
      return eave + 0.9;
    }
    if (D.roof === 'hip') {
      const rise = (rd / 2) * D.pitch, ridgeHalf = Math.max(0.1, (rw - rd) / 2);
      for (let x = bx0 + 0.3; x < bx1; x += 0.6) { const half = Math.min(rd / 2, Math.max(0.2, rd / 2 - Math.max(0, Math.abs(x - X0) - ridgeHalf))); const hh = half * D.pitch; P({ geo: gableTri(half * 2, hh, 0.05), color: TIMBER, x, y: eave, z: Z0, ry: Math.PI / 2, st: 3, k: 0.05 + 0.3 * (x - bx0) / w, end: 4 }); }
      P({ geo: hipRoof(rw, rd, rise, 0.02), color: OSB, x: X0, y: eave, z: Z0, st: 3, k: 0.5 });
      P({ geo: hipRoof(rw + 0.04, rd + 0.04, rise + 0.03, 0.05), color: C.roof, x: X0, y: eave + 0.02, z: Z0, st: 3, k: 0.85 });
      box(rw, 0.18, 0.04, C.trim, X0, eave - 0.06, Z0 + rd / 2, 3, 0.9); box(rw, 0.18, 0.04, C.trim, X0, eave - 0.06, Z0 - rd / 2, 3, 0.9);
      box(0.04, 0.18, rd, C.trim, X0 - rw / 2, eave - 0.06, Z0, 3, 0.9); box(0.04, 0.18, rd, C.trim, X0 + rw / 2, eave - 0.06, Z0, 3, 0.9);
      box(rw, 0.02, rd, 0xe8e4da, X0, eave - 0.14, Z0, 3, 0.92);                // the soffit under the eaves
      return eave + rise;
    }
    // gable, steep, metal: the ridge runs along x (across the front)
    const pitch = D.pitch, rise = (d / 2 + OV) * pitch, ang = Math.atan(pitch), slopeL = (d / 2 + OV) / Math.cos(ang);
    for (let x = bx0 + 0.05; x <= bx1 - 0.05 + 1e-6; x += 0.6) P({ geo: gableTri(d + 2 * OV, rise, 0.045), color: TIMBER, x, y: eave, z: Z0, ry: Math.PI / 2, st: 3, k: 0.05 + 0.3 * (x - bx0) / w, end: 4 });
    for (const s of [-1, 1]) {
      // the sheathing, then the roof in rows from the eave up
      const cz = Z0 + s * (d / 2 + OV) / 2, cy = eave + rise / 2;
      P({ geo: B(rw, 0.03, slopeL), color: OSB, x: X0, y: cy, z: cz, rx: s * ang, st: 3, k: 0.45 + 0.05 * (s + 1) });
      const rows = 4;
      for (let r = 0; r < rows; r++) {
        const t0 = r / rows, t1 = (r + 1) / rows, tm = (t0 + t1) / 2;
        const zz = Z0 + s * (d / 2 + OV) * (1 - tm), yy = eave + rise * tm + 0.04;
        P({ geo: B(rw + 0.06, 0.05, slopeL / rows + 0.02), color: C.roof, x: X0, y: yy, z: zz, rx: s * ang, st: 3, k: 0.6 + 0.35 * (r + 1) / rows });
      }
      if (D.roof === 'metal') for (let x = bx0 - OV + 0.2; x < bx1 + OV; x += 0.45) P({ geo: B(0.03, 0.05, slopeL), color: shade(C.roof, 1.3), x, y: cy + 0.07, z: cz, rx: s * ang, st: 3, k: 0.97 });
      // fascia along the eave
      box(rw, 0.2, 0.04, C.trim, X0, eave - 0.05, Z0 + s * (d / 2 + OV), 3, 0.97);
    }
    box(rw + 0.08, 0.08, 0.2, shade(C.roof, 0.8), X0, eave + rise + 0.04, Z0, 3, 0.99);          // the ridge cap
    // the two gable ends: walls up into the roof (in the wall stage), and their rake boards
    for (const s of [-1, 1]) {
      P({ geo: gableTri(d, d / 2 * pitch, T), color: wallC, x: X0 + s * (w / 2 - T / 2), y: eave, z: Z0, ry: Math.PI / 2, st: 4, k: 0.85 });
      for (const q of [-1, 1]) P({ geo: B(0.05, 0.2, slopeL), color: C.trim, x: X0 + s * (rw / 2), y: eave + rise / 2, z: Z0 + q * (d / 2 + OV) / 2, rx: q * ang, st: 3, k: 0.97 });
    }
    // the Victorian's front cross gable over the left bay
    if (D.roof === 'steep') {
      const cw = 4.2, cx = X0 - w / 4, cr = (cw / 2 + OV) * pitch, cl = (cw / 2 + OV) / Math.cos(ang), zf = bz1 + OV, zb = Z0;
      for (const s of [-1, 1]) P({ geo: B(cl, 0.05, zf - zb), color: C.roof, x: cx + s * (cw / 2 + OV) / 2, y: eave + cr / 2 + 0.05, z: (zf + zb) / 2, rz: -s * ang, st: 3, k: 0.96 });
      P({ geo: gableTri(cw, cw / 2 * pitch, 0.2), color: wallC, x: cx, y: eave, z: bz1 - 0.1, st: 4, k: 0.88 });
      // fish-scale shingles in the gable (a band of a second colour) and a round window
      P({ geo: gableTri(cw * 0.7, cw * 0.35 * pitch, 0.03), color: C.trim, x: cx, y: eave + 0.25, z: bz1 + 0.02, st: 5, k: 0.4 });
      P({ geo: CY(0.35, 0.35, 0.04, 20), color: 0xffffff, x: cx, y: eave + 0.9, z: bz1 + 0.05, rx: Math.PI / 2, st: 4, k: 0.9, m: 'glass' });
    }
    return eave + rise;
  };
  const roofTop = roofParts();

  // ---- the chimney, the tower, the porch, the garage ----
  if (D.chimney) {
    const cx = bx0 - 0.45, cz = Z0, stone = D.stone, col = stone ? 0x8a857a : 0x8a4a34, hh = roofTop + 0.9;
    const g0 = groundY(cx, cz);
    for (let y = g0, i = 0; y < hh; y += 0.5, i++) box(stone ? 1.5 : 1.2, Math.min(0.5, hh - y), stone ? 1.7 : 1.0, i % 2 ? col : shade(col, 0.9), cx - (stone ? 0.15 : 0), y + Math.min(0.5, hh - y) / 2, cz, 4, 0.1 + 0.8 * (y - g0) / (hh - g0));
    box(stone ? 1.3 : 1.05, 0.12, stone ? 1.5 : 0.9, 0x5b5f66, cx - (stone ? 0.15 : 0), hh + 0.06, cz, 4, 0.98);
    solids.push({ x: cx - (stone ? 0.15 : 0), z: cz, hx: stone ? 0.75 : 0.6, hz: stone ? 0.85 : 0.5, ry: 0, top: hh, st: 4 });
    // the hearth inside
    box(1.6, 1.1, 0.4, stone ? 0x8a857a : 0x8a4a34, bx0 + T + 0.2, 0.55, cz, 5, 0.2);
    box(0.9, 0.7, 0.1, 0x1a1a1c, bx0 + T + 0.42, 0.45, cz, 5, 0.25, { ry: Math.PI / 2 });
  }
  if (D.turret) {
    const r = 1.7, tx = bx1 - 1.2, tz = bz1 - 0.6, hh = top + 1.2;
    for (let s = 0; s < n; s++) P({ geo: CY(r, r, s === n - 1 ? hh - s * SH : SH, 16), color: wallC, x: tx, y: s * SH + (s === n - 1 ? hh - s * SH : SH) / 2, z: tz, st: 4, k: 0.3 + 0.3 * s });
    for (let s = 0; s < n; s++) for (let i = 0; i < 4; i++) { const a = -Math.PI / 4 + i * Math.PI / 4; P({ geo: B(0.75, 1.3, 0.04), color: 0xffffff, x: tx + Math.sin(a) * (r + 0.01), y: s * SH + 1.6, z: tz + Math.cos(a) * (r + 0.01), ry: a, st: 4, k: 0.8, m: 'glass' }); P({ geo: B(0.9, 0.08, 0.1), color: C.trim, x: tx + Math.sin(a) * (r + 0.04), y: s * SH + 0.92, z: tz + Math.cos(a) * (r + 0.04), ry: a, st: 4, k: 0.85 }); }
    P({ geo: new THREE.ConeGeometry(r + 0.35, 3.8, 16), color: C.roof, x: tx, y: hh + 1.9, z: tz, st: 3, k: 0.98 });
    P({ geo: CY(0.03, 0.03, 0.9, 6), color: 0x3a3d42, x: tx, y: hh + 4.2, z: tz, st: 5, k: 0.9 });
    box(2 * r + 0.3, 0.15, 2 * r + 0.3, C.trim, tx, hh, tz, 4, 0.9);
    solids.push({ x: tx, z: tz, hx: r * 0.9, hz: r * 0.9, ry: 0, top: hh, st: 4 });
  }
  // porches: a deck one step down, posts, a roof, a rail
  const porch = (x0, x1, z0, z1, kind) => {
    const pd = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = -0.18;
    const th = y - slabBot;
    box(x1 - x0, th, pd, kind === 'gable' ? 0x8a857a : CONCRETE, cx, y - th / 2, cz, 1, 0.9);
    box(x1 - x0, 0.04, pd, kind === 'gable' || D.old ? 0x9a7a56 : 0xb7b3aa, cx, y + 0.02, cz, 5, 0.1);
    slabs.push({ x: cx, z: cz, hx: (x1 - x0) / 2, hz: pd / 2, y: y + 0.04 });
    const ph = n > 1 ? 2.75 : CH, posts = Math.max(2, Math.round((x1 - x0) / 2.6) + 1);
    for (let i = 0; i < posts; i++) {
      const x = x0 + 0.2 + (x1 - x0 - 0.4) * i / (posts - 1);
      if (kind === 'gable') { box(0.55, 1.0, 0.55, 0x8a857a, x, y + 0.5, z1 - 0.3, 2, 0.6); P({ geo: CY(0.13, 0.2, ph - 1.0, 4), color: C.trim, x, y: y + 1.0 + (ph - 1.0) / 2, z: z1 - 0.3, ry: Math.PI / 4, st: 2, k: 0.7 }); }
      else P({ geo: kind === 'portico' ? CY(0.15, 0.17, ph, 16) : B(0.16, ph, 0.16), color: C.trim, x, y: y + ph / 2, z: z1 - 0.3, st: 2, k: 0.7 });
      solids.push({ x, z: z1 - 0.3, hx: 0.2, hz: 0.2, ry: 0, top: y + ph, st: 2 });
    }
    // the roof over it
    const ry0 = y + ph;
    if (kind === 'gable' || kind === 'portico') {
      const pw = x1 - x0 + 0.5, rr = pw / 2 * 0.55, al = Math.atan(0.55), sl = (pw / 2) / Math.cos(al);
      box(pw, 0.25, pd + 0.4, C.trim, cx, ry0 + 0.12, cz + 0.1, 3, 0.5);
      for (const s of [-1, 1]) P({ geo: B(sl, 0.06, pd + 0.5), color: C.roof, x: cx + s * pw / 4, y: ry0 + 0.25 + rr / 2, z: cz + 0.15, rz: -s * al, st: 3, k: 0.92 });
      P({ geo: gableTri(pw, rr, 0.12), color: kind === 'portico' ? C.trim : wallC, x: cx, y: ry0 + 0.25, z: z1 + 0.1, st: 4, k: 0.95 });
    } else {
      const al = Math.atan(0.25), sl = (pd + 0.4) / Math.cos(al);
      box(x1 - x0 + 0.2, 0.22, 0.18, C.trim, cx, ry0 + 0.1, z1 - 0.3, 3, 0.4);
      P({ geo: B(x1 - x0 + 0.5, 0.06, sl), color: C.roof, x: cx, y: ry0 + 0.32 + (pd + 0.4) * 0.25 / 2, z: cz + 0.1, rx: al, st: 3, k: 0.93 });
      box(x1 - x0, 0.02, pd, 0xe8e4da, cx, ry0 - 0.01, cz, 3, 0.94);
    }
    // a rail between the posts, left open in the middle for the steps
    for (const s of [-1, 1]) {
      const a = s < 0 ? x0 + 0.3 : cx + 1.0, b = s < 0 ? cx - 1.0 : x1 - 0.3;
      if (b - a < 0.4) continue;
      box(b - a, 0.06, 0.08, C.trim, (a + b) / 2, y + 0.95, z1 - 0.3, 5, 0.5);
      for (let x = a + 0.08; x < b; x += 0.14) box(0.035, 0.85, 0.035, C.trim, x, y + 0.5, z1 - 0.3, 5, 0.5);
      solids.push({ x: (a + b) / 2, z: z1 - 0.3, hx: (b - a) / 2, hz: 0.08, ry: 0, top: y + 1.0, st: 5 });
    }
    // the steps down to the walk
    for (let i = 0; i < 3; i++) { const sy = y - (i + 1) * 0.12, gy = groundY(cx, z1 + 0.3 * i); if (sy < gy) break; box(2.0, sy - gy + 0.12, 0.3, CONCRETE, cx, (sy + gy) / 2, z1 + 0.15 + 0.3 * i, 1, 0.95); }
  };
  if (D.porch === 'front') porch(bx0 + 1.5, bx1 - 1.5, bz1, bz1 + 2.4, 'shed');
  if (D.porch === 'full' || D.porch === 'wrap') porch(bx0, D.turret ? bx1 - 3.0 : bx1, bz1, bz1 + 2.6, 'shed');
  if (D.porch === 'gable') porch(X0 + frontDoorX - 2.6, X0 + frontDoorX + 2.6, bz1, bz1 + 2.6, 'gable');
  if (D.porch === 'portico') porch(X0 + frontDoorX - 1.4, X0 + frontDoorX + 1.4, bz1, bz1 + 1.8, 'portico');
  if (D.porch !== 'portico' && D.porch !== 'gable' && D.porch !== 'front' && D.porch !== 'full' && D.porch !== 'wrap') {
    // (no porch: a stoop)
    box(1.6, 0.5, 1.2, CONCRETE, X0 + frontDoorX, -0.25, bz1 + 0.6, 1, 0.95); slabs.push({ x: X0 + frontDoorX, z: bz1 + 0.6, hx: 0.8, hz: 0.6, y: 0 });
  }
  if (garage) {
    const gx0 = bx1, gx1 = bx1 + gw, gz0 = bz1 - gd, gz1 = bz1, gy = -0.12, gh = 2.75;
    run(gx0, gz1, gx1, gz1, gy, gh, 0, 1, [{ c: gw / 2, w: 4.9, y0: 0, y1: 2.2, kind: 'garage' }], { k: 0.2, kc: 0.2, noShutter: true });
    run(gx1, gz1, gx1, gz0, gy, gh, 1, 0, [win(gd / 2)], { k: 0.3, kc: 0.3, noShutter: true });
    run(gx1, gz0, gx0, gz0, gy, gh, 0, -1, [], { k: 0.35, kc: 0.35 });
    box(gw - T, 0.03, gd - T, CEIL, (gx0 + gx1) / 2, gy + gh, (gz0 + gz1) / 2, 4, 0.5);
    if (D.future) {
      // the future house's garage: a flat roof with a thin silver edge and a gold light line, like the house
      box(gw + 0.5, 0.28, gd + 0.5, C.roof, (gx0 + gx1) / 2, gy + gh + 0.14, (gz0 + gz1) / 2, 3, 0.6);
      box(gw + 0.56, 0.08, gd + 0.56, 0xc3c8cf, (gx0 + gx1) / 2, gy + gh + 0.3, (gz0 + gz1) / 2, 3, 0.9);
      box(gw + 0.5, 0.05, 0.04, 0xffc94a, (gx0 + gx1) / 2, gy + gh + 0.05, gz1 + 0.27, 5, 0.6, { m: 'light' });
    }
    // its own gable roof, the ridge running front to back
    if (!D.future) {
    const pitch = 0.45, ang = Math.atan(pitch), rise = (gw / 2 + 0.4) * pitch, sl = (gw / 2 + 0.4) / Math.cos(ang), cx = (gx0 + gx1) / 2, cz = (gz0 + gz1) / 2 + 0.2;
    for (let z = gz0 + 0.1; z <= gz1 + 0.01; z += 0.6) P({ geo: gableTri(gw + 0.8, rise, 0.045), color: TIMBER, x: cx, y: gy + gh, z, st: 3, k: 0.05 + 0.3 * (z - gz0) / gd, end: 4 });
    for (const s of [-1, 1]) P({ geo: B(sl, 0.06, gd + 0.9), color: C.roof, x: cx + s * (gw / 2 + 0.4) / 2, y: gy + gh + rise / 2 + 0.03, z: cz, rz: -s * ang, st: 3, k: 0.9 });
    P({ geo: gableTri(gw, gw / 2 * pitch, T), color: wallC, x: cx, y: gy + gh, z: gz1 - T / 2, st: 4, k: 0.9 });
    box(0.2, 0.1, gd + 0.9, shade(C.roof, 0.8), cx, gy + gh + rise + 0.03, cz, 3, 0.99);
    }
    const cx = (gx0 + gx1) / 2;
    // a workbench and shelves inside
    box(2.4, 0.9, 0.7, TIMBER2, cx, gy + 0.45, gz0 + 0.6, 5, 0.6); solids.push({ x: cx, z: gz0 + 0.6, hx: 1.2, hz: 0.35, ry: 0, top: gy + 0.9, st: 5 });
    floors.push({ x: cx, z: (gz0 + gz1) / 2, hx: gw / 2 - 0.15, hz: gd / 2 - 0.15, y: gy, ceil: gy + gh, st: 1 });
  }

  // ---- the future house: light lines, silver columns, a glass rail and sky dome on the roof, the fireworks launcher ----
  let launcher = null;
  if (D.future) {
    const deckY = eave + 0.5, para = eave + 0.9, GOLDL = 0xffc94a, REDL = 0xff3048, SILV = 0xc3c8cf;
    // gold light lines round the house between the storeys and along the top of the parapet, a red one along the base
    const ring = (y, color, k, out = 0.03) => {
      box(w + 2 * out, 0.06, 0.05, color, X0, y, bz1 + out, 5, k, { m: 'light' }); box(w + 2 * out, 0.06, 0.05, color, X0, y, bz0 - out, 5, k, { m: 'light' });
      box(0.05, 0.06, d + 2 * out, color, bx0 - out, y, Z0, 5, k, { m: 'light' }); box(0.05, 0.06, d + 2 * out, color, bx1 + out, y, Z0, 5, k, { m: 'light' });
    };
    for (let s2 = 1; s2 < n; s2++) ring(s2 * SH - 0.12, GOLDL, 0.6);
    ring(para - 0.1, GOLDL, 0.62, 0.32);
    ring(0.12, REDL, 0.64);
    // round silver columns standing proud of the four corners, from the ground to above the parapet, with a gold cap
    for (const [x, z] of [[bx0, bz0], [bx1, bz0], [bx0, bz1], [bx1, bz1]]) {
      const g0 = Math.min(0, groundY(x, z)), h = para + 0.4 - g0;
      P({ geo: CY(0.32, 0.32, h, 20), color: SILV, x, y: g0 + h / 2, z, st: 4, k: 0.7 });
      P({ geo: CY(0.36, 0.36, 0.12, 20), color: C.trim, x, y: g0 + h + 0.06, z, st: 5, k: 0.7 });
      P({ geo: CY(0.05, 0.05, h - 0.4, 8), color: GOLDL, x: x + Math.sign(x - X0) * 0.24, y: g0 + h / 2, z: z + Math.sign(z - Z0) * 0.24, st: 5, k: 0.71, m: 'light' });
      solids.push({ x, z, hx: 0.34, hz: 0.34, ry: 0, top: g0 + h, st: 4 });
    }
    // a swept canopy over the front door: a curved silver shell (an arc swept across the door) with a gold edge light
    {
      const sh = new THREE.Shape(), R = 4.0, a0 = Math.PI / 2 - 0.6, a1 = Math.PI / 2, t = 0.1;   // 2.3 m out, dropping 0.7 m
      for (let i = 0; i <= 16; i++) { const a = a0 + (a1 - a0) * i / 16; const px = Math.cos(a) * R, py = Math.sin(a) * R; if (i) sh.lineTo(px, py); else sh.moveTo(px, py); }
      for (let i = 16; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 16; sh.lineTo(Math.cos(a) * (R - t), Math.sin(a) * (R - t)); }
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 4.2, bevelEnabled: false, curveSegments: 1 });
      geo.translate(-Math.cos(a1) * R, -Math.sin(a1) * R, -2.1);                       // the shell's inner (house) end at the origin
      P({ geo, color: SILV, x: X0 + frontDoorX, y: 3.05, z: bz1 + 0.3, ry: -Math.PI / 2, st: 4, k: 0.95 });
      box(4.2, 0.05, 0.06, GOLDL, X0 + frontDoorX, 3.05 + Math.sin(a0) * R - Math.sin(a1) * R - 0.02, bz1 + 0.3 + Math.cos(a0) * R - Math.cos(a1) * R, 5, 0.75, { m: 'light' });
    }
    // light posts along the front walk
    for (let z = bz1 + 3; z < LOT_HALF - 1; z += 3) for (const s2 of [-1, 1]) { const x = X0 + frontDoorX + s2 * 1.0, g = groundY(x, z); P({ geo: CY(0.06, 0.08, 0.7, 12), color: SILV, x, y: g + 0.35, z, st: 5, k: 0.2 }); P({ geo: CY(0.09, 0.09, 0.12, 12), color: GOLDL, x, y: g + 0.76, z, st: 5, k: 0.21, m: 'light' }); }
    // the roof deck: a glass rail on the parapet, the sky dome over the back right, the launcher at the front left
    for (const s2 of [-1, 1]) {
      box(w + 0.6, 0.9, 0.03, 0xffffff, X0, para + 0.45, Z0 + s2 * (d / 2 + 0.2), 5, 0.66, { m: 'glass' });
      box(0.03, 0.9, d + 0.6, 0xffffff, X0 + s2 * (w / 2 + 0.2), para + 0.45, Z0, 5, 0.66, { m: 'glass' });
      box(w + 0.66, 0.06, 0.08, SILV, X0, para + 0.92, Z0 + s2 * (d / 2 + 0.2), 5, 0.67); box(0.08, 0.06, d + 0.66, SILV, X0 + s2 * (w / 2 + 0.2), para + 0.92, Z0, 5, 0.67);
    }
    {
      const dx = bx1 - 3.4, dz = Z0 - 0.6, R = 2.4;
      P({ geo: CY(R + 0.2, R + 0.3, 0.3, 32), color: SILV, x: dx, y: deckY + 0.15, z: dz, st: 3, k: 0.9 });
      P({ geo: new THREE.SphereGeometry(R, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), color: 0xffffff, x: dx, y: deckY + 0.3, z: dz, st: 4, k: 0.9, m: 'glass' });
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; P({ geo: new THREE.TorusGeometry(R + 0.01, 0.035, 6, 32, Math.PI / 2), color: SILV, x: dx, y: deckY + 0.3, z: dz, ry: a, rz: 0, rx: 0, st: 4, k: 0.91 }); }
      P({ geo: new THREE.TorusGeometry(R + 0.22, 0.05, 6, 40), color: GOLDL, x: dx, y: deckY + 0.32, z: dz, rx: Math.PI / 2, st: 5, k: 0.68, m: 'light' });
      // inside the dome: two loungers and a little table
      for (const s2 of [-1, 1]) box(0.7, 0.35, 1.8, 0xf4f4f0, dx + s2 * 0.8, deckY + 0.48, dz, 5, 0.69);
      P({ geo: CY(0.3, 0.3, 0.5, 16), color: C.trim, x: dx, y: deckY + 0.55, z: dz + 0.9, st: 5, k: 0.69 });
    }
    {
      // the fireworks launcher: a round silver plinth, a turntable, and a tilted rack of nine red and gold tubes
      const lx = bx0 + 2.2, lz = bz1 - 2.0, y0 = deckY + 0.3;
      P({ geo: CY(0.9, 1.0, 0.3, 24), color: SILV, x: lx, y: deckY + 0.15, z: lz, st: 4, k: 0.95 });
      P({ geo: CY(0.75, 0.75, 0.18, 24), color: 0x3a3d42, x: lx, y: y0 + 0.09, z: lz, st: 5, k: 0.8 });
      box(1.1, 0.5, 0.8, C.trim, lx, y0 + 0.43, lz, 5, 0.8);
      const tilt = 0.26;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const ox = (i - 1) * 0.3, oz = (j - 1) * 0.3, L = 1.1, cy = y0 + 0.68 + L / 2 * Math.cos(tilt), cz = lz + oz + L / 2 * Math.sin(tilt);
        P({ geo: CY(0.12, 0.12, L, 16), color: (i + j) % 2 ? 0xc8102e : C.trim, x: lx + ox, y: cy, z: cz, rx: tilt, st: 5, k: 0.82 });
        P({ geo: CY(0.09, 0.09, 0.02, 16), color: 0x15161a, x: lx + ox + 0, y: y0 + 0.68 + L * Math.cos(tilt) + 0.005, z: lz + oz + L * Math.sin(tilt), rx: tilt, st: 5, k: 0.83 });
      }
      launcher = { x: lx, y: y0 + 0.68 + 1.1 * Math.cos(tilt), z: lz + 1.1 * Math.sin(tilt), tilt };
    }
  }

  // ---- the furniture and the kitchen (finishing) ----
  const furn = (w2, h, d2, color, x, y, z, k, solid = true, ry = 0) => { box(w2, h, d2, color, x, y + h / 2, z, 5, k, { ry }); if (solid) solids.push({ x, z, hx: w2 / 2, hz: d2 / 2, ry, top: y + h, st: 5 }); };
  {
    const fz = (zMid + bz1) / 2, lx = n > 1 ? X0 + 1.0 : X0 - w * 0.2;
    // the living room: sofa facing the TV on the right-hand wall, a rug and a coffee table
    const sofaX = X0 + w / 2 - 4.6;
    furn(0.9, 0.45, 2.4, 0x5b6a7a, sofaX, 0, fz, 0.3); box(0.25, 0.45, 2.4, 0x4f5d6c, sofaX - 0.35, 0.65, fz, 5, 0.3);
    furn(1.6, 0.02, 2.2, 0xc9b28a, sofaX + 1.4, 0.02, fz, 0.32, false); furn(0.6, 0.42, 1.1, TIMBER2, sofaX + 1.3, 0, fz, 0.34);
    furn(0.45, 0.55, 1.8, 0x2b2d31, X0 + w / 2 - T - 0.3, 0, fz, 0.36); box(0.06, 0.75, 1.3, 0x111214, X0 + w / 2 - T - 0.3, 1.0, fz, 5, 0.37);
    // the kitchen along the back wall (counters, sink, stove, a fridge) and the table
    const kx0 = X0 + 0.7, kx1 = bx1 - T - 0.1;
    if (kx1 - kx0 > 2) {
      furn(kx1 - kx0, 0.9, 0.62, 0xf2efe6, (kx0 + kx1) / 2, 0, bz0 + T + 0.31, 0.5); box(kx1 - kx0, 0.04, 0.64, 0x3a3d42, (kx0 + kx1) / 2, 0.92, bz0 + T + 0.31, 5, 0.52);
      box(0.6, 0.02, 0.4, 0xb9bdc2, (kx0 + kx1) / 2, 0.945, bz0 + T + 0.31, 5, 0.53);
      box(kx1 - kx0, 0.7, 0.35, 0xf2efe6, (kx0 + kx1) / 2, 1.85, bz0 + T + 0.18, 5, 0.54);
      furn(0.85, 1.85, 0.75, 0xc9ccd0, kx1 - 0.45, 0, bz0 + T + 0.9, 0.55);
      furn(1.6, 0.76, 0.9, TIMBER2, (kx0 + kx1) / 2 - 0.3, 0, (bz0 + zMid) / 2 + 0.4, 0.56);
      for (const s of [-1, 1]) for (const q of [-0.4, 0.4]) furn(0.42, 0.45, 0.42, TIMBER, (kx0 + kx1) / 2 - 0.3 + q, 0, (bz0 + zMid) / 2 + 0.4 + s * 0.75, 0.57, false);
    }
    // bedrooms: one downstairs in the back left (one storey) or two upstairs
    const bed = (x, y, z, k) => { furn(1.6, 0.5, 2.1, 0xf4f2ee, x, y, z, k); box(1.6, 0.06, 1.5, 0x6a8fb5, x, y + 0.53, z + 0.25, 5, k); box(1.7, 1.0, 0.08, TIMBER2, x, y + 0.5, z - 1.05, 5, k); box(1.2, 0.14, 0.4, 0xffffff, x, y + 0.6, z - 0.75, 5, k); furn(0.45, 0.5, 0.4, TIMBER2, x + 1.1, y, z - 0.8, k, false); };
    if (n === 1) bed(X0 - w / 4, 0, bz0 + T + 1.15, 0.7);
    else { bed(X0 - w / 4 + 0.6, SH, bz0 + T + 1.15, 0.7); bed(X0 + w / 4, SH, bz0 + T + 1.15, 0.72); furn(1.4, 0.45, 0.8, 0x7a8f6a, X0 + w / 4, SH, (zMid + bz1) / 2, 0.74); }
    void lx;
    // lights in the ceilings
    for (let s = 0; s < n; s++) for (const [x, z] of [[X0 - w / 4, (zMid + bz1) / 2], [X0 + w / 4, (zMid + bz1) / 2], [X0 - w / 4, (zMid + bz0) / 2], [X0 + w / 4, (zMid + bz0) / 2]]) P({ geo: CY(0.22, 0.22, 0.05, 18), color: 0xfff4dc, x, y: s * SH + CH - 0.03, z, st: 5, k: 0.8, m: 'light' });
  }

  // ---- the yard ----
  const front = bz1 + (D.porch && D.porch !== 'portico' ? 2.6 : 1.4);
  const drive = garage ? { x: bx1 + gw / 2, w: 5.4, z0: bz1 } : { x: bx1 + 2.0, w: 3.2, z0: bz1 - 6 };
  {
    // the driveway and the front walk (concrete, laid on the ground)
    const strip = (x, wdt, z0, z1, k, col = CONCRETE) => { const N = Math.max(1, Math.round((z1 - z0) / 3)); for (let i = 0; i < N; i++) { const za = z0 + (z1 - z0) * i / N, zb = z0 + (z1 - z0) * (i + 1) / N, zm = (za + zb) / 2, gy = Math.max(groundY(x - wdt / 2, zm), groundY(x + wdt / 2, zm), groundY(x, za), groundY(x, zb)); box(wdt, 0.12, zb - za + 0.02, col, x, gy + 0.02, zm, 5, k, { ground: true }); } };
    strip(drive.x, drive.w, drive.z0, LOT_HALF, 0.0);
    strip(X0 + frontDoorX, 1.2, front, LOT_HALF, 0.05);
    // the mailbox at the front, the house number on it
    { const x = X0 + frontDoorX + 1.4, z = LOT_HALF - 0.6, g = groundY(x, z); box(0.1, 1.05, 0.1, 0x3a3d42, x, g + 0.52, z, 5, 0.1); box(0.25, 0.25, 0.48, 0x2b2d31, x, g + 1.15, z, 5, 0.1); P({ geo: B(0.03, 0.12, 0.08), color: 0xd0202e, x: x + 0.14, y: g + 1.25, z: z - 0.1, st: 5, k: 0.1 }); }
    if (extras.garden) {
      // flower beds along the front, shrubs (the trees are added by homedepot.js with the shared tree builder)
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? bx0 + 0.3 : X0 + frontDoorX + 1.0, x1 = s < 0 ? X0 + frontDoorX - 1.0 : (D.turret ? bx1 - 3 : bx1) - 0.3;
        if (x1 - x0 < 1) continue;
        const z = front + 0.7, g = groundY((x0 + x1) / 2, z);
        box(x1 - x0, 0.15, 1.0, 0x4a3524, (x0 + x1) / 2, g + 0.05, z, 5, 0.85, { ground: true });
        for (let x = x0 + 0.4; x < x1; x += 0.9) { P({ geo: new THREE.IcosahedronGeometry(0.42, 1), color: 0x3e6e32, x, y: g + 0.45, z, st: 5, k: 0.86 }); P({ geo: new THREE.IcosahedronGeometry(0.12, 0), color: [0xd0202e, 0xf2c12e, 0xff6fb5, 0x7a3fb0][((x * 7) | 0) & 3], x: x + 0.2, y: g + 0.75, z: z + 0.2, st: 5, k: 0.87 }); }
      }
    }
    if (extras.pool) {
      // a pool in the back yard: coping, blue water, two loungers
      const pw = 8, pd = 4, px = X0 - 1, pz = bz0 - 5.0, g = Math.max(groundY(px - pw / 2, pz), groundY(px + pw / 2, pz), groundY(px, pz - pd / 2), groundY(px, pz + pd / 2)) + 0.12;
      for (const s of [-1, 1]) { box(pw + 1.2, 0.14, 0.6, 0xe6e1d6, px, g, pz + s * (pd / 2 + 0.3), 5, 0.9, { ground: true }); box(0.6, 0.14, pd, 0xe6e1d6, px + s * (pw / 2 + 0.3), g, pz, 5, 0.9, { ground: true }); }
      P({ geo: B(pw, 0.04, pd), color: 0x3fb6d8, x: px, y: g - 0.04, z: pz, st: 5, k: 0.95, m: 'light', pool: true });
      for (const s of [-1, 1]) { box(0.7, 0.3, 1.9, 0xf4f4f0, px + s * 2.0, g + 0.2, pz + pd / 2 + 1.7, 5, 0.96); box(0.7, 0.06, 0.6, 0xf4f4f0, px + s * 2.0, g + 0.55, pz + pd / 2 + 2.45, 5, 0.96, { rx: -0.6 }); }
      solids.push({ x: px, z: pz, hx: pw / 2, hz: pd / 2, ry: 0, top: g + 0.3, st: 5 });
    }
    if (extras.fence) {
      // a white picket fence round the lot, open at the drive and the walk
      const F = LOT_HALF - 0.3, gaps = [[drive.x - drive.w / 2 - 0.3, drive.x + drive.w / 2 + 0.3], [X0 + frontDoorX - 0.9, X0 + frontDoorX + 0.9]];
      const side = (ax, az, bx, bz, front2) => {
        const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, ry = Math.atan2(-uz, ux);
        for (let u = 0.1; u < L; u += 0.16) {
          const x = ax + ux * u, z = az + uz * u;
          if (front2 && gaps.some(([a, b]) => x > a && x < b)) continue;
          box(0.08, 1.0, 0.025, 0xffffff, x, groundY(x, z) + 0.5, z, 5, 0.97, { ry });
        }
        for (let u = 0; u < L; u += 2.4) { const x = ax + ux * u, z = az + uz * u; if (front2 && gaps.some(([a, b]) => x > a - 0.1 && x < b + 0.1)) continue; box(0.1, 1.15, 0.1, 0xffffff, x, groundY(x, z) + 0.57, z, 5, 0.97); }
        for (const y of [0.3, 0.8]) {
          let a = 0;
          const cuts = front2 ? gaps.map(([p, q]) => [(p - ax) / ux, (q - ax) / ux]).sort((p, q) => p[0] - q[0]) : [];
          for (const [p, q] of [...cuts, [L, L]]) { if (p - a > 0.2) { const x = ax + ux * (a + p) / 2, z = az + uz * (a + p) / 2; box(p - a, 0.06, 0.03, 0xffffff, x, groundY(x, z) + y, z + (front2 ? -0.03 : 0), 5, 0.97, { ry }); } a = q; }
        }
      };
      side(-F, F, F, F, true); side(-F, -F, F, -F, false); side(-F, -F, -F, F, false); side(F, -F, F, F, false);
    }
  }

  // ---- where things happen ----
  const spots = {
    door: { x: X0 + frontDoorX, z: front + 1.2 },
    // the display shelves on the living-room wall behind the sofa, the unpack stand beside them
    shelf: { x: X0 + w / 2 - 4.6 - 0.9, z: zMid + 0.12, yaw: 0, width: Math.min(3.6, w * 0.3), y: 0 },
    kiosk: { x: X0 + w / 2 - 2.6, z: zMid + 0.7, y: 0 },
    laydown: { x: -12.5, z: 11.5 },
    excavator: { x: bx0 - 3.5, z: bz0 - 2.5 },
    mixer: { x: bx1 + (garage ? gw : 0) + 4.2, z: Z0 + 2 },
    telehandler: { x: bx1 + (garage ? gw : 0) + 3.6, z: bz1 + 5.5 },
    car: { x: drive.x, z: garage ? bz1 + 3.5 : bz1 - 2.5 },
    drive,
    body: { x0: bx0, x1: bx1 + (garage ? gw : 0), z0: bz0, z1: bz1, X0, Z0, top: roofTop },
    launcher,
  };
  return { parts, solids, floors: floors.filter((f) => f.hx > 0), slabs, spots, design: D, colors: C, extras: { ...extras, garage }, top: roofTop };
}

// ---------------------------------------------------------------------------------------------------- shapes
// a triangle (a truss, a gable end) in the x-y plane, its base w wide at y = 0, its peak h high, t thick (along z)
export function gableTri(w, h, t) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2);
  return g;
}
// a hip roof over a w x d rectangle (w >= d), its ridge `rise` above the eaves, `t` thick
export function hipRoof(w, d, rise, t) {
  const r = Math.max(0.05, (w - d) / 2), hw = w / 2, hd = d / 2;
  const top = [[-r, rise, 0], [r, rise, 0]], E = [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd]];
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  const quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
  quad(E[3], E[2], top[1], top[0]);         // front
  quad(E[1], E[0], top[0], top[1]);         // back
  tri(E[0], E[3], top[0]);                  // left end
  tri(E[2], E[1], top[1]);                  // right end
  // the underside, a little lower, faced down (so it reads from below and from inside the attic)
  const n0 = pos.length;
  for (let i = 0; i < n0; i += 9) { const a = pos.slice(i, i + 3), b = pos.slice(i + 3, i + 6), c = pos.slice(i + 6, i + 9); for (const p of [a, c, b]) pos.push(p[0], p[1] - t, p[2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------------------------------- drawing it
// which parts show at build point p (0 = the site staked out .. 6 = finished): a part shows from its stage's k onward
// and goes once the stage `end` is over
export function partShows(q, p) {
  const s = Math.floor(p), f = p - s;
  if (q.end != null && q.end >= 0 && p >= q.end + 1) return false;
  if (q.end === -1) return false;
  return q.st < s || (q.st === s && q.k <= f + 1e-6);
}
// the build point from the share of the 30 minutes done (0..1)
export function buildPoint(frac) {
  let t = Math.max(0, Math.min(1, frac)), p = 0;
  for (let i = 0; i < STAGE_SHARE.length; i++) { if (t >= STAGE_SHARE[i]) { t -= STAGE_SHARE[i]; p++; } else { p += t / STAGE_SHARE[i]; return p; } }
  return 6;
}
