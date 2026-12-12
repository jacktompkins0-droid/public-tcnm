// sanantonio.js — downtown San Antonio as a big city (the owner, 9 Dec 2026: "In San Antonio I would like to make it be
// more of a big city, just like the real thing. There should be an Alamo, a diecast store, Red Store, Big Mart, Tool and Lumber,
// and the real things in San Antonio. I would like for there to be a Hyatt in San Antonio that I can book online.")
//
// Where: north of the station, on level ground at 9 m (route.js SITES.sanantonio, levelled in world.js). The Daylight
// Tunnel runs 19 m under the south-east corner. A street grid (route.js SA_GRID): seven avenues (x 210 .. 630) and four
// streets (z 1000 .. 1204), 11 m of roadway with 3.5 m sidewalks.
//
// THE RIVER WALK (route.js SA_RIVER): a channel cut 4.4 m below the streets, stone walls, a stone walk each side of the
// green water, cypress trees, cafe umbrellas, strings of lights, stairs down from the streets, and river barges going
// round the loop. Where a street crosses it, the street is a stone bridge with an arch over the water.
//
// The real places, at their real sizes and shapes (much nearer each other than in the real city):
//   THE ALAMO            the church with its curved parapet, the Long Barrack, the gardens, Alamo Plaza (closed to cars,
//                        as it is now) and the Cenotaph (the Spirit of Sacrifice)
//   HYATT REGENCY        on Alamo Plaza, across the avenue from the River Walk: sahyatt.js (you can book it on the phone)
//   TOWER OF THE AMERICAS  in Hemisfair: 229 m to the top of the mast, the top house at 170 m; ride the glass lifts up
//   TOWER LIFE BUILDING  the eight-sided brick tower with the green copper roof
//   SAN FERNANDO CATHEDRAL and MAIN PLAZA,  MARKET SQUARE (El Mercado),  FROST TOWER,  WESTON CENTRE,  MARRIOTT RIVERCENTER
//   ALAMO CITY DIE-CAST  a walk-in die-cast store on Houston Street (the game's own shop)
// and about seventy other towers and blocks, street trees and lamps, parked cars and traffic going round the blocks.
// The big stores (Big Mart, Red Store, The Tool and Lumber) are in the retail park south-east of the station (bigbox.js).
//
// Test hook: TCNM.saFx (places, near, update, riverAt, ride, checkClear, foot).
import * as THREE from 'three';
import { SITES, SA_GRID, SA_RIVER, saRiverDist } from './route.js';
import { addBlocker, addWalkable, addInterior, railsNear } from './world.js';
import { buildTower, buildBlock, groundMaterial, GROUND_TILE, facadeMaterial, facadeBox, facadePrism, ROOF_MAT, TRIM_MAT } from './gfx/city.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { makeWaterMaterial } from './gfx/water.js';
import { addLamp } from './gfx/nightlights.js';
import { roadCarFleet, ROADCAR_COLORS } from './gfx/roadcar.js';
import { broadleafGeometry, broadleafGeometryLow, treeField } from './gfx/trees.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { buildStore, productBaker, makeOf, extendShop } from './shop.js';
import { taperBoxGeo } from './shapes.js';
import { buildHyatt } from './sahyatt.js';

export const G = SITES.sanantonio.ground;                 // street level (9)
const { roadHalf: RH, walk: SW } = SA_GRID;
const ROW = RH + SW;                                      // half a street, centre line to building line (9)
const R = SA_RIVER.halfW, WR = 4.5;                       // the channel's walls and the water's edges, from the centre line
const WALK = SA_RIVER.walkY, WATER = SA_RIVER.waterY, BED = SA_RIVER.bed;
const ROAD_TOP = G + 0.06, PAVE_TOP = G + 0.14;
const SHEET = { x0: 196, x1: 641, z0: 986, z1: 1222 };    // the paved city (the land is level from x 188 to 642, z 986 to 1224)
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const WATER_MAT = makeWaterMaterial({ color: 0x2e6b5a, opacity: 0.9, shore: false });     // the River Walk's green water
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const C = {
  lime: 0xe6dcc2, limeDk: 0xcbbd9e, limeLt: 0xf2ead6, alamo: 0xdcd0b2, alamoDk: 0xb9aa8a, door: 0x4a3526, iron: 0x2a2d31,
  stone: 0xc9b99a, stoneDk: 0xa8977a, walk: 0xd8c8a8, kerb: 0xa9a59c, white: 0xf2f0ea, copper: 0x5f9a7c, brick: 0xa8583c,
  marble: 0xeeeae0, plant: 0x3f6f3a, umb: [0xd9402e, 0xe8b832, 0x2e9aa8, 0xd9536a, 0xe07a2e, 0x7a5fa8, 0x2f8f4a],
};

// ------------------------------------------------------------------ where things are
// the street grid as rectangles: roadway (half RH) and the whole right of way (half ROW)
const AVES = SA_GRID.avenues.map(([x, z0, z1]) => ({ x, z0, z1 }));
const STS = SA_GRID.streets.map(([z, x0, x1]) => ({ z, x0, x1 }));
// Alamo Plaza: the avenue in front of the Alamo is closed to cars between the two streets (as it is now) and paved
export const ALAMO_PLAZA = { x0: 560 - ROW, x1: 560 + ROW, z0: 1068 + ROW, z1: 1136 - ROW };
const inPlaza = (x, z) => x > ALAMO_PLAZA.x0 && x < ALAMO_PLAZA.x1 && z > ALAMO_PLAZA.z0 && z < ALAMO_PLAZA.z1;
function inRoad(x, z) {
  if (inPlaza(x, z)) return false;
  for (const a of AVES) if (Math.abs(x - a.x) < RH && z > a.z0 && z < a.z1) return true;
  for (const s of STS) if (Math.abs(z - s.z) < RH && x > s.x0 && x < s.x1) return true;
  return false;
}
function inROW(x, z) {
  for (const a of AVES) if (Math.abs(x - a.x) < ROW && z > a.z0 && z < a.z1) return true;
  for (const s of STS) if (Math.abs(z - s.z) < ROW && x > s.x0 && x < s.x1) return true;
  return false;
}
// inside the channel (square ends), or inside the water (half 4.5)
function inSeg(x, z, h) {
  for (const [x0, z0, x1, z1] of SA_RIVER.segs) if (x > Math.min(x0, x1) - h && x < Math.max(x0, x1) + h && z > Math.min(z0, z1) - h && z < Math.max(z0, z1) + h) return true;
  return false;
}
export const inChannel = (x, z, pad = 0) => inSeg(x, z, R + pad);
const inWater = (x, z) => inSeg(x, z, WR);
// every block between the streets: { x0, z0, x1, z1, i, j }
const COLS = [210, 280, 350, 420, 490, 560, 630], ROWS = [1000, 1068, 1136, 1204];
// the blocks given to the real places (each a rectangle inside a block; nothing else is built there)
export const SA_SITES = {
  marketSquare: { x0: 219, z0: 1009, x1: 271, z1: 1059, name: 'Market Square' },
  frost: { x0: 289, z0: 1009, x1: 341, z1: 1059, name: 'Frost Tower' },
  weston: { x0: 359, z0: 1009, x1: 411, z1: 1059, name: 'Weston Centre' },
  rivercenter: { x0: 569, z0: 1009, x1: 621, z1: 1059, name: 'Marriott Rivercenter' },
  cathedral: { x0: 219, z0: 1077, x1: 271, z1: 1127, name: 'San Fernando Cathedral' },
  mainPlaza: { x0: 289, z0: 1077, x1: 341, z1: 1127, name: 'Main Plaza' },
  island: { x0: 394, z0: 1099, x1: 446, z1: 1151, name: 'the River Walk island' },
  hyatt: { x0: 499, z0: 1077, x1: 551, z1: 1127, name: 'Hyatt Regency (sahyatt.js)' },
  hyattTerrace: { x0: 467, z0: 1077, x1: 481, z1: 1127, name: 'Hyatt River Walk terrace' },
  alamo: { x0: 569, z0: 1077, x1: 621, z1: 1127, name: 'The Alamo' },
  diecast: { x0: 221, z0: 1146, x1: 247, z1: 1166, name: 'Alamo City Die-Cast' },
  towerLife: { x0: 289, z0: 1145, x1: 341, z1: 1195, name: 'Tower Life Building' },
  hemisfair: { x0: 499, z0: 1145, x1: 551, z1: 1195, name: 'Hemisfair and the Tower of the Americas' },
  // (Dec 2026) two blocks of homes, built by apartments.js: a walk-in tower on the street north of the Hyatt, brick lofts
  // south of the Alamo
  aptNorth: { x0: 499, z0: 1009, x1: 551, z1: 1059, name: 'Alamo Plaza Residences (apartments.js)' },
  aptSouth: { x0: 569, z0: 1145, x1: 621, z1: 1195, name: 'Mission Lofts (apartments.js)' },
};
const inSite = (x0, z0, x1, z1) => Object.values(SA_SITES).some((s) => x0 < s.x1 && x1 > s.x0 && z0 < s.z1 && z1 > s.z0);
// the open railway near a lot (not the Daylight Tunnel, 19 m down)
function railGap(x0, z0, x1, z1) {
  let best = Infinity;
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
    const x = x0 + (x1 - x0) * i / 4, z = z0 + (z1 - z0) * j / 4;
    for (const e of railsNear(x, z, 40)) if (e.y > G - 6) best = Math.min(best, e.d);
  }
  return best;
}

export const TOWER_AM = { x: 525, z: 1172, shaft: 7.4, deckY: G + 170.5, top: G + 229 };   // Tower of the Americas (in Hemisfair)

// ================================================================== the city
export function buildSanAntonio(scene) {
  const root = new THREE.Group(); root.name = 'sanantonio'; scene.add(root);
  const rng = mulberry32(0x5a1836);                                    // (1836: the Alamo)
  const parts = [], lights = [], glass = [];                            // merged: painted parts, lamps and lit signs, glass
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y, z, ry, rx, rz });
  const foot = [];                                                     // [name, x0, z0, x1, z1] of everything solid, for checkClear
  const amenities = [];
  const env = { toast: null, moveTo: null, hold: null, charge: null, owns: null, give: null, clockHour: null, sleep: null, gameHours: null, openApp: null, floorY: G + 0.26 };
  const say = (m, t = 5000) => env.toast && env.toast(m, t);

  // ---------------------------------------------------------------- the ground: one cut of the city into cells
  // Cut lines at every edge (streets, the channel, the water, the plaza); each cell is one thing: water, river walk,
  // roadway or paving (and a cell over the channel inside a street is a bridge: river below, street on top).
  const xs = new Set([SHEET.x0, SHEET.x1]), zs = new Set([SHEET.z0, SHEET.z1]);
  for (const a of AVES) { xs.add(a.x - RH); xs.add(a.x + RH); xs.add(a.x - ROW); xs.add(a.x + ROW); zs.add(a.z0); zs.add(a.z1); }
  for (const s of STS) { zs.add(s.z - RH); zs.add(s.z + RH); zs.add(s.z - ROW); zs.add(s.z + ROW); xs.add(s.x0); xs.add(s.x1); }
  for (const [x0, z0, x1, z1] of SA_RIVER.segs) for (const h of [R, WR]) { xs.add(Math.min(x0, x1) - h); xs.add(Math.max(x0, x1) + h); zs.add(Math.min(z0, z1) - h); zs.add(Math.max(z0, z1) + h); }
  for (const k of [ALAMO_PLAZA.x0, ALAMO_PLAZA.x1]) xs.add(k); for (const k of [ALAMO_PLAZA.z0, ALAMO_PLAZA.z1]) zs.add(k);
  // the south-east corner: the main line and yard 10 cut across it, so the paving there follows the rails in small steps
  for (let x = 566; x < SHEET.x1; x += 3) xs.add(x);
  for (let z = 1192; z < SHEET.z1; z += 2) zs.add(z);
  const X = [...xs].filter((v) => v >= SHEET.x0 && v <= SHEET.x1).sort((a, b) => a - b), Z = [...zs].filter((v) => v >= SHEET.z0 && v <= SHEET.z1).sort((a, b) => a - b);
  const NX = X.length - 1, NZ = Z.length - 1;
  const cell = [];                                                     // cell[j][i] = { chan: 'water'|'walk'|null, top: 'road'|'pave'|null }
  for (let j = 0; j < NZ; j++) {
    const row = [];
    for (let i = 0; i < NX; i++) {
      const cx = (X[i] + X[i + 1]) / 2, cz = (Z[j] + Z[j + 1]) / 2, ch = inChannel(cx, cz);
      const chan = ch ? (inWater(cx, cz) ? 'water' : 'walk') : null;
      const top = ch && !inROW(cx, cz) ? null : inRoad(cx, cz) ? 'road' : 'pave';
      // no paving within 6 m of an open railway (the ballast and a margin); the Daylight Tunnel far below does not count
      if (!ch && cz > 1180 && cx > 560 && railGap(X[i], Z[j], X[i + 1], Z[j + 1]) < 6) { row.push({ chan: null, top: null }); continue; }
      row.push({ chan, top });
    }
    cell.push(row);
  }
  const C_ = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NZ ? null : cell[j][i]);
  // the drawn surfaces: quads in world space with the ground materials' world-tiled UVs and a tint
  const quads = { road: [], pave: [], walk: [], water: [] };
  const quad = (list, x0, z0, x1, z1, y) => list.push([x0, z0, x1, z1, y]);
  function sheetMesh(list, kind, tint, mat) {
    if (!list.length) return null;
    const pos = [], uv = [], col = [], idx = [], c = new THREE.Color(tint), tile = GROUND_TILE[kind] || 4;
    for (const [x0, z0, x1, z1, y] of list) {
      const b = pos.length / 3;
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { pos.push(x, y, z); uv.push(x / tile, z / tile); col.push(c.r, c.g, c.b); }
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat || groundMaterial(kind)); m.receiveShadow = true; root.add(m); return m;
  }
  const riverNear = (x0, z0, x1, z1) => Math.min(saRiverDist(x0, z0), saRiverDist(x1, z0), saRiverDist(x0, z1), saRiverDist(x1, z1), saRiverDist((x0 + x1) / 2, (z0 + z1) / 2));
  const runs = [];                                                     // walkables: [x0, z0, x1, z1, topY, under]
  for (let j = 0; j < NZ; j++) {
    let run = null;
    const flush = () => { if (run) runs.push(run); run = null; };
    for (let i = 0; i < NX; i++) {
      const c = cell[j][i], x0 = X[i], x1 = X[i + 1], z0 = Z[j], z1 = Z[j + 1];
      if (c.chan === 'water') quad(quads.water, x0, z0, x1, z1, WATER);
      if (c.chan === 'walk') quad(quads.walk, x0, z0, x1, z1, WALK);
      if (c.top) quad(quads[c.top], x0, z0, x1, z1, c.top === 'road' ? ROAD_TOP : PAVE_TOP);
      // a walkable floor where the land under it is dug down (the river walk; the street level over the channel's slope)
      let w = null;
      if (c.chan === 'walk' && !c.top) w = [WALK, null];
      else if (c.top && riverNear(x0, z0, x1, z1) < R + 17) w = [c.top === 'road' ? ROAD_TOP : PAVE_TOP, G - 2];
      if (c.chan === 'walk' && c.top) runs.push([x0, z0, x1, z1, WALK, null]);           // (the walk under a bridge)
      if (!w) { flush(); continue; }
      if (run && run[4] === w[0] && run[5] === w[1] && run[2] === x0) run[2] = x1; else { flush(); run = [x0, z0, x1, z1, w[0], w[1]]; }
    }
    flush();
  }
  for (const [x0, z0, x1, z1, y, under] of runs) addWalkable((x0 + x1) / 2, (z0 + z1) / 2, 0, (x1 - x0) / 2, (z1 - z0) / 2, y, under);
  sheetMesh(quads.road, 'asphalt', 0x5d6066);
  sheetMesh(quads.pave, 'paving', 0xd6ccb8);
  sheetMesh(quads.walk, 'paving', 0xcdb48e);
  { const m = sheetMesh(quads.water, 'paving', 0xffffff, WATER_MAT); if (m) m.userData.noAO = true; }

  // ---- kerbs between roadway and paving; walls between the channel and the street level; the water's stone edge
  const edges = [];                                                    // [kind, x0, z0, x1, z1, outward dx, dz, cell, other]
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = cell[j][i];
    for (const [di, dj] of [[1, 0], [0, 1]]) {
      const b = C_(i + di, j + dj); if (!b) continue;
      const x = di ? X[i + 1] : null, z = dj ? Z[j + 1] : null;
      const seg = di ? [x, Z[j], x, Z[j + 1]] : [X[i], z, X[i + 1], z];
      if (!!a.chan !== !!b.chan) { const inA = !!a.chan; edges.push(['wall', ...seg, inA ? di : -di, inA ? dj : -dj, inA ? a : b, inA ? b : a]); }
      else if (a.chan && (a.chan === 'water') !== (b.chan === 'water')) { const wA = a.chan === 'water'; edges.push(['bank', ...seg, wA ? di : -di, wA ? dj : -dj, wA ? b : a, wA ? a : b]); }
      if (a.top && b.top && a.top !== b.top) edges.push(['kerb', ...seg, a.top === 'road' ? di : -di, a.top === 'road' ? dj : -dj, a, b]);
    }
  }
  // join collinear edge pieces of the same kind and state (fewer blockers, fewer boxes)
  const joined = [];
  edges.sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0) || p[5] - q[5] || p[6] - q[6] || (p[1] === p[3] ? p[1] - q[1] || p[2] - q[2] : p[2] - q[2] || p[1] - q[1]));
  for (const e of edges) {
    const open = e[0] === 'wall' ? !e[7].top : true;                    // (a wall under a bridge carries no railing)
    const l = joined[joined.length - 1];
    if (l && l[0] === e[0] && l[5] === e[5] && l[6] === e[6] && l.open === open && ((e[1] === e[3] && l[1] === e[1] && l[4] === e[2]) || (e[2] === e[4] && l[2] === e[2] && l[3] === e[1]))) { l[3] = e[3]; l[4] = e[4]; continue; }
    const n = e.slice(0, 7); n.open = open; joined.push(n);
  }
  const STAIR_GAPS = [];                                               // filled by stairs(): wall railings open there
  const gapAt = (x, z) => STAIR_GAPS.find((g) => Math.abs(x - g.x) < g.hx && Math.abs(z - g.z) < g.hz);
  function edgeWork() {
    for (const e of joined) {
      const [kind, x0, z0, x1, z1, ox, oz] = e, len = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, alongX = z0 === z1;
      const bx = (w, h, d, color, y, off = 0) => P(alongX ? B(len + (kind === 'wall' ? d : 0), h, d) : B(d, h, len + (kind === 'wall' ? d : 0)), color, mx + ox * off, y, mz + oz * off);
      if (kind === 'kerb') { bx(0, PAVE_TOP - G + 0.05, 0.3, C.kerb, G + (PAVE_TOP - G) / 2, -0.15); continue; }
      if (kind === 'bank') {                                            // the stone edge between the walk and the water
        bx(0, WALK + 0.08 - BED, 0.45, C.stoneDk, (WALK + 0.08 + BED) / 2, -0.22);
        addBlocker(mx - ox * 0.25, mz - oz * 0.25, 0, alongX ? len / 2 : 0.25, alongX ? 0.25 : len / 2, WALK + 0.8, WALK - 2);
        continue;
      }
      // a channel wall: stone from the walk up to the street, a coping, and (open to the sky) an iron railing
      const top = e.open ? G + 0.2 : G - 0.9;
      bx(0, top - BED, 0.6, C.stone, (top + BED) / 2, 0.3);
      if (!e.open) { addBlocker(mx + ox * 0.3, mz + oz * 0.3, 0, alongX ? len / 2 : 0.35, alongX ? 0.35 : len / 2, G - 1, WALK - 2); continue; }
      bx(0, 0.18, 0.9, C.limeLt, G + 0.29, 0.25);                        // coping
      // railing: posts every 2 m, two rails, gaps where a stair comes up
      const ux = alongX ? 1 : 0, uz = alongX ? 0 : 1, sx = alongX ? Math.min(x0, x1) : x0, sz = alongX ? z0 : Math.min(z0, z1);
      let a = 0;
      const railRun = (s0, s1) => {
        if (s1 - s0 < 0.3) return;
        const L = s1 - s0, cx = sx + ux * (s0 + L / 2) + ox * 0.35, cz = sz + uz * (s0 + L / 2) + oz * 0.35;
        for (const y of [G + 0.75, G + 1.35]) P(alongX ? B(L, 0.05, 0.05) : B(0.05, 0.05, L), C.iron, cx, y, cz);
        for (let s = s0; s <= s1 + 0.01; s += 2) P(B(0.06, 1.1, 0.06), C.iron, sx + ux * s + ox * 0.35, G + 0.93, sz + uz * s + oz * 0.35);
        addBlocker(cx, cz, 0, alongX ? L / 2 : 0.3, alongX ? 0.3 : L / 2, G + 1.4, WALK - 2);   // (also the wall: you cannot climb out)
      };
      for (let s = 0; s < len; s += 0.5) {
        const g = gapAt(sx + ux * (s + 0.25) + ox * 0.3, sz + uz * (s + 0.25) + oz * 0.3);
        if (g && a !== null) { railRun(a, s); a = null; } else if (!g && a === null) a = s;
      }
      if (a !== null) railRun(a, len);
    }
  }

  // ---------------------------------------------------------------- the River Walk
  // stairs down from the street: a flight along the wall on the walk, 2 m wide, its top at the wall; the railing opens there
  // at: the foot of the stair; dir: the way it climbs (+x/-x/+z/-z as [dx, dz]); side: from the stair to its wall
  function stairs(x, z, [dx, dz], [sx, sz]) {
    const N = 24, rise = (PAVE_TOP - WALK) / N, run = 0.3, Wd = 2.0;
    for (let k = 0; k < N; k++) {
      const top = WALK + rise * (k + 1), cx = x + dx * (k + 0.5) * run + sx * Wd / 2, cz = z + dz * (k + 0.5) * run + sz * Wd / 2;
      P(dx ? B(run, top - BED, Wd) : B(Wd, top - BED, run), C.walk, cx, (top + BED) / 2, cz);
      addWalkable(cx, cz, 0, dx ? run / 2 : Wd / 2, dx ? Wd / 2 : run / 2, top);
    }
    // the open side: a rail along the flight
    const L = N * run, mx = x + dx * L / 2 - sx * 0.05, mz = z + dz * L / 2 - sz * 0.05;
    P(dx ? B(L, 0.05, 0.05) : B(0.05, 0.05, L), C.iron, mx, (WALK + PAVE_TOP) / 2 + 0.9, mz, 0, dz ? -Math.atan2(PAVE_TOP - WALK, L) * dz : 0, dx ? Math.atan2(PAVE_TOP - WALK, L) * dx : 0);
    const tx = x + dx * (L - 1.2) + sx * Wd, tz = z + dz * (L - 1.2) + sz * Wd;
    STAIR_GAPS.push({ x: tx, z: tz, hx: dx ? 1.4 : 0.8, hz: dz ? 1.4 : 0.8 });
    // a landing at the street level where you step off over the coping
    addWalkable(tx + sx * 0.6, tz + sz * 0.6, 0, dx ? 1.3 : 0.9, dz ? 1.3 : 0.9, PAVE_TOP);
  }
  // the stem (walls x 446 / 464), the loop's arms (z 1081 / 1099 and 1151 / 1169, west arm x 376 / 394)
  stairs(462, 1030, [0, -1], [1, 0]);        // east walk of the stem, up to the street by the Rivercenter side
  stairs(448, 1050, [0, 1], [-1, 0]);        // west walk of the stem
  stairs(462, 1182, [0, -1], [1, 0]);        // down to Hemisfair's side
  stairs(400, 1083, [1, 0], [0, -1]);        // the loop's north arm, north walk
  stairs(430, 1167, [-1, 0], [0, 1]);        // the loop's south arm, south walk
  stairs(378, 1118, [0, 1], [-1, 0]);        // the west arm, west walk
  stairs(392, 1140, [0, -1], [1, 0]);        // the west arm, the island side
  stairs(448, 1106, [0, 1], [-1, 0]);        // the stem's west walk, the island side
  stairs(462, 1112, [0, -1], [1, 0]);        // the stem's east walk, up to the Hyatt's river terrace
  edgeWork();

  // ---- the bridges: where a street crosses the channel, a deck under it and a stone arch over the water each side
  const bridges = [];
  for (const [sx0, sz0, sx1, sz1] of SA_RIVER.segs) {
    const vertical = sx0 === sx1;
    const cx0 = Math.min(sx0, sx1) - R, cx1 = Math.max(sx0, sx1) + R, cz0 = Math.min(sz0, sz1) - R, cz1 = Math.max(sz0, sz1) + R;
    const crossers = vertical ? STS.filter((s) => s.z + ROW > cz0 && s.z - ROW < cz1 && s.x0 < sx0 && s.x1 > sx0).map((s) => ({ a: s.z - ROW, b: s.z + ROW, along: 'x' }))
      : AVES.filter((a) => a.x + ROW > cx0 && a.x - ROW < cx1 && a.z0 < sz0 && a.z1 > sz0).map((a) => ({ a: a.x - ROW, b: a.x + ROW, along: 'z' }));
    for (const c of crossers) {
      // the deck spans the channel across the flow; the arches are on the deck's two faces along the flow
      if (vertical) bridges.push({ x0: sx0 - R, x1: sx0 + R, z0: c.a, z1: c.b, flow: 'z' });
      else bridges.push({ x0: c.a, x1: c.b, z0: sz0 - R, z1: sz0 + R, flow: 'x' });
    }
  }
  const archShape = (span, h) => {                                     // a wall span wide and h high, an arch through it
    const s = new THREE.Shape(); s.moveTo(-span / 2, 0); s.lineTo(span / 2, 0); s.lineTo(span / 2, h); s.lineTo(-span / 2, h); s.closePath();
    const hole = new THREE.Path(), a = span / 2 - 0.7, spring = WALK + 2.6 - BED, crown = h - 0.9;
    hole.moveTo(-a, 0); hole.lineTo(-a, spring);
    hole.absellipse(0, spring, a, crown - spring, Math.PI, 0, true);
    hole.lineTo(a, 0); hole.closePath(); s.holes.push(hole);
    return s;
  };
  for (const b of bridges) {
    const span = b.flow === 'z' ? b.x1 - b.x0 : b.z1 - b.z0, deep = b.flow === 'z' ? b.z1 - b.z0 : b.x1 - b.x0;
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    // the deck's underside, a vault from arch to arch
    P(b.flow === 'z' ? B(span, 0.9, deep) : B(deep, 0.9, span), C.stoneDk, cx, G - 0.4, cz);
    const geo = new THREE.ExtrudeGeometry(archShape(span + 1.2, G + 1.05 - BED), { depth: 0.7, bevelEnabled: false, curveSegments: 20 });
    geo.translate(0, 0, -0.35);
    for (const s of [-1, 1]) {
      const fx = b.flow === 'z' ? cx : (s < 0 ? b.x0 : b.x1), fz = b.flow === 'z' ? (s < 0 ? b.z0 : b.z1) : cz;
      P(geo, C.lime, fx, BED, fz, b.flow === 'z' ? 0 : Math.PI / 2);
      // the parapet: a stone rail on the bridge's edge, along the street
      addBlocker(fx, fz, 0, b.flow === 'z' ? span / 2 + 0.6 : 0.4, b.flow === 'z' ? 0.4 : span / 2 + 0.6, G + 1.05, G - 1.2);
      P(b.flow === 'z' ? B(span + 1.2, 0.16, 0.9) : B(0.9, 0.16, span + 1.2), C.limeLt, fx, G + 1.13, fz);
    }
    foot.push(['bridge', b.x0, b.z0, b.x1, b.z1]);
  }

  // ---- along the walks: bald cypress trees, cafe tables and umbrellas, benches; strings of lights over the water
  const walkSpots = [];                                                 // [x, z, along x?, toward the wall (dx, dz)] every few metres along each wall
  for (const e of joined) {
    if (e[0] !== 'wall' || !e.open) continue;
    const [, x0, z0, x1, z1, ox, oz] = e, len = Math.hypot(x1 - x0, z1 - z0), alongX = z0 === z1;
    for (let s = 3; s < len - 3; s += 3) walkSpots.push([alongX ? Math.min(x0, x1) + s : x0 - ox * 1.2, alongX ? z0 - oz * 1.2 : Math.min(z0, z1) + s, ox, oz]);
  }
  const cypress = [];
  walkSpots.forEach(([x, z, ox, oz], k) => {
    if (gapAt(x + ox * 1.2, z + oz * 1.2) || STAIR_GAPS.some((g) => Math.hypot(x - g.x, z - g.z) < 9)) return;
    const n = k % 6;
    if (n === 0) {                                                      // a cypress in a round stone planter
      P(CY(0.75, 0.8, 0.5, 18), C.stoneDk, x, WALK + 0.25, z); cypress.push([x, WALK + 0.45, z, 1.6 + (k % 5) * 0.12]);
      addBlocker(x, z, 0, 0.75, 0.75, WALK + 0.5);
    } else if (n === 2 || n === 3) {                                    // a cafe table and its umbrella, two chairs
      const tx = x - ox * 0.6, tz = z - oz * 0.6, uc = C.umb[(k >> 1) % C.umb.length];
      P(CY(0.4, 0.4, 0.04, 18), C.white, tx, WALK + 0.75, tz); P(CY(0.04, 0.04, 0.73, 8), C.iron, tx, WALK + 0.37, tz);
      P(CY(0.03, 0.03, 2.3, 8), C.white, tx, WALK + 1.15, tz); P(new THREE.ConeGeometry(1.35, 0.55, 12, 1, true), uc, tx, WALK + 2.45, tz);
      for (const s of [-1, 1]) { const cx = tx + (oz ? s * 0.7 : 0), cz = tz + (ox ? s * 0.7 : 0); P(B(0.42, 0.05, 0.42), uc, cx, WALK + 0.45, cz); P(B(0.42, 0.45, 0.05), uc, cx + (oz ? s * 0.2 : 0), WALK + 0.7, cz + (ox ? s * 0.2 : 0)); }
      addBlocker(tx, tz, 0, 0.45, 0.45, WALK + 0.8);
    } else if (n === 4) {                                               // a bench against the wall
      P(ox ? B(0.45, 0.06, 1.6) : B(1.6, 0.06, 0.45), 0x7a5232, x + ox * 0.5, WALK + 0.45, z + oz * 0.5);
      P(ox ? B(0.08, 0.45, 1.6) : B(1.6, 0.45, 0.08), 0x7a5232, x + ox * 0.75, WALK + 0.7, z + oz * 0.75);
    }
  });
  if (cypress.length) {
    const hi = broadleafGeometry(61, { height: 7.5, spread: 3.2, dark: 0x2a4a22, light: 0x6b8f3e }), lo = broadleafGeometryLow(61, { height: 7.5, spread: 3.2, dark: 0x2a4a22, light: 0x6b8f3e });
    root.add(treeField(cypress, hi, lo, { rng: mulberry32(1718) }));
  }
  // strings of little lights across the water (the River Walk at night), every 14 m along the centre lines
  for (const [x0, z0, x1, z1] of SA_RIVER.segs) {
    const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L;
    for (let s = 7; s < L - 4; s += 14) {
      const cx = x0 + ux * s, cz = z0 + uz * s;
      if (bridges.some((b) => cx > b.x0 - 3 && cx < b.x1 + 3 && cz > b.z0 - 3 && cz < b.z1 + 3)) continue;
      for (let k = -8; k <= 8; k++) {
        const ax = cx + uz * k * 1.05, az = cz - ux * k * 1.05, sag = G - 0.2 - (1 - (k / 8) ** 2) * 1.2;
        lights.push({ geo: new THREE.SphereGeometry(0.07, 6, 4), color: [0xffd27a, 0xff8a5a, 0x9fd8ff, 0xb8ff9a][(k + 8) % 4], x: ax, y: sag, z: az });
      }
      addLamp(cx, G - 1.2, cz, { radius: 7, power: 0.6, ground: WALK, color: 0xffd8a0 });
    }
  }

  // ---- the river barges: open boats with benches, going round the loop
  const loop = [[385, 1090], [455, 1090], [455, 1160], [385, 1160]];
  const loopLen = 2 * (70 + 70);
  const loopAt = (s, out) => {
    s = ((s % loopLen) + loopLen) % loopLen;
    for (let i = 0; i < 4; i++) {
      const a = loop[i], b = loop[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (s <= L) { out.x = a[0] + (b[0] - a[0]) * s / L; out.z = a[1] + (b[1] - a[1]) * s / L; out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return out; }
      s -= L;
    }
    return out;
  };
  function bargeGeo(color) {
    const p = [];
    p.push({ geo: taperBoxGeo(2.6, 9.0, 2.4, 8.4, 0.7), color: 0x2b3a4a, y: 0.15 });        // hull
    p.push({ geo: B(2.66, 0.18, 9.1), color, y: 0.62 });                                    // the coloured rubbing strake
    p.push({ geo: B(2.3, 0.08, 8.2), color: 0x8a6a4a, y: 0.55 });                            // deck
    for (let r = -3; r <= 2; r++) { p.push({ geo: B(2.1, 0.08, 0.42), color: 0xd8d2c4, y: 0.98, z: r * 1.15 }); p.push({ geo: B(2.1, 0.5, 0.06), color: color, y: 1.2, z: r * 1.15 - 0.2 }); }
    p.push({ geo: B(0.7, 0.9, 0.6), color: 0x5b6068, y: 1.0, z: 3.7 });                     // the pilot's stand at the back
    for (const s of [-1, 1]) p.push({ geo: B(0.05, 0.5, 8.4), color: 0xc8ccd0, x: s * 1.2, y: 0.95 });
    return mergeParts(p);
  }
  const barges = [];
  { const BC = [0x2e9aa8, 0xd9402e, 0xe8b832];
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(bargeGeo(BC[k]), PART_MAT); m.castShadow = true; root.add(m);
      // riders: little merged people sitting on the benches (the guide stands at the back)
      const riders = [];
      for (let r = -3; r <= 2; r++) for (const sx of [-0.55, 0.55]) if ((r * 7 + k + (sx > 0 ? 1 : 0)) % 3) {
        const g = mergeParts(personParts({ shirt: [0xf4f4f4, 0x1d2738, 0x8a2432, 0x3b5fa0, 0xe8b832, 0x2f4f3f][(r + k + 3) % 6], pants: 0x35415c, skin: [0xf0c8a0, 0xc68a5a, 0x8d5a3b][(r + 9) % 3], hair: 0x3a2a1c }, 'sit'));
        g.translate(sx, 0.55, r * 1.15); riders.push(g);
      }
      { const g = mergeParts(personParts({ shirt: 0x1f5d46, pants: 0x23262a, skin: 0xc68a5a, hair: 0x1a1a1e }, 'stand')); g.translate(0, 0.55, 3.2); riders.push(g); }
      const pm = new THREE.Mesh(mergeColored(riders), PART_MAT); m.add(pm);
      barges.push({ m, s: k * loopLen / 3 });
    }
  }

  // ---------------------------------------------------------------- the streets: lamps, trees, parked cars
  const oaks = [];
  const lampAt = (x, z, face) => {
    P(CY(0.08, 0.12, 5.6, 10), C.iron, x, G + 2.9, z); P(B(Math.abs(face[0]) ? 1.4 : 0.09, 0.09, Math.abs(face[1]) ? 1.4 : 0.09), C.iron, x + face[0] * 0.7, G + 5.65, z + face[1] * 0.7);
    lights.push({ geo: B(0.5, 0.16, 0.5), color: 0xfff1c4, x: x + face[0] * 1.35, y: G + 5.5, z: z + face[1] * 1.35 });
    addLamp(x + face[0] * 1.35, G + 5.45, z + face[1] * 1.35, { ground: PAVE_TOP });
    addBlocker(x, z, 0, 0.2, 0.2, G + 5.7);
  };
  const busy = (x, z, r = 1.2) => inChannel(x, z, 1.5) || inPlaza(x, z) || STAIR_GAPS.some((g) => Math.hypot(x - g.x, z - g.z) < 4) || Object.values(SA_SITES).some((s) => s.keepWalk && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1);
  const parked = { sedan: [], suv: [], taxi: [], pickup: [] };
  const crossesAve = (x) => AVES.some((a) => Math.abs(x - a.x) < ROW + 4);
  const crossesSt = (z) => STS.some((s) => Math.abs(z - s.z) < ROW + 4);
  let n = 0;
  for (const s of STS) for (let x = s.x0 + 14; x < s.x1 - 6; x += 9) {
    if (crossesAve(x)) continue;
    for (const sd of [-1, 1]) {
      const z = s.z + sd * (RH + 1.1);
      if (busy(x, z)) continue;
      if ((n++ % 3) === 0) { lampAt(x, z, [0, -sd]); } else if (n % 3 === 1) { oaks.push([x, PAVE_TOP, z, 0.95 + (n % 4) * 0.08]); P(B(1.5, 0.08, 1.5), 0x4a4d52, x, PAVE_TOP + 0.02, z); addBlocker(x, z, 0, 0.3, 0.3, G + 3); }
      const pz = s.z + sd * (RH - 1.3);                                // the parking lane
      if (rng() < 0.55 && !busy(x + 4.5, pz) && !crossesAve(x + 4.5)) { const t = ['sedan', 'sedan', 'suv', 'taxi', 'pickup'][Math.floor(rng() * 5)]; parked[t].push({ x: x + 4.5, y: ROAD_TOP, z: pz, yaw: sd > 0 ? Math.PI / 2 : -Math.PI / 2, color: t === 'taxi' ? 0xf2c300 : ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)] }); }
    }
  }
  for (const a of AVES) for (let z = a.z0 + 14; z < a.z1 - 6; z += 9) {
    if (crossesSt(z)) continue;
    for (const sd of [-1, 1]) {
      const x = a.x + sd * (RH + 1.1);
      if (busy(x, z)) continue;
      if ((n++ % 3) === 0) lampAt(x, z, [-sd, 0]); else if (n % 3 === 1) { oaks.push([x, PAVE_TOP, z, 0.95 + (n % 4) * 0.08]); P(B(1.5, 0.08, 1.5), 0x4a4d52, x, PAVE_TOP + 0.02, z); addBlocker(x, z, 0, 0.3, 0.3, G + 3); }
      const px = a.x + sd * (RH - 1.3);
      if (rng() < 0.5 && !busy(px, z + 4.5) && !crossesSt(z + 4.5) && !inPlaza(px, z + 4.5)) { const t = ['sedan', 'suv', 'sedan', 'pickup'][Math.floor(rng() * 4)]; parked[t].push({ x: px, y: ROAD_TOP, z: z + 4.5, yaw: sd > 0 ? Math.PI : 0, color: ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)] }); }
    }
  }
  for (const [t, list] of Object.entries(parked)) if (list.length) root.add(roadCarFleet(t, list));
  // crossings (zebra stripes) at every corner
  for (const a of AVES) for (const s of STS) {
    if (a.z0 > s.z || a.z1 < s.z || s.x0 > a.x || s.x1 < a.x) continue;
    for (const sd of [-1, 1]) for (let k = -2; k <= 2; k++) {
      if (!inChannel(a.x + k * 2, s.z + sd * (RH + 1.8))) P(B(0.6, 0.02, 2.4), C.white, a.x + k * 2, ROAD_TOP + 0.01, s.z + sd * (RH + 1.8));
      if (!inChannel(a.x + sd * (RH + 1.8), s.z + k * 2)) P(B(2.4, 0.02, 0.6), C.white, a.x + sd * (RH + 1.8), ROAD_TOP + 0.01, s.z + k * 2);
    }
  }
  // the yellow centre line
  for (const s of STS) for (let x = s.x0 + 3; x < s.x1 - 3; x += 6) if (!crossesAve(x)) P(B(3, 0.02, 0.14), 0xe2b93b, x, ROAD_TOP + 0.01, s.z);
  for (const a of AVES) for (let z = a.z0 + 3; z < a.z1 - 3; z += 6) if (!crossesSt(z) && !inPlaza(a.x, z)) P(B(0.14, 0.02, 3), 0xe2b93b, a.x, ROAD_TOP + 0.01, z);

  // ---------------------------------------------------------------- the real places
  const L = { P, parts, lights, glass, foot, root, amenities, rng, oaks, env, say };
  buildAlamo(L);
  buildCathedral(L);
  buildMarketSquare(L);
  buildTowerLife(L);
  const tower = buildTowerOfAmericas(L);
  buildSkyline(L);
  buildIsland(L);
  const diecast = buildDieCast(L);
  const hyatt = buildHyatt(root, env, foot);

  // ---------------------------------------------------------------- every other lot: towers and blocks facing the streets
  // Each block is cut into four lots; a lot that hits a landmark, the River Walk or an open place is cut in two, then in
  // four, and the pieces that fit are built on (so the towers stand right up to the landmarks, as downtown does).
  let made = 0;
  const OPEN = ['mainPlaza', 'hemisfair', 'alamo', 'hyatt', 'hyattTerrace', 'marketSquare', 'island', 'aptNorth', 'aptSouth'].map((k) => SA_SITES[k]);
  const hits = (x0, z0, x1, z1, m) => foot.some((f) => !f[0].startsWith('bridge') && x0 < f[3] + m && x1 > f[1] - m && z0 < f[4] + m && z1 > f[2] - m);
  const fits = (x0, z0, x1, z1) => {
    if (OPEN.some((s) => x0 < s.x1 && x1 > s.x0 && z0 < s.z1 && z1 > s.z0)) return false;
    if (hits(x0, z0, x1, z1, 2.5)) return false;
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) if (inChannel(x0 + (x1 - x0) * i / 6, z0 + (z1 - z0) * j / 6, 3.2)) return false;
    return railGap(x0, z0, x1, z1) >= 26;
  };
  const build = (x0, z0, x1, z1) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    const mid = Math.max(0, 1 - Math.hypot(cx - 470, cz - 1080) / 240);
    const big = Math.min(w, d) >= 17;
    const tall = big && rng() < 0.4 + mid * 0.5;
    const h = tall ? Math.round((30 + mid * 70 * (0.5 + rng() * 0.5) + rng() * 20) / 3.5) * 3.5 : Math.round((big ? 14 : 10.5) + rng() * (big ? 18 : 10)) ;
    const hh = tall ? h : Math.max(7, Math.round(h / 3.5) * 3.5);
    const style = tall ? (rng() < 0.55 ? 'glass' : 'office') : (rng() < 0.55 ? 'brick' : rng() < 0.5 ? 'stone' : 'office');
    const b = tall
      ? buildTower({ w: w - 1, d: d - 1, h: hh, style, tint: [0xdfeaf2, 0xbcd8ee, 0xf2e6d2, 0xd8e2ea, 0xe8d8c0, 0xcfe0d8][made % 6], variant: made % 3, crown: ['flat', 'step', 'flat', 'slab'][Math.floor(rng() * 4)], seed: 9100 + made })
      : buildBlock({ w: w - 0.5, d: d - 0.5, h: hh, style, tint: [0xffffff, 0xe8d2c0, 0xf0e0d0, 0xe6c8b0, 0xd9b8a0][made % 5], variant: made % 3, seed: 9300 + made });
    b.position.set(cx, PAVE_TOP, cz); root.add(b);
    addBlocker(cx, cz, 0, w / 2 + 0.2, d / 2 + 0.2, PAVE_TOP + (b.userData.height || hh));
    foot.push(['building ' + made, x0, z0, x1, z1]);
    made++;
  };
  const tryLot = (x0, z0, x1, z1, depth) => {
    if (x1 - x0 < 9 || z1 - z0 < 9) return;
    if (fits(x0, z0, x1, z1)) { build(x0, z0, x1, z1); return; }
    if (depth >= 2) return;
    const w = x1 - x0, d = z1 - z0;
    if (w >= d) { const m = (x0 + x1) / 2; tryLot(x0, z0, m - 0.5, z1, depth + 1); tryLot(m + 0.5, z0, x1, z1, depth + 1); }
    else { const m = (z0 + z1) / 2; tryLot(x0, z0, x1, m - 0.5, depth + 1); tryLot(x0, m + 0.5, x1, z1, depth + 1); }
  };
  for (let ci = 0; ci < COLS.length - 1; ci++) for (let rj = 0; rj < ROWS.length - 1; rj++) {
    const bx0 = COLS[ci] + ROW, bx1 = COLS[ci + 1] - ROW, bz0 = ROWS[rj] + ROW, bz1 = ROWS[rj + 1] - ROW;
    for (const [kx, kz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const mx = (bx0 + bx1) / 2, mz = (bz0 + bz1) / 2;
      tryLot(kx ? mx + 0.5 : bx0 + 1, kz ? mz + 0.5 : bz0 + 1, kx ? bx1 - 1 : mx - 0.5, kz ? bz1 - 1 : mz - 0.5, 0);
    }
  }

  // ---------------------------------------------------------------- merge
  if (oaks.length) {
    const hi = broadleafGeometry(37, { height: 4.2, spread: 3.6, dark: 0x2c4a22, light: 0x6f9a48 }), lo = broadleafGeometryLow(37, { height: 4.2, spread: 3.6, dark: 0x2c4a22, light: 0x6f9a48 });
    root.add(treeField(oaks, hi, lo, { rng: mulberry32(1837) }));
  }
  { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; root.add(m); }
  if (lights.length) root.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));
  if (glass.length) { const g = new THREE.Mesh(mergeParts(glass), GLASS_MAT); g.renderOrder = 2; g.userData.noAO = true; root.add(g); }

  // ---------------------------------------------------------------- the retail park's drives (bigbox.js *_sa): one drive
  // joining the three car parks, on the park's level pad at 11 m
  { const RY = 11.07, drives = [[588, 1372, 760, 1382], [600, 1357, 610, 1372], [700, 1382, 710, 1422]];
    const drv = drives.map((d) => [d[0], d[1], d[2], d[3], RY]); sheetMesh(drv, 'asphalt', 0x5d6066);
    P(B(170, 0.012, 0.14), 0xe8c04a, 674, RY + 0.01, 1377); }

  // ---------------------------------------------------------------- traffic: cars going round three loops of blocks
  const traffic = buildTraffic(root);

  // ---------------------------------------------------------------- every frame
  const _q = {};
  function update(dt, px, py, pz) {
    const nearCity = px > 100 && px < 740 && pz > 900 && pz < 1320;
    for (const b of barges) {
      b.s += dt * 1.6;
      loopAt(b.s, _q);
      b.m.position.set(_q.x, WATER - 0.2, _q.z); b.m.rotation.y = _q.yaw;
    }
    if (nearCity) traffic.update(dt);
    tower.update(dt, px, py, pz);
    diecast.update(px, pz);
    hyatt.update(dt, px, py, pz);
  }
  const near = (x, z) => (x > 190 && x < 650 && z > 980 && z < 1230 ? [...amenities, ...diecast.near(x, z), ...hyatt.near(x, z)] : []);
  function checkClear() {
    const bad = [];
    const solid = foot.filter((f) => !f[0].startsWith('bridge'));
    for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
      const a = solid[i], b = solid[j];
      if (a[0].includes(' · ') && a[0].split(' · ')[0] === b[0].split(' · ')[0]) continue;   // two parts of one building
      if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) bad.push(`${a[0]} × ${b[0]}`);
    }
    for (const f of solid) if (inChannel((f[1] + f[3]) / 2, (f[2] + f[4]) / 2)) bad.push(`${f[0]} in the River Walk`);
    return bad;
  }
  return {
    group: root, update, near, env, foot, checkClear, amenities, barges, bridges, tower, diecast, hyatt, traffic, made: () => made,
    riverAt: (x, z) => inChannel(x, z),
    setShopLabels: (item, till) => diecast.setShopLabels(item, till),
    places: [
      { name: 'Downtown San Antonio', x: 420, z: 1070, kind: 'town' },
      { name: 'The Alamo', x: ALAMO_PLAZA.x0 + 2, z: 1108, kind: 'stop' },
      { name: 'San Antonio River Walk', x: 470, z: 1040, kind: 'stop' },
      { name: 'Tower of the Americas', x: TOWER_AM.x - 14, z: TOWER_AM.z - 14, kind: 'stop' },
      { name: 'San Fernando Cathedral', x: 284, z: 1102, kind: 'stop' },
      { name: 'Market Square, San Antonio', x: 245, z: 1063, kind: 'stop' },
      { name: 'Hyatt Regency San Antonio', x: 553, z: 1102, kind: 'stop' },
      { name: 'Alamo City Die-Cast', x: 234, z: 1141, kind: 'stop' },
    ],
  };
}

// ================================================================== THE ALAMO
// The church of Mission San Antonio de Valero: limestone, the front 19 m wide, the walls 7.6 m and the curved parapet
// (added in 1850) rising to 10.4 m over the door. Two pairs of pilasters each side of the arched door with a niche
// between each pair, a window over the door, the nave behind. North of it the Long Barrack (the old convento), and the
// Alamo gardens behind with their live oaks. In front, Alamo Plaza and the Cenotaph.
function buildAlamo(L) {
  const { P, foot, amenities, say } = L;
  const S = SA_SITES.alamo, FX = 578;                                   // the church's front faces west at x 578
  const cz = 1110, W = 19, WALLH = 7.6;
  // the front: one extruded stone outline, the curved parapet's scrolls and the door's arch cut through it
  const s = new THREE.Shape();
  s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, WALLH);
  s.lineTo(4.6, WALLH);
  s.bezierCurveTo(4.0, WALLH + 0.15, 3.6, WALLH + 0.8, 3.2, WALLH + 1.25);     // the scroll each side rising to the hump
  s.bezierCurveTo(2.6, WALLH + 1.9, 2.0, WALLH + 1.8, 1.6, WALLH + 2.15);
  s.bezierCurveTo(1.1, WALLH + 2.75, 0.5, WALLH + 2.8, 0, WALLH + 2.8);
  s.bezierCurveTo(-0.5, WALLH + 2.8, -1.1, WALLH + 2.75, -1.6, WALLH + 2.15);
  s.bezierCurveTo(-2.0, WALLH + 1.8, -2.6, WALLH + 1.9, -3.2, WALLH + 1.25);
  s.bezierCurveTo(-3.6, WALLH + 0.8, -4.0, WALLH + 0.15, -4.6, WALLH);
  s.lineTo(-W / 2, WALLH); s.closePath();
  const door = new THREE.Path(); door.moveTo(-1.25, 0); door.lineTo(1.25, 0); door.lineTo(1.25, 3.0); door.absarc(0, 3.0, 1.25, 0, Math.PI, false); door.lineTo(-1.25, 0); s.holes.push(door);
  const win = new THREE.Path(); win.moveTo(-0.6, 5.0); win.lineTo(0.6, 5.0); win.lineTo(0.6, 6.0); win.absarc(0, 6.0, 0.6, 0, Math.PI, false); win.closePath(); s.holes.push(win);
  const front = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 14 });
  front.translate(0, 0, -1.2);
  P(front, C.alamo, FX, PAVE_TOP, cz, -Math.PI / 2);                    // (its +z face, the carved front, turned to the west)
  const at = (u, y, out = 0, w = 0.1, h = 1, d = 0.1, color = C.alamoDk) => P(B(d, h, w), color, FX - out, PAVE_TOP + y, cz - u);
  // pilasters: two pairs each side of the door, the lower order to the cornice at 3.9 m, the upper order above
  for (const u of [-3.4, -1.9, 1.9, 3.4]) { at(u, 1.95, 0.2, 0.55, 3.9, 0.4); at(u, 5.6, 0.15, 0.45, 3.2, 0.3); }
  at(0, 3.95, 0.25, 9.4, 0.35, 0.5, C.alamoDk);                         // the cornice between the orders
  at(0, 7.4, 0.2, 9.4, 0.3, 0.4);                                        // and at the top of the upper order
  for (const u of [-2.65, 2.65]) for (const [y, h] of [[1.9, 1.9], [5.5, 1.6]]) {
    at(u, y, 0.02, 0.8, h, 0.25, 0x6f6558);                             // the niches (empty now, as they are)
    P(new THREE.CylinderGeometry(0.4, 0.4, 0.25, 12, 1, false, 0, Math.PI), 0x6f6558, FX - 0.02, PAVE_TOP + y + h / 2, cz - u, Math.PI / 2, Math.PI / 2);
  }
  at(0, 1.5, 0.6, 2.4, 3.0, 0.12, C.door);                              // the wooden doors in the arch
  at(0, 3.0, 0.6, 2.3, 0.08, 0.14, C.iron);
  at(0, 5.6, 0.7, 1.1, 1.3, 0.1, 0x2c2c30);                             // glass behind the upper window
  // the nave behind, its side walls and a flat roof behind the parapet; the transept and the sacristy dome
  const nave = 24, nx = FX + 1.2 + nave / 2;
  P(B(nave, WALLH, W), C.alamo, nx, PAVE_TOP + WALLH / 2, cz);
  P(B(nave + 0.4, 0.35, W + 0.4), C.alamoDk, nx, PAVE_TOP + WALLH + 0.17, cz);
  P(B(8, 6.6, W + 8), C.alamo, nx + 4, PAVE_TOP + 3.3, cz);             // the transept, wider
  P(new THREE.SphereGeometry(3.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), C.alamoDk, nx + 4, PAVE_TOP + 6.6, cz);
  addBlocker(FX + 0.6 + nave / 2, cz, 0, nave / 2 + 0.8, W / 2 + 0.2, PAVE_TOP + 10.5);
  addBlocker(nx + 4, cz, 0, 4.2, (W + 8) / 2, PAVE_TOP + 9.6);
  foot.push(['Alamo church · nave', FX - 1.4, cz - W / 2, nx + 12, cz + W / 2]); foot.push(['Alamo church · transept', nx, cz - (W + 8) / 2, nx + 8, cz + (W + 8) / 2]);
  // the church is open to visit: the doors stand open onto a dim nave (E for its story)
  amenities.push({ x: FX - 1.6, z: cz, y: PAVE_TOP, r: 2.6, label: '⭐ Press E — The Alamo', use: () => say('⭐ THE ALAMO. Mission San Antonio de Valero was begun in 1718. In 1836 a small group of defenders, among them Davy Crockett, Jim Bowie and William Travis, held the old mission for 13 days. "Remember the Alamo!" The church is 19 metres across the front; its famous curved top was added in 1850.', 11000) });
  // the Long Barrack, north of the church along the plaza: two storeys, rough stone, small doors, a flat roof
  { const x0 = 571, x1 = 581, z0 = 1079, z1 = cz - W / 2 - 0.6;
    P(B(x1 - x0, 6.4, z1 - z0), C.limeDk, (x0 + x1) / 2, PAVE_TOP + 3.2, (z0 + z1) / 2);
    for (let z = z0 + 1.6; z < z1 - 1; z += 3.2) { P(B(0.15, 2.2, 1.1), C.door, x0 - 0.05, PAVE_TOP + 1.1, z); P(B(0.15, 1.0, 0.8), 0x3a332a, x0 - 0.05, PAVE_TOP + 4.6, z); }
    addBlocker((x0 + x1) / 2, (z0 + z1) / 2, 0, (x1 - x0) / 2 + 0.2, (z1 - z0) / 2 + 0.2, PAVE_TOP + 6.6);
    foot.push(['Long Barrack', x0, z0, x1, z1]); }
  // the gardens behind, with a low stone wall round them and live oaks (planted in the city's tree field)
  for (let x = 584; x < 620; x += 7) for (let z = 1082; z < 1098; z += 7) L.oaks.push([x, PAVE_TOP, z, 1.25]);
  for (let x = 606; x < 620; x += 7) for (const z of [1112, 1122]) L.oaks.push([x, PAVE_TOP, z, 1.2]);
  P(B(0.5, 1.0, 1127 - 1077), C.limeDk, 621, PAVE_TOP + 0.5, 1102); addBlocker(621, 1102, 0, 0.3, 25, PAVE_TOP + 1.0);
  P(B(621 - 583, 1.0, 0.5), C.limeDk, 602, PAVE_TOP + 0.5, 1078); addBlocker(602, 1078, 0, 19, 0.3, PAVE_TOP + 1.0);
  // ALAMO PLAZA: flagstones, a ring of benches, and the Cenotaph ("Spirit of Sacrifice", 1939: a 18 m marble shaft)
  { const cx = 560, czz = 1090;
    P(B(13, 0.6, 5.2), C.marble, cx, PAVE_TOP + 0.3, czz);
    P(taperBoxGeo(4.4, 11.6, 3.2, 9.6, 12), C.marble, cx, PAVE_TOP + 0.6, czz, Math.PI / 2);
    P(taperBoxGeo(3.2, 9.6, 2.0, 7.0, 5), C.marble, cx, PAVE_TOP + 12.6, czz, Math.PI / 2);
    P(B(1.6, 0.8, 6.0), C.marble, cx, PAVE_TOP + 18.0, czz);
    for (const sd of [-1, 1]) for (let k = -2; k <= 2; k++) P(B(0.3, 2.6, 0.9), 0xd8d2c4, cx + sd * 2.25, PAVE_TOP + 3.0 + (k % 2 ? 0.3 : 0), czz + k * 1.8);   // the carved figures (in low relief)
    addBlocker(cx, czz, 0, 2.7, 6.6, PAVE_TOP + 18.5);
    foot.push(['Cenotaph', cx - 2.7, czz - 6.6, cx + 2.7, czz + 6.6]);
    amenities.push({ x: cx - 3.4, z: czz, y: PAVE_TOP, r: 2.4, label: '🕯️ Press E — the Cenotaph', use: () => say('🕯️ The Spirit of Sacrifice, 1939: the names of the Alamo\'s defenders are carved into its marble.', 6500) }); }
  for (let z = ALAMO_PLAZA.z0 + 4; z < ALAMO_PLAZA.z1 - 2; z += 8) for (const x of [ALAMO_PLAZA.x0 + 1.5, ALAMO_PLAZA.x1 - 1.5]) if (Math.abs(z - 1090) > 8) { P(B(0.5, 0.45, 1.8), 0x6b4a2c, x, PAVE_TOP + 0.23, z); }
  // a sign
  sign(L.root, 'THE ALAMO · 1718', '#5a3b26', '#f2ead6', 3.6, 0.7, ALAMO_PLAZA.x1 + 1.2, PAVE_TOP + 1.0, 1124, -Math.PI / 2);
  P(B(0.12, 1.3, 3.8), C.iron, ALAMO_PLAZA.x1 + 1.27, PAVE_TOP + 0.65, 1124);
}

// ================================================================== SAN FERNANDO CATHEDRAL and MAIN PLAZA
function buildCathedral(L) {
  const { P, foot, say, amenities } = L;
  const S = SA_SITES.cathedral, FX = 268, cz = 1102, W = 22;            // the Gothic front faces east onto Main Plaza
  const nave = 38, nx = FX - nave / 2;
  P(B(nave, 15, W - 6), C.lime, nx, PAVE_TOP + 7.5, cz);
  { const roof = new THREE.CylinderGeometry(0.01, (W - 6) / 2 * 1.42, nave, 4, 1); roof.rotateZ(Math.PI / 2); roof.rotateX(Math.PI / 4); roof.scale(1, 0.5, 1); P(roof, 0x6a6e74, nx, PAVE_TOP + 15 + 2.6, cz); }
  // the front: a gabled wall between two square towers with eight-sided spires
  P(B(1.6, 17, W - 8), C.limeLt, FX + 0.6, PAVE_TOP + 8.5, cz);
  for (const sd of [-1, 1]) {
    const tz = cz + sd * (W / 2 - 3);
    P(B(6, 24, 6), C.limeLt, FX - 1.6, PAVE_TOP + 12, tz);
    P(B(6.4, 0.5, 6.4), C.limeDk, FX - 1.6, PAVE_TOP + 24.2, tz);
    P(new THREE.CylinderGeometry(0.15, 3.0, 11, 8), C.limeDk, FX - 1.6, PAVE_TOP + 24.4 + 5.5, tz);
    for (const [px, pz] of [[-2.9, -2.9], [2.9, -2.9], [-2.9, 2.9], [2.9, 2.9]]) P(new THREE.ConeGeometry(0.4, 3.2, 8), C.limeDk, FX - 1.6 + px, PAVE_TOP + 26, tz + pz);
    P(B(0.2, 6, 1.4), 0x2a2d31, FX + 1.42, PAVE_TOP + 15, tz);           // the belfry openings
  }
  // the rose window, the pointed doors
  P(new THREE.CylinderGeometry(2.0, 2.0, 0.2, 24), 0x3a5b8a, FX + 1.45, PAVE_TOP + 11, cz, 0, 0, Math.PI / 2);
  P(new THREE.TorusGeometry(2.05, 0.18, 6, 24), C.limeDk, FX + 1.5, PAVE_TOP + 11, cz, Math.PI / 2);
  for (const dz of [-3.2, 0, 3.2]) { const w = dz ? 1.4 : 2.0; P(B(0.15, 4.2, w), C.door, FX + 1.45, PAVE_TOP + 2.1, cz + dz); P(taperBoxGeo(w, 0.15, 0.01, 0.15, 1.2), C.door, FX + 1.45, PAVE_TOP + 4.2, cz + dz); }
  for (let x = nx - nave / 2 + 3; x < FX - 4; x += 5) for (const sd of [-1, 1]) P(B(1.4, 6, 0.2), 0x3a5b8a, x, PAVE_TOP + 8, cz + sd * ((W - 6) / 2 + 0.05));
  addBlocker(nx + 0.5, cz, 0, nave / 2 + 1.3, W / 2 - 2.6, PAVE_TOP + 17);
  for (const sd of [-1, 1]) addBlocker(FX - 1.6, cz + sd * (W / 2 - 3), 0, 3.1, 3.1, PAVE_TOP + 36);
  foot.push(['San Fernando Cathedral', FX - nave - 0.2, cz - W / 2, FX + 1.6, cz + W / 2]);
  amenities.push({ x: FX + 2.6, z: cz, y: PAVE_TOP, r: 2.6, label: '⛪ Press E — San Fernando Cathedral', use: () => say('⛪ San Fernando Cathedral, on Main Plaza: founded in 1731 by settlers from the Canary Islands, one of the oldest cathedrals in the United States. The Gothic front was built in 1868.', 8000) });
  // Main Plaza: paving, a fountain, live oaks round the edge, benches
  const M = SA_SITES.mainPlaza, mx = (M.x0 + M.x1) / 2, mz = (M.z0 + M.z1) / 2;
  P(CY(5.2, 5.4, 0.6, 32), C.limeDk, mx, PAVE_TOP + 0.3, mz); P(CY(4.8, 4.8, 0.1, 32), 0x3f8fa0, mx, PAVE_TOP + 0.55, mz);
  P(CY(0.9, 1.1, 1.6, 16), C.limeLt, mx, PAVE_TOP + 1.2, mz); P(CY(1.8, 1.8, 0.2, 24), C.limeLt, mx, PAVE_TOP + 2.0, mz); P(CY(0.25, 0.4, 1.0, 12), C.limeLt, mx, PAVE_TOP + 2.6, mz);
  addBlocker(mx, mz, 0, 5.2, 5.2, PAVE_TOP + 0.65);
  foot.push(['Main Plaza fountain', mx - 5.4, mz - 5.4, mx + 5.4, mz + 5.4]);
  for (let x = M.x0 + 4; x < M.x1 - 2; x += 9) for (const z of [M.z0 + 4, M.z1 - 4]) L.oaks.push([x, PAVE_TOP, z, 1.3]);
  for (const [x, z, ry] of [[mx - 9, mz, 0], [mx + 9, mz, 0], [mx, mz - 9, Math.PI / 2], [mx, mz + 9, Math.PI / 2]]) P(B(0.5, 0.45, 2.2), 0x6b4a2c, x, PAVE_TOP + 0.23, z, ry);
}

// ================================================================== MARKET SQUARE (El Mercado)
function buildMarketSquare(L) {
  const { P, foot, lights } = L;
  const S = SA_SITES.marketSquare;
  // the market hall: stucco and terracotta tile, a deep arcade along the street side
  const hx0 = S.x0 + 2, hx1 = S.x1 - 2, hz0 = S.z0 + 20, hz1 = S.z1 - 2;
  P(B(hx1 - hx0, 7, hz1 - hz0), 0xe8c98a, (hx0 + hx1) / 2, PAVE_TOP + 3.5, (hz0 + hz1) / 2);
  P(B(hx1 - hx0 + 1, 0.6, hz1 - hz0 + 1), 0xb4532a, (hx0 + hx1) / 2, PAVE_TOP + 7.3, (hz0 + hz1) / 2);
  for (let x = hx0 + 2.5; x < hx1 - 1; x += 4.6) { P(B(0.6, 4.2, 0.6), 0xf2e2b8, x, PAVE_TOP + 2.1, hz0 - 3); P(B(2.8, 3.2, 0.2), 0x4a3526, x + 2.3, PAVE_TOP + 1.6, hz0 + 0.02); }
  P(B(hx1 - hx0, 0.4, 3.4), 0xb4532a, (hx0 + hx1) / 2, PAVE_TOP + 4.4, hz0 - 1.7);
  addBlocker((hx0 + hx1) / 2, (hz0 + hz1) / 2, 0, (hx1 - hx0) / 2, (hz1 - hz0) / 2, PAVE_TOP + 7.6);
  for (let x = hx0 + 2.5; x < hx1 - 1; x += 4.6) addBlocker(x, hz0 - 3, 0, 0.35, 0.35, PAVE_TOP + 4.6);
  foot.push(['Market Square hall', hx0, hz0 - 3.4, hx1, hz1]);
  sign(L.root, 'MARKET SQUARE · EL MERCADO', '#b4532a', '#fff4dc', 12, 1.2, (hx0 + hx1) / 2, PAVE_TOP + 5.4, hz0 - 3.45, Math.PI);
  // the square in front: stalls with striped awnings, and papel picado (cut-paper flags) strung across it
  const col = [0xe0303a, 0x2e9aa8, 0xe8b832, 0x2f8f4a, 0xd9536a, 0x7a5fa8, 0xe07a2e];
  for (let k = 0; k < 6; k++) {
    const x = S.x0 + 5 + k * 8.2, z = S.z0 + 9;
    P(B(2.6, 0.9, 1.4), 0x8a6a4a, x, PAVE_TOP + 0.45, z); P(B(2.9, 0.08, 2.0), col[k % 7], x, PAVE_TOP + 2.4, z, 0, 0.18);
    for (const sx of [-1.3, 1.3]) P(CY(0.04, 0.04, 2.3, 6), C.iron, x + sx, PAVE_TOP + 1.15, z - 0.6);
    for (let j = 0; j < 4; j++) P(new THREE.IcosahedronGeometry(0.18, 0), col[(k + j + 2) % 7], x - 0.9 + j * 0.6, PAVE_TOP + 1.05, z);
    addBlocker(x, z, 0, 1.4, 0.8, PAVE_TOP + 1.0);
    foot.push(['market stall ' + k, x - 1.4, z - 0.8, x + 1.4, z + 0.8]);
  }
  for (let r = 0; r < 3; r++) for (let k = 0; k < 26; k++) {
    const x = S.x0 + 2 + k * 1.9, z = S.z0 + 4 + r * 5;
    lights.push({ geo: B(0.7, 0.55, 0.02), color: col[(k + r) % 7], x, y: PAVE_TOP + 4.4 - Math.sin(k / 25 * Math.PI) * 0.6, z });
  }
}

// ================================================================== TOWER LIFE BUILDING (1929): eight sides, brick, a green copper roof
function buildTowerLife(L) {
  const { root, foot, P } = L;
  const S = SA_SITES.towerLife, cx = (S.x0 + S.x1) / 2, cz = (S.z0 + S.z1) / 2;
  const brick = facadeMaterial('brick', 0xd8a88a, 1);
  const tiers = [[17, 0, 52], [14, 52, 84], [11.5, 84, 104]];          // [corner radius, from, to]
  for (const [r, y0, y1] of tiers) {
    const m = facadePrism(r, y1 - y0, 8, brick); m.position.set(cx, PAVE_TOP + y0, cz); root.add(m);
    P(new THREE.CylinderGeometry(r + 0.4, r + 0.4, 0.8, 8, 1, false, Math.PI / 8), C.limeLt, cx, PAVE_TOP + y1, cz);   // the stone band at each setback
  }
  // the hipped copper roof, eight-sided, and its lantern and spire
  P(new THREE.CylinderGeometry(0.6, 11.0, 13, 8, 1, false, Math.PI / 8), C.copper, cx, PAVE_TOP + 104.4 + 6.5, cz);
  P(new THREE.CylinderGeometry(0.9, 0.9, 3, 8), C.copper, cx, PAVE_TOP + 118.4, cz);
  P(new THREE.CylinderGeometry(0.05, 0.3, 4.5, 8), C.copper, cx, PAVE_TOP + 122, cz);
  addBlocker(cx, cz, 0, 16, 16, PAVE_TOP + 123);
  foot.push(['Tower Life Building', cx - 17, cz - 17, cx + 17, cz + 17]);
  sign(root, 'TOWER LIFE', '#2a2d31', '#e6dcc2', 5.6, 0.7, cx, PAVE_TOP + 4.6, cz - 16.0, Math.PI);
}

// ================================================================== TOWER OF THE AMERICAS (1968): Hemisfair
// A concrete shaft, the six-level top house at 170 m (the observation deck, the restaurant that turns), and the mast to
// 229 m. Three glass-fronted lifts run up the outside of the shaft; ride one up (E at the bottom) and walk round the deck.
function buildTowerOfAmericas(L) {
  const { P, foot, amenities, say, env, lights } = L;
  const { x, z, shaft } = TOWER_AM, base = PAVE_TOP, deck = TOWER_AM.deckY;
  // the park: lawn, paths, a fountain, trees
  const S = SA_SITES.hemisfair;
  P(B(S.x1 - S.x0, 0.06, S.z1 - S.z0), 0x6f9a48, (S.x0 + S.x1) / 2, PAVE_TOP + 0.03, (S.z0 + S.z1) / 2);
  for (const [px, pz, w, d] of [[x, (S.z0 + z) / 2, 4, z - S.z0], [(S.x0 + x) / 2, z, x - S.x0, 4]]) P(B(w, 0.08, d), 0xd6ccb8, px, PAVE_TOP + 0.05, pz);
  for (const [tx, tz] of [[S.x0 + 6, S.z0 + 6], [S.x1 - 6, S.z0 + 6], [S.x0 + 6, S.z1 - 6], [S.x1 - 6, S.z1 - 6], [S.x1 - 6, z]]) L.oaks.push([tx, PAVE_TOP, tz, 1.3]);
  // the shaft: tapering a little, lit grooves up it
  P(new THREE.CylinderGeometry(shaft * 0.92, shaft * 1.08, deck - 6 - base, 28), 0xd9d4c8, x, (base + deck - 6) / 2, z);
  // the entrance pavilion round its foot
  P(CY(14, 14, 5, 32), 0xbfc7cc, x, base + 2.5, z); P(CY(14.6, 14.6, 0.5, 32), 0xe8e4da, x, base + 5.2, z);
  addBlocker(x, z, 0, 13.6, 13.6, base + 5.5);
  foot.push(['Tower of the Americas', x - 14.6, z - 14.6, x + 14.6, z + 14.6]);
  // the top house: an underside flaring out, the glass observation level, the restaurant, a roof, the mast
  const prof = [[shaft * 0.92, deck - 6.5], [12, deck - 4.6], [19, deck - 1.4], [19.6, deck], [19.6, deck + 4.2], [18.6, deck + 4.6], [19.8, deck + 5.2], [19.8, deck + 9.4], [16, deck + 11], [8, deck + 13.4], [2.2, deck + 15]];
  // (drawn in three bands so the two glass rings are open: the underside to the deck floor, the slab between the deck and
  // the restaurant, and the roof)
  for (const [i0, i1] of [[0, 3], [4, 6], [7, prof.length - 1]]) P(new THREE.LatheGeometry(prof.slice(i0, i1 + 1).map(([r, y]) => new THREE.Vector2(r, y - deck)), 40), 0xe8e4da, x, deck, z);
  L.glass.push({ geo: new THREE.CylinderGeometry(19.55, 19.55, 3.6, 40, 1, true), color: 0xffffff, x, y: deck + 2.2, z });
  L.glass.push({ geo: new THREE.CylinderGeometry(19.75, 19.75, 3.8, 40, 1, true), color: 0xffffff, x, y: deck + 7.3, z });
  for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; P(B(0.12, 3.6, 0.12), 0x8a8f96, x + Math.cos(a) * 19.5, deck + 2.2, z + Math.sin(a) * 19.5); }
  P(CY(1.4, 2.2, deck + 15 + 2 - (deck + 13), 12), 0xd9d4c8, x, deck + 15, z);
  P(CY(0.35, 1.1, TOWER_AM.top - deck - 16, 10), 0xc8ccd0, x, (deck + 16 + TOWER_AM.top) / 2, z);
  lights.push({ geo: new THREE.SphereGeometry(0.5, 8, 6), color: 0xff3020, x, y: TOWER_AM.top + 0.3, z });
  // the deck inside: a floor round the core, the glass wall all round (you walk the ring)
  P(CY(19.3, 19.3, 0.3, 40), 0x8a7a6a, x, deck - 0.15, z);
  for (let k = 0; k < 8; k++) addWalkable(x, z, k * Math.PI / 8, 19, 7.8, deck);
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; addBlocker(x + Math.cos(a) * 19.8, z + Math.sin(a) * 19.8, -a, 0.3, 2.7, deck + 3.6, deck - 1); }
  addBlocker(x, z, 0, 3.6, 3.6, deck + 4, deck - 1);                    // the lift core in the middle
  P(CY(3.8, 3.8, 4.0, 20), 0xbfb6a6, x, deck + 2.0, z);
  addInterior(x, z, 0, 19.4, 19.4, deck, deck + 4.0);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3; P(B(1.4, 1.1, 0.5), 0x2a2d31, x + Math.cos(a) * 17.6, deck + 1.0, z + Math.sin(a) * 17.6, -a + Math.PI / 2); }   // the telescopes' stands
  // three glass-fronted lifts outside the shaft
  const LIFTS = [0, 2.094, 4.189].map((a) => ({ a, m: null }));
  const cabGeo = (() => { const p = [{ geo: B(2.4, 2.6, 2.0), color: 0x9fb0bc, y: 1.3 }, { geo: B(2.6, 0.3, 2.2), color: 0xe8e4da, y: 2.75 }, { geo: B(2.6, 0.3, 2.2), color: 0xe8e4da, y: -0.15 }]; return mergeParts(p); })();
  for (const l of LIFTS) {
    const r = shaft + 1.4, lx = x + Math.cos(l.a) * r, lz = z + Math.sin(l.a) * r;
    l.m = new THREE.Mesh(cabGeo, PART_MAT); l.m.position.set(lx, base, lz); l.m.rotation.y = -l.a + Math.PI / 2; L.root.add(l.m);
    P(B(0.3, deck - 6 - base, 0.3), 0x8a8f96, x + Math.cos(l.a) * (shaft + 0.2), (base + deck - 6) / 2, z + Math.sin(l.a) * (shaft + 0.2));   // its rail
    l.x = lx; l.z = lz;
  }
  // riding up: the cab you board climbs (about 40 s, as the real one takes about a minute); at the top you step out onto the deck
  const ride = { on: false, t: 0, up: true, lift: null };
  const RIDE = 40;
  const gate = { x: x - 15.6, z };
  amenities.push({ x: gate.x, z: gate.z, y: PAVE_TOP, r: 2.8, label: '🗼 Press E — ride the glass lift up the Tower of the Americas (170 m)', use: () => startRide(true) });
  amenities.push({ x: x - 4.8, z, y: deck, r: 2.4, label: '🗼 Press E — ride the lift back down', use: () => startRide(false) });
  amenities.push({ x: x + Math.cos(0.3) * 15.8, z: z + Math.sin(0.3) * 15.8, y: deck, r: 2.2, label: '🔭 Press E — look through the telescope', use: () => say('🔭 You can see the whole of San Antonio: the Alamo, the River Walk, the cathedral on Main Plaza, the retail park past the railroad, and the Hill Country rolling away to New Braunfels.', 7000) });
  function startRide(up) {
    if (ride.on) return;
    ride.on = true; ride.t = 0; ride.up = up; ride.lift = LIFTS[0];
    say(up ? '🗼 The doors close and the glass lift glides up the outside of the tower. Up to 170 m in 40 seconds!' : '🗼 Down you go, back to Hemisfair.', 5000);
  }
  let phase = 0;
  function update(dt, px, py, pz) {
    phase += dt;
    LIFTS.forEach((l, i) => {
      let y;
      if (ride.on && l === ride.lift) {
        ride.t += dt;
        const k = Math.min(1, ride.t / RIDE), e = k * k * (3 - 2 * k);
        y = ride.up ? base + (deck - 6 - base) * e : deck - 6 - (deck - 6 - base) * e;
        if (env.moveTo) env.moveTo(l.x - Math.cos(l.a) * 0.2, y + 0.05, l.z - Math.sin(l.a) * 0.2);
        if (k >= 1) {
          ride.on = false;
          if (ride.up) { if (env.moveTo) env.moveTo(x - 6.5, deck + 0.05, z); say('🗼 Ding! The observation deck, 170 m up. Walk round the glass: the whole city is below you.', 6000); }
          else { if (env.moveTo) env.moveTo(gate.x - 1.5, PAVE_TOP + 0.05, gate.z); say('🗼 Back on the ground in Hemisfair.', 3500); }
        }
      } else {
        const c = ((phase / 50 + i / 3) % 1), u = c < 0.5 ? c * 2 : 2 - c * 2;   // the others go up and down by themselves
        y = base + (deck - 6 - base) * (u * u * (3 - 2 * u));
      }
      l.m.position.y = y;
    });
  }
  return { update, ride, lifts: LIFTS, startRide };
}

// ================================================================== the named towers of the skyline
function buildSkyline(L) {
  const { root, foot, P } = L;
  const tower = (site, o, name) => {
    const cx = (site.x0 + site.x1) / 2, cz = (site.z0 + site.z1) / 2;
    const b = buildTower({ ...o, podium: o.podium ?? true });
    b.position.set(cx, PAVE_TOP, cz); root.add(b);
    addBlocker(cx, cz, 0, o.w / 2 + 1.8, o.d / 2 + 1.8, PAVE_TOP + (b.userData.height || o.h));
    foot.push([name, cx - o.w / 2 - 1.5, cz - o.d / 2 - 1.5, cx + o.w / 2 + 1.5, cz + o.d / 2 + 1.5]);
    return { cx, cz, top: PAVE_TOP + (b.userData.height || o.h) };
  };
  // FROST TOWER (2019, 141 m): blue glass, and a sloping glass crown like a sail
  { const t = tower(SA_SITES.frost, { w: 34, d: 30, h: 126, style: 'glass', tint: 0xa9cdea, variant: 2, crown: 'flat', seed: 141 }, 'Frost Tower');
    const sail = new THREE.BufferGeometry(); const v = [-17, 0, -15, 17, 0, -15, 17, 0, 15, -17, 0, 15, -17, 18, -15, 17, 18, -15];
    sail.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); sail.setIndex([0, 4, 1, 1, 4, 5, 3, 2, 4, 2, 5, 4, 1, 5, 2, 0, 3, 4]); sail.computeVertexNormals();
    L.glass.push({ geo: sail, color: 0xffffff, x: t.cx, y: t.top - 2, z: t.cz });
    for (const s of [-1, 1]) P(B(0.3, 0.3, 30.5), 0x8a8f96, t.cx + s * 17, t.top + 8, t.cz, 0, Math.atan2(18, 30) * -1); }
  // WESTON CENTRE (1989, 135 m): reflective glass, stepped top
  tower(SA_SITES.weston, { w: 32, d: 30, h: 128, style: 'glass', tint: 0xd8e2ea, variant: 1, crown: 'step', seed: 135 }, 'Weston Centre');
  // MARRIOTT RIVERCENTER (1988, 166 m): the tallest building in town, rose granite and bronze glass, a stepped crown
  tower(SA_SITES.rivercenter, { w: 34, d: 32, h: 150, style: 'office', tint: 0xd8a890, variant: 0, crown: 'step', seed: 166 }, 'Marriott Rivercenter');
  sign(root, 'SAN ANTONIO MARRIOTT RIVERCENTER', '#3a2a22', '#f2e6d2', 14, 1.0, 595, PAVE_TOP + 5.2, SA_SITES.rivercenter.z1 + 0.6, 0);
}

// ================================================================== the River Walk island: cafes inside the loop
function buildIsland(L) {
  const { P } = L;
  // inside the loop, between the arms (the avenue and the street cross it on bridges): cafe terraces and trees
  for (const [x, z] of [[405, 1112], [405, 1124], [437, 1112], [437, 1124], [405, 1148], [437, 1148]]) {
    if (inChannel(x, z, 2) || inROW(x, z)) continue;
    const uc = C.umb[(x + z) % C.umb.length];
    P(CY(0.45, 0.45, 0.04, 16), C.white, x, PAVE_TOP + 0.75, z); P(CY(0.04, 0.04, 2.4, 8), C.white, x, PAVE_TOP + 1.2, z); P(new THREE.ConeGeometry(1.5, 0.6, 12, 1, true), uc, x, PAVE_TOP + 2.5, z);
    addBlocker(x, z, 0, 0.5, 0.5, PAVE_TOP + 0.8);
  }
  for (const [x, z] of [[398, 1104], [442, 1104], [398, 1131], [442, 1131]]) if (!inChannel(x, z, 1) && !inROW(x, z)) L.oaks.push([x, PAVE_TOP, z, 1.0]);
}

// ================================================================== ALAMO CITY DIE-CAST (the game's own store)
export const SA_DIECAST_STORE = {
  id: 'sa_diecast', name: 'ALAMO CITY DIE-CAST', col: 0x1d3f6e, fg: '#ffd23b', clerk: 0x1d3f6e,
  blurb: 'Die-cast cars, trucks, trains and race cars, 1:18 to 1:64.',
  items: [
    { name: 'Spurs Silver & Black Pickup 1:24', emoji: '🛻', price: 45, look: 'roadmodel', c: 0xc4c8cc, a: 0x17181b, o: { type: 'pickup', k: 1 / 24, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:24' },
    { name: 'San Antonio Police Cruiser 1:24', emoji: '🚓', price: 40, look: 'roadmodel', c: 0x17181b, a: 0xf2f2f2, o: { type: 'police', k: 1 / 24, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:24' },
    { name: 'Yellow Cab 1:24', emoji: '🚕', price: 35, look: 'roadmodel', c: 0xf2c300, a: 0x17181b, o: { type: 'taxi', k: 1 / 24, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:24' },
    { name: 'Lone Star Muscle Coupe 1:18', emoji: '🚗', price: 70, look: 'roadmodel', c: 0xb3161c, a: 0xf2f2f2, o: { type: 'coupe', k: 1 / 18, base: 0x17181b, stripe: 0xf2f2f2 }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:18' },
    { name: 'Hill Country SUV 1:24', emoji: '🚙', price: 40, look: 'roadmodel', c: 0x2b6b3a, a: null, o: { type: 'suv', k: 1 / 24, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:24' },
    { name: 'Riverside Roadster 1:18', emoji: '🏎️', price: 75, look: 'roadmodel', c: 0x2d5fa8, a: null, o: { type: 'roadster', k: 1 / 18, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:18' },
    { name: 'Le Mans Hypercar #7 1:18', emoji: '🏁', price: 90, look: 'roadmodel', c: 0xe9e9e6, a: 0xd40000, o: { type: 'hypercar', k: 1 / 18, base: 0x17181b, number: 7 }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:18' },
    { name: 'Hyper Supercar 1:18', emoji: '🏎️', price: 85, look: 'roadmodel', c: 0xf28c28, a: 0x17181b, o: { type: 'super', k: 1 / 18, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:18' },
    { name: 'City Bus 1:64', emoji: '🚌', price: 25, look: 'roadmodel', c: 0x1d6fb8, a: 0xf2f2f2, o: { type: 'bus', k: 1 / 64, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:64' },
    { name: 'Delivery Van 1:43', emoji: '🚐', price: 28, look: 'roadmodel', c: 0xf2f2f2, a: 0x1d3f6e, o: { type: 'van', k: 1 / 43, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:43' },
    { name: 'Electric Sedan 1:24', emoji: '🚗', price: 38, look: 'roadmodel', c: 0xe9e9e6, a: null, o: { type: 'electric', k: 1 / 24, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:24' },
    { name: 'Cybercab 1:24', emoji: '🚕', price: 42, look: 'roadmodel', c: 0xc8ccd0, a: null, o: { type: 'cybercab', k: 1 / 24, base: 0x17181b }, stockLook: 'box', sub: 'Alamo City Die-Cast · 1:24' },
    { name: 'Alamo City Grand Prix Car #1', emoji: '🏎️', price: 60, look: 'f1', c: 0x1d3f6e, a: 0xffd23b, o: { number: 1, size: 0.8, helmet: 0xffd23b, style: 0 }, sub: 'Alamo City Die-Cast · the store\'s own race car' },
    { name: 'Lone Star Grand Prix Car #36', emoji: '🏎️', price: 60, look: 'f1', c: 0xb3161c, a: 0xf2f2f2, o: { number: 36, size: 0.8, helmet: 0xf2f2f2, style: 1 }, sub: 'Alamo City Die-Cast · 1836 colours' },
    { name: 'Alamo Die-Cast Cap', emoji: '🧢', price: 20, look: 'f1cap', c: 0x1d3f6e, a: 0xffd23b, sub: 'Alamo City Die-Cast, San Antonio' },
  ],
};
extendShop({ stores: [SA_DIECAST_STORE] });

function buildDieCast(L) {
  const { P, foot, root } = L;
  const S = SA_SITES.diecast;                                           // x 221..247, z 1146..1166, the front on the street (north)
  const W = S.x1 - S.x0, D = S.z1 - S.z0, cx = (S.x0 + S.x1) / 2, H = 4.2, FL = PAVE_TOP;
  // the building: two storeys of red brick, a shopfront of glass with the name over it, the door in the middle
  const body = facadeBox(W, 8.2, D, facadeMaterial('brick', 0xe8c0a8, 2)); body.position.set(cx, FL + 4.6 + 4.1, (S.z0 + S.z1) / 2); root.add(body);
  P(B(W + 0.4, 0.5, D + 0.4), C.limeLt, cx, FL + 4.4, (S.z0 + S.z1) / 2);
  for (const sd of [-1, 1]) { P(B(0.3, H + 0.4, D), 0xe6e0d6, cx + sd * (W / 2 - 0.15), FL + (H + 0.4) / 2, (S.z0 + S.z1) / 2); addBlocker(cx + sd * (W / 2 - 0.15), (S.z0 + S.z1) / 2, 0, 0.2, D / 2, FL + H); }
  P(B(W, H + 0.4, 0.3), 0xe6e0d6, cx, FL + (H + 0.4) / 2, S.z1 - 0.15); addBlocker(cx, S.z1 - 0.15, 0, W / 2, 0.2, FL + H);
  P(B(W, 0.25, D), 0x8a8f96, cx, FL + H + 0.15, (S.z0 + S.z1) / 2);
  P(B(W - 0.6, 0.04, D - 0.6), 0xf4f2ee, cx, FL + H - 0.03, (S.z0 + S.z1) / 2);
  P(B(W - 0.4, 0.04, D - 0.4), 0xd9d3c6, cx, FL + 0.02, (S.z0 + S.z1) / 2);
  for (let x = S.x0 + 2; x < S.x1 - 1; x += 3) L.lights.push({ geo: B(0.2, 0.05, D - 2), color: 0xfff6e0, x, y: FL + H - 0.07, z: (S.z0 + S.z1) / 2 });
  // the front: glass each side of the 2.4 m door, a navy fascia with the name
  const door = 2.4, side = (W - door) / 2;
  for (const sd of [-1, 1]) { L.glass.push({ geo: B(side - 0.4, 3.2, 0.05), color: 0xffffff, x: cx + sd * (door / 2 + side / 2), y: FL + 1.9, z: S.z0 + 0.1 }); addBlocker(cx + sd * (door / 2 + side / 2), S.z0 + 0.1, 0, side / 2 - 0.1, 0.2, FL + H); P(B(side - 0.4, 0.3, 0.3), 0x2b2d31, cx + sd * (door / 2 + side / 2), FL + 0.15, S.z0 + 0.1); }
  P(B(W, 0.9, 0.35), SA_DIECAST_STORE.col, cx, FL + H - 0.2, S.z0);
  sign(root, SA_DIECAST_STORE.name, '#1d3f6e', '#ffd23b', 9, 0.7, cx, FL + H - 0.2, S.z0 - 0.2, Math.PI, { lit: true, px: 2048 });
  addWalkable(cx, (S.z0 + S.z1) / 2, 0, W / 2, D / 2, FL + 0.02);
  addInterior(cx, (S.z0 + S.z1) / 2, 0, W / 2 - 0.3, D / 2 - 0.3, FL, FL + H);
  addBlocker(cx, (S.z0 + S.z1) / 2, 0, W / 2, D / 2, FL + 12.8, FL + H + 0.1);    // (the storey above: closed)
  foot.push(['Alamo City Die-Cast', S.x0, S.z0, S.x1, S.z1]);
  // the inside, built when you are near: shop.js's shelf, prices, till and clerk along the back wall, and tables in front
  const labels = { item: null, till: null };
  let built = null, am = [];
  const fx = {
    update(px, pz) {
      const d = Math.hypot(px - cx, pz - (S.z0 + S.z1) / 2);
      if (!built && d < 70) fitOut();
      else if (built && d > 110) { root.remove(built); built.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); built = null; am = []; }
    },
    near: (x, z) => (built && Math.abs(x - cx) < 30 && Math.abs(z - (S.z0 + S.z1) / 2) < 25 ? am : []),
    setShopLabels(item, till) { labels.item = item; labels.till = till; },
    fitOutNow() { if (!built) fitOut(); return am.length; },
    door: { x: cx, z: S.z0 - 1.5 },
  };
  let blocked = false;
  function fitOut() {
    // the store's own frame: origin at the middle of the front, x in from the front (south), z across (east is -z)
    const g = new THREE.Group(); g.position.set(cx, FL - 0.3, S.z0); g.rotation.y = -Math.PI / 2;
    const detail = new THREE.Group(); g.add(detail); g.userData.detail = detail;
    const Pp = [], Ll = [], Cc = [];
    const Wf = (x, z) => [cx - z, S.z0 + x];
    const host = {
      group: g, lights: Ll, ceil: Cc, glass: [],
      P: (geo, color, x, y, z, ry = 0) => Pp.push({ geo, color, x, y, z, ry }),
      box: (w, h, d, color, x, y, z) => Pp.push({ geo: B(w, h, d), color, x, y, z }),
      block: (x, z, hx, hz, top) => { if (blocked) return; const [wx, wz] = Wf(x, z); addBlocker(wx, wz, -Math.PI / 2, hx, hz, FL - 0.3 + top); },
    };
    const st = buildStore(SA_DIECAST_STORE, { x0: D - 6.5, x1: D - 0.3, z0: -W / 2 + 0.4, z1: W / 2 - 0.4 }, host);
    const where = { def: SA_DIECAST_STORE, x: cx, z: (S.z0 + S.z1) / 2, r: 20 };
    const out = [];
    const itemAm = (item, x, z) => { const [wx, wz] = Wf(x, z); out.push({ x: wx, z: wz, y: FL, r: 0.9, kind: 'shopitem', item, store: st, get label() { return labels.item ? labels.item(item, st) : `🛒 Press E — ${item.name}`; }, use: (c) => c.shop.add(item, SA_DIECAST_STORE, where) }); };
    for (const pr of st.products) itemAm(pr.item, pr.x, pr.z);
    { const [tx, tz] = Wf(st.till.x, st.till.z); out.push({ x: tx, z: tz, y: FL, r: 1.7, kind: 'shoptill', store: st, get label() { return labels.till ? labels.till(SA_DIECAST_STORE) : `🧾 Press E — ${SA_DIECAST_STORE.name}`; }, use: (c) => c.shop.checkout(SA_DIECAST_STORE, where) }); }
    // glass display tables in front with more models (three to a table)
    const { show, finish } = productBaker(detail);
    let k = 0;
    for (const x of [3.4, 7.6]) for (const z of [-7.5, -3.5, 3.5, 7.5]) {
      Pp.push({ geo: B(1.0, 0.85, 2.0), color: 0x2b2d31, x, y: 0.3 + 0.43, z }, { geo: B(1.05, 0.04, 2.05), color: 0x1d3f6e, x, y: 0.3 + 0.87, z });
      host.block(x, z, 0.52, 1.02, 0.3 + 0.9);
      for (let j = 0; j < 3; j++, k++) { const item = SA_DIECAST_STORE.items[k % SA_DIECAST_STORE.items.length]; show(makeOf(item)(), x, 0.3 + 0.89, z + (j - 1) * 0.62, -Math.PI / 2, 1); itemAm(item, x - 0.95, z + (j - 1) * 0.62); }
    }
    finish();
    const m = new THREE.Mesh(mergeParts(Pp), PART_MAT); m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (Ll.length) g.add(new THREE.Mesh(mergeParts(Ll), LIGHT_MAT));
    if (Cc.length) g.add(new THREE.Mesh(mergeParts(Cc), new THREE.MeshBasicMaterial({ vertexColors: true })));
    root.add(g); built = g; am = out; blocked = true;
  }
  return fx;
}

// ================================================================== traffic round the blocks
// Three loops of streets; cars keep to the right-hand lane at 9 m/s (about 20 mph) and slow round the corners. They do
// not stop for each other at the corners (the loops are laid so that no two run the same stretch the same way).
function buildTraffic(root) {
  const LOOPS = [
    { pts: [[210, 1000], [490, 1000], [490, 1136], [210, 1136]], n: 7 },      // west and middle: clockwise
    { pts: [[280, 1204], [420, 1204], [420, 1068], [280, 1068]], n: 4 },      // south-west: anticlockwise
    { pts: [[490, 1068], [630, 1068], [630, 1000], [490, 1000]], n: 3 },      // the Rivercenter's block
    { pts: [[350, 1136], [560, 1136], [560, 1204], [350, 1204]], n: 4 },      // Hemisfair's side
  ];
  const lane = 1.85;
  const paths = LOOPS.map((lp) => {
    const P = lp.pts, segs = [];
    let tot = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      // the right-hand lane: to the right of the way of travel (x is east, z is south: right of (ux, uz) is (-uz, ux))
      segs.push({ ax: a[0] - uz * lane, az: a[1] + ux * lane, ux, uz, L, s0: tot }); tot += L;
    }
    return { segs, L: tot, n: lp.n };
  });
  const types = ['sedan', 'suv', 'taxi', 'sedan', 'pickup', 'electric', 'van'];
  const cars = [];
  const fleets = new Map();
  paths.forEach((p, pi) => { for (let k = 0; k < p.n; k++) { const t = types[(pi * 3 + k) % types.length]; if (!fleets.has(t)) fleets.set(t, []); fleets.get(t).push({ p, s: k * p.L / p.n, t, i: fleets.get(t).length, color: t === 'taxi' ? 0xf2c300 : ROADCAR_COLORS[(pi * 5 + k * 3) % ROADCAR_COLORS.length] }); } });
  const meshes = [];
  for (const [t, list] of fleets) {
    const g = roadCarFleet(t, list.map((c) => ({ x: 0, y: ROAD_TOP, z: 0, yaw: 0, color: c.color })));
    g.children.forEach((m) => { m.frustumCulled = false; m.userData.noCull = true; });
    root.add(g); meshes.push(g);
    for (const c of list) { c.g = g; cars.push(c); }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function update(dt) {
    for (const c of cars) {
      c.s = (c.s + dt * 9) % c.p.L;
      const segs = c.p.segs; let k = 0; while (k < segs.length - 1 && segs[k + 1].s0 <= c.s) k++;
      const sg = segs[k], d = c.s - sg.s0;
      let x = sg.ax + sg.ux * d, z = sg.az + sg.uz * d, yaw = Math.atan2(sg.ux, sg.uz);
      // round the corner: blend into the next leg over the last 6 m
      const rem = sg.L - d;
      if (rem < 6) { const nx = segs[(k + 1) % segs.length], f = (6 - rem) / 12; yaw = Math.atan2(sg.ux * (1 - f) + nx.ux * f, sg.uz * (1 - f) + nx.uz * f); }
      e.set(0, yaw, 0, 'YXZ'); m4.compose(v.set(x, ROAD_TOP, z), q.setFromEuler(e), one);
      for (const m of c.g.children) m.setMatrixAt(c.i, m4);
    }
    for (const g of meshes) for (const m of g.children) m.instanceMatrix.needsUpdate = true;
  }
  return { update, cars };
}
