// houston.js — Houston, the big city on the Gulf coastal plain (ground ≈ 2.8).
// A dense chunky downtown skyline of boxy skyscrapers south of the rail, a grand
// classical Union Station beside the track with a clock tower and platform canopy,
// and the Port of Houston along the Ship Channel: an oil refinery of storage tanks,
// distillation towers, flare stacks and pipe racks, gantry container cranes on the
// wharves, and a couple of docked tanker ships bobbing on the channel water.
// Chunky merged vertex-color geometry — a few merged meshes, one THREE.Group —
// all sharing PART_MAT, with one shared water-free build (channel water lives in
// river.js). Rail clearance (≥25m) honored against the Houston–Galveston loop:
//   downtown north edge  [2300,1300]→[2580,1258]→[2860,1280]→[2990,1330]
//   bending to the bay   [3090,1410]→[3150,1510]
//   and the return leg   [2304,1360]→[2326,1430]→[2352,1530] (west of the port)
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp, lerp } from './util.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { SITES } from './route.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);

// downtown palette
const GLASS = 0x6f97c4, STEEL = 0x8a96a4, TAN = 0xcbb894, DARK = 0x49515e;
const WINDOW = 0x2c333d;           // dark window-band emissive-ish
// station palette
const CREAM = 0xe7dcc2, STONE = 0xd6c8a6, COPPER = 0x4f8f7a, REDTILE = 0xb2503a;
// port palette
const TANKW = 0xeae6da, TANKC = 0xd8d2c0, PIPE = 0xb6bcc4, STRUCT = 0xe8a33d;
const HULL = 0x2b3440, FLAME = 0xff7a1e;

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// =============================================================================
// 1. DOWNTOWN SKYLINE — a dense cluster of chunky boxy skyscrapers, x 2540-2860,
//    z 1340-1470 (SOUTH of the rail; ≥25m clear of the [2580,1258] north leg).
// =============================================================================
function buildDowntown(scene, rng) {
  const parts = [];
  const G = SITES.houston.ground;
  const colors = [GLASS, STEEL, TAN, DARK];

  // each tower: a footprint, a height band, an optional setback + crown style.
  // Laid out on a loose grid so they read as a real downtown core from afar.
  const towers = [];
  const gridX = [2548, 2580, 2614, 2650, 2688, 2726, 2764, 2802, 2840];
  const gridZ = [1352, 1388, 1424, 1460];
  for (let i = 0; i < gridX.length; i++) {
    for (let j = 0; j < gridZ.length; j++) {
      // jitter the grid so it's not a checkerboard; skip a few for plazas
      if (rng() < 0.16) continue;
      const x = gridX[i] + (rng() - 0.5) * 14;
      const z = gridZ[j] + (rng() - 0.5) * 14;
      const w = lerp(14, 30, rng());
      const d = lerp(14, 28, rng());
      // tallest towers cluster toward the middle of the core
      const dC = Math.hypot(x - 2694, z - 1406);
      const tall = clamp(1 - dC / 220, 0, 1);
      const h = lerp(35, 115, tall * rng() * 0.7 + tall * 0.3 + rng() * 0.15);
      const yaw = (rng() - 0.5) * 0.5;
      towers.push({ x, z, w, d, h, yaw, c: colors[(i + j) % colors.length], seed: rng() });
    }
  }

  for (const t of towers) {
    // local-space build (yaw applied to whole mesh): main shaft centered at origin
    const tp = [];
    tp.push({ geo: B(t.w, t.h, t.d), color: t.c, y: t.h / 2 });
    // window bands: rows of dark emissive-ish strips up each long face
    const floors = Math.max(4, Math.floor(t.h / 4.2));
    for (let f = 1; f < floors; f++) {
      const fy = f * (t.h / floors);
      tp.push({ geo: B(t.w * 0.86, 1.5, 0.2), color: WINDOW, y: fy, z: t.d / 2 + 0.02 });
      tp.push({ geo: B(t.w * 0.86, 1.5, 0.2), color: WINDOW, y: fy, z: -t.d / 2 - 0.02 });
      tp.push({ geo: B(0.2, 1.5, t.d * 0.86), color: WINDOW, x: t.w / 2 + 0.02, y: fy });
      tp.push({ geo: B(0.2, 1.5, t.d * 0.86), color: WINDOW, x: -t.w / 2 - 0.02, y: fy });
    }
    // corner pilasters (slightly lighter) to give the box edges
    const edge = new THREE.Color(t.c).offsetHSL(0, 0, 0.08).getHex();
    for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      tp.push({ geo: B(1.0, t.h, 1.0), color: edge, x: ex * (t.w / 2 - 0.4), y: t.h / 2, z: ez * (t.d / 2 - 0.4) });
    }

    // roof style: flat cap, stepped setback, or antenna/spire
    const style = t.seed;
    let topY = t.h;
    if (style < 0.4) {
      // stepped setback: a smaller box stacked on top
      const sw = t.w * lerp(0.45, 0.7, t.seed * 2);
      const sd = t.d * lerp(0.45, 0.7, t.seed * 2);
      const sh = lerp(6, 18, t.seed * 2);
      tp.push({ geo: B(sw, sh, sd), color: t.c, y: t.h + sh / 2 });
      tp.push({ geo: B(sw + 0.4, 0.6, sd + 0.4), color: DARK, y: t.h + sh + 0.3 });
      topY = t.h + sh;
      // a thin antenna on some setback towers
      if (t.seed < 0.2) {
        tp.push({ geo: CYL(0.12, 0.18, lerp(6, 14, t.seed * 5), 6), color: 0x33363b, y: topY + lerp(3, 7, t.seed * 5) });
        topY += lerp(6, 14, t.seed * 5);
      }
    } else if (style < 0.62) {
      // flat parapet with a rooftop mechanical box + tall mast
      tp.push({ geo: B(t.w + 0.3, 0.9, t.d + 0.3), color: DARK, y: t.h + 0.45 });
      tp.push({ geo: B(t.w * 0.4, 2.2, t.d * 0.4), color: 0x6f7278, y: t.h + 1.5 });
      const mast = lerp(8, 20, (style - 0.4) * 4);
      tp.push({ geo: CYL(0.1, 0.16, mast, 6), color: 0x33363b, y: t.h + 2.6 + mast / 2 });
      topY = t.h + 2.6 + mast;
    } else {
      // pitched / stepped crown (a couple of shrinking caps + short spire)
      tp.push({ geo: B(t.w * 0.8, 3, t.d * 0.8), color: t.c, y: t.h + 1.5 });
      tp.push({ geo: B(t.w * 0.55, 3, t.d * 0.55), color: edge, y: t.h + 4.5 });
      tp.push({ geo: new THREE.ConeGeometry(Math.min(t.w, t.d) * 0.22, 5, 4), color: DARK, y: t.h + 8.5, ry: Math.PI / 4 });
      topY = t.h + 11;
      if (style > 0.85) {
        tp.push({ geo: CYL(0.08, 0.1, 6, 6), color: 0x33363b, y: topY + 3 });
        topY += 6;
      }
    }

    const mesh = staticMesh(tp);
    mesh.position.set(t.x, G, t.z);
    mesh.rotation.y = t.yaw;
    scene.add(mesh);
    addBlocker(t.x, t.z, t.yaw, t.w / 2 + 0.3, t.d / 2 + 0.3, G + topY);
  }

  // ground plaza slabs tying the core together (one merged mesh, sits on ground)
  for (const [px, pz, pw, pd] of [[2640, 1406, 130, 150], [2760, 1430, 120, 110]]) {
    const g = heightAt(px, pz);
    parts.push({ geo: B(pw, 0.18, pd), color: 0x9a958c, x: px, y: g + 0.05, z: pz });
  }
  // a few street-tree dots + planter rings around the plaza edges
  for (let i = 0; i < 22; i++) {
    const tx = 2548 + rng() * 300, tz = 1346 + rng() * 130;
    const g = heightAt(tx, tz);
    parts.push({ geo: CYL(0.16, 0.22, 1.6, 6), color: 0x6b4a2c, x: tx, y: g + 0.8, z: tz });
    parts.push({ geo: new THREE.DodecahedronGeometry(1.3, 0), color: 0x4f9140, x: tx, y: g + 2.4, z: tz, sy: 0.78 });
  }
  scene.add(staticMesh(parts));
}

// =============================================================================
// 2. UNION STATION — a grand low-rise classical passenger terminal beside the
//    rail at ~(2330, 1352): cream stone, columned arched facade, a clock tower,
//    a red-tile roof, and a covered platform canopy along the track. Faces SOUTH
//    (toward downtown / +z); the rail passes just NORTH (z≈1300).
// =============================================================================
function buildUnionStation(scene) {
  const sx = 2330, sz = 1356;
  const g = heightAt(sx, sz);
  const parts = [];

  // --- main hall: long cream block with a stone base, ~44m along x ----------
  const HALLW = 44, HALLD = 16, HALLH = 11;
  parts.push({ geo: B(HALLW, HALLH, HALLD), color: CREAM, y: HALLH / 2 });
  parts.push({ geo: B(HALLW + 1.0, 1.4, HALLD + 1.0), color: STONE, y: 0.7 });        // base course
  parts.push({ geo: B(HALLW + 0.8, 0.8, HALLD + 0.8), color: STONE, y: HALLH + 0.2 }); // cornice
  // red-tile hipped roof over the hall
  parts.push({ geo: B(HALLW + 0.4, 0.16, HALLD + 0.4), color: REDTILE, y: HALLH + 0.9 });
  parts.push({ geo: B(HALLW * 0.7, 2.4, HALLD * 0.6), color: REDTILE, y: HALLH + 2.0, sx: 1, sz: 1 });

  // --- columned + arched facade along the south face (z = +HALLD/2) ---------
  const fz = HALLD / 2;
  for (let i = -4; i <= 4; i++) {
    const cx = i * 4.4;
    // column shaft + cap + base
    parts.push({ geo: CYL(0.5, 0.55, 7.5, 10), color: STONE, x: cx, y: 3.95, z: fz + 1.1 });
    parts.push({ geo: B(1.3, 0.4, 1.3), color: CREAM, x: cx, y: 7.9, z: fz + 1.1 });
    parts.push({ geo: B(1.3, 0.5, 1.3), color: STONE, x: cx, y: 0.45, z: fz + 1.1 });
    // arch over each bay (a curved-ish stepped lintel using two angled boxes)
    if (i < 4) {
      const mx = cx + 2.2;
      parts.push({ geo: B(3.6, 0.7, 0.6), color: STONE, x: mx, y: 8.3, z: fz + 1.1 });
      parts.push({ geo: B(1.0, 1.3, 0.5), color: WINDOW, x: mx, y: 6.4, z: fz + 0.9 }); // arched window glass
    }
  }
  // entablature beam carried by the columns
  parts.push({ geo: B(HALLW - 2, 1.0, 1.4), color: CREAM, y: 8.9, z: fz + 1.1 });
  // grand central doorway
  parts.push({ geo: B(5.0, 6.0, 0.5), color: 0x4a3526, y: 3.0, z: fz + 0.3 });
  parts.push({ geo: B(5.8, 0.6, 1.0), color: STONE, y: 6.2, z: fz + 0.4 });
  // entrance steps (walkable)
  for (let s = 0; s < 3; s++) {
    const sw = 9 - s * 0.0;
    parts.push({ geo: B(sw, 0.35, 1.0), color: STONE, x: 0, y: 0.18 + s * 0.0 + 0.0, z: fz + 1.9 + s * 1.0 });
  }

  // --- the clock tower rising over the west end -----------------------------
  const tx = -HALLW / 2 + 6;
  parts.push({ geo: B(8, 22, 8), color: CREAM, x: tx, y: 11, z: 0 });
  parts.push({ geo: B(8.6, 1.0, 8.6), color: STONE, x: tx, y: 22.2, z: 0 });          // tower cornice
  parts.push({ geo: B(7, 5, 7), color: STONE, x: tx, y: 25.0, z: 0 });                // belfry
  parts.push({ geo: new THREE.ConeGeometry(5.6, 5, 4), color: COPPER, x: tx, y: 30.0, z: 0, ry: Math.PI / 4 }); // copper roof
  parts.push({ geo: CYL(0.12, 0.12, 3, 6), color: COPPER, x: tx, y: 33.5, z: 0 });    // finial
  // clock faces on south & east of the belfry-base
  parts.push({ geo: CYL(1.6, 1.6, 0.3, 14), color: 0xf5f1e4, x: tx, y: 19.5, z: 4.05, rx: Math.PI / 2 });
  parts.push({ geo: B(0.16, 1.1, 0.1), color: 0x2c2c30, x: tx, y: 19.9, z: 4.2 });
  parts.push({ geo: B(0.7, 0.16, 0.1), color: 0x2c2c30, x: tx + 0.3, y: 19.5, z: 4.2 });
  parts.push({ geo: CYL(1.6, 1.6, 0.3, 14), color: 0xf5f1e4, x: tx + 4.05, y: 19.5, z: 0, rz: Math.PI / 2 });

  const mesh = staticMesh(parts);
  mesh.position.set(sx, g, sz);
  scene.add(mesh);
  addBlocker(sx, sz, 0, HALLW / 2 + 0.5, HALLD / 2 + 0.5, g + HALLH + 2);
  addBlocker(sx + tx, sz, 0, 4.3, 4.3, g + 33);
  // walkable entrance steps + apron in front of the doors
  addWalkable(sx, sz + fz + 2.5, 0, 5, 2.0, g + 0.36);

  // --- covered platform canopy beside the track (north side, z ≈ 1340) ------
  const cz = 1340;
  const cparts = [];
  const CANW = 40;
  // platform slab (walkable)
  cparts.push({ geo: B(CANW, 0.4, 6), color: 0xb8b2a4, x: sx, y: 0.2, z: cz });
  // roof deck on posts
  cparts.push({ geo: B(CANW, 0.4, 7), color: 0x6e7480, x: sx, y: 4.4, z: cz });
  cparts.push({ geo: B(CANW, 0.5, 1.0), color: REDTILE, x: sx, y: 4.7, z: cz + 3.5, rx: 0.18 });
  cparts.push({ geo: B(CANW, 0.5, 1.0), color: REDTILE, x: sx, y: 4.7, z: cz - 3.5, rx: -0.18 });
  for (let i = -3; i <= 3; i++) {
    for (const pz of [cz - 2.4, cz + 2.4]) {
      cparts.push({ geo: CYL(0.18, 0.18, 4.2, 8), color: 0x556070, x: sx + i * 6.4, y: 2.3, z: pz });
    }
  }
  const cmesh = staticMesh(cparts);
  cmesh.position.set(0, g, 0);
  scene.add(cmesh);
  addWalkable(sx, cz, 0, CANW / 2, 3, g + 0.4);
}

// =============================================================================
// 3. PORT OF HOUSTON / SHIP CHANNEL — an industrial port + oil refinery along
//    the land beside SITES.shipchannel (x 3140-3460, z 1180-1420), plus a strip
//    around x 2950-3120 / z 1470-1560. Storage tanks, distillation towers, flare
//    stacks, pipe racks, gantry container cranes, wharves, and docked tankers.
// =============================================================================

// a tall cylindrical storage tank (white/cream), with rim + low domed top
function pushTank(parts, x, z, g, r, h, color) {
  parts.push({ geo: CYL(r, r, h, 16), color, x, y: g + h / 2, z });
  parts.push({ geo: CYL(r + 0.15, r + 0.15, 0.4, 16), color: TANKC, x, y: g + 0.2, z });   // base rim
  parts.push({ geo: CYL(r + 0.1, r + 0.1, 0.3, 16), color: TANKC, x, y: g + h, z });       // top rim
  parts.push({ geo: new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), color, x, y: g + h, z, sy: 0.35 }); // domed top
  // a thin spiral-ish access stair line up the side (just a vertical ladder)
  parts.push({ geo: B(0.12, h, 0.12), color: 0x6f7278, x: x + r + 0.05, y: g + h / 2, z });
}

// a distillation column: tall thin tower with banding, a small top platform,
// a side ladder and a couple of attached pipes
function pushColumn(parts, x, z, g, r, h, color) {
  parts.push({ geo: CYL(r, r, h, 12), color, x, y: g + h / 2, z });
  // banding rings
  for (let b = 1; b < Math.floor(h / 4); b++) {
    parts.push({ geo: CYL(r + 0.12, r + 0.12, 0.25, 12), color: TANKC, x, y: g + b * 4, z });
  }
  // top cap + small vent stack
  parts.push({ geo: new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), color, x, y: g + h, z, sy: 0.5 });
  parts.push({ geo: CYL(0.25, 0.3, 2.5, 8), color: PIPE, x, y: g + h + 1.4, z });
  // side ladder up the full height
  parts.push({ geo: B(0.1, h, 0.1), color: 0x6f7278, x: x + r + 0.08, y: g + h / 2, z: z - 0.25 });
  parts.push({ geo: B(0.1, h, 0.1), color: 0x6f7278, x: x + r + 0.08, y: g + h / 2, z: z + 0.25 });
  // an attached down-pipe
  parts.push({ geo: CYL(0.22, 0.22, h * 0.8, 8), color: PIPE, x: x - r - 0.4, y: g + h * 0.4, z });
}

// a horizontal pipe rack: two/more rows of pipes carried on a line of posts
function pushPipeRack(parts, x0, z0, x1, z1, g, h) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const n = Math.max(2, Math.round(len / 6));
  // support bents
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = x0 + dx * t, pz = z0 + dz * t;
    parts.push({ geo: B(0.3, h, 0.3), color: 0x6f7278, x: px - 0.9 * Math.cos(yaw), y: g + h / 2, z: pz + 0.9 * Math.sin(yaw) });
    parts.push({ geo: B(0.3, h, 0.3), color: 0x6f7278, x: px + 0.9 * Math.cos(yaw), y: g + h / 2, z: pz - 0.9 * Math.sin(yaw) });
    parts.push({ geo: B(2.4, 0.3, 0.3), color: 0x6f7278, x: px, y: g + h, z: pz, ry: yaw });
  }
  // the pipes themselves (a few parallel runs)
  for (const [off, py, col] of [[-0.7, h - 0.4, PIPE], [0, h + 0.1, 0xc6cad0], [0.7, h - 0.4, 0xb6bcc4]]) {
    parts.push({ geo: CYL(0.26, 0.26, len, 8), color: col, x: mx + off * Math.cos(yaw), y: g + py, z: mz - off * Math.sin(yaw), rx: Math.PI / 2, ry: yaw });
  }
}

// a gantry container crane on the wharf (river.js harbor-crane family). Built in
// local space; returns the merged static parts plus a hook pivot for swaying.
function buildPortCrane(scene, x, z, g, yaw) {
  const CX = 0, CZ = 0;
  const parts = [];
  // four legs on rails + cross sills
  for (const [lx, lz] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) {
    parts.push({ geo: B(0.9, 20, 0.9), color: STRUCT, x: lx, y: 10, z: lz });
  }
  parts.push({ geo: B(11, 0.6, 0.6), color: 0x33363b, x: 0, y: 0.3, z: -4 }); // rail sills
  parts.push({ geo: B(11, 0.6, 0.6), color: 0x33363b, x: 0, y: 0.3, z: 4 });
  // portal cross-beams between the leg tops
  parts.push({ geo: B(11, 1.0, 1.0), color: STRUCT, x: 0, y: 19.6, z: -4 });
  parts.push({ geo: B(11, 1.0, 1.0), color: STRUCT, x: 0, y: 19.6, z: 4 });
  parts.push({ geo: B(1.0, 1.0, 9), color: STRUCT, x: -5, y: 19.6, z: 0 });
  parts.push({ geo: B(1.0, 1.0, 9), color: STRUCT, x: 5, y: 19.6, z: 0 });
  // the long horizontal boom reaching out over the channel (toward +x) + back
  parts.push({ geo: B(34, 1.1, 1.4), color: STRUCT, x: 7, y: 22.5, z: 0 });
  // A-frame apex + tie stays holding the boom
  parts.push({ geo: B(1.0, 8, 1.0), color: STRUCT, x: 0, y: 26.0, z: 0 });
  parts.push({ geo: B(20, 0.2, 0.2), color: 0x33363b, x: 9, y: 26.4, z: 0, rz: -0.42 });
  parts.push({ geo: B(12, 0.2, 0.2), color: 0x33363b, x: -7, y: 26.0, z: 0, rz: 0.55 });
  // machinery house + operator cab under the boom
  parts.push({ geo: B(5, 2.6, 6), color: 0xd7dade, x: -8, y: 21.0, z: 0 });
  parts.push({ geo: B(2.2, 1.8, 2.2), color: 0x33424e, x: 3, y: 20.8, z: 2.6 });
  parts.push({ geo: B(1.9, 0.9, 2.24), color: 0x9fd8f0, x: 2.7, y: 21.0, z: 2.6 });

  const mesh = staticMesh(parts);
  mesh.position.set(x, g, z);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  addBlocker(x, z, yaw, 6, 5, g + 20);

  // a trolley + hanging spreader on its own pivot near the boom tip, so it sways
  const hook = new THREE.Group();
  // place the pivot in world space at the boom tip (rotate local offset by yaw)
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const lx = 18, lz = 0;
  hook.position.set(x + lx * c + lz * s, g + 22.5, z - lx * s + lz * c);
  hook.add(staticMesh([
    { geo: B(0.08, 9, 0.08), color: 0x26262a, y: -4.5 },     // cable
    { geo: B(3.0, 0.5, 1.6), color: STRUCT, y: -9.2 },        // spreader bar
    { geo: B(2.6, 1.4, 1.4), color: 0xc0392b, y: -10.4 },     // a container in the spreader
  ]));
  scene.add(hook);
  return hook;
}

// a long tanker ship: dark hull, white deckhouse aft, pipe manifolds on deck.
// Convention (matches river.js): forward = +Z, waterline at local y = 0, hull
// extends below 0 so it sits down into the channel water.
function buildTanker() {
  const parts = [
    { geo: B(11, 4.6, 54), color: HULL, y: 0.5 },                              // hull (bottom -1.8)
    { geo: B(11.1, 0.9, 54.1), color: 0x8a2f23, y: 0.0 },                      // waterline boot stripe
    { geo: B(6.6, 4.6, 9), color: HULL, x: 2.2, y: 0.5, z: 29.5, ry: -0.4 },   // bow wedge
    { geo: B(6.6, 4.6, 9), color: HULL, x: -2.2, y: 0.5, z: 29.5, ry: 0.4 },
    { geo: B(9, 4.6, 3), color: HULL, y: 0.5, z: -28.5 },                      // stern
    { geo: B(10.6, 0.5, 53), color: 0x3a4250, y: 2.85 },                       // red-brown main deck
    // raised pipe trunk running down the centre of the deck (cargo manifold)
    { geo: B(1.6, 1.0, 44), color: PIPE, y: 3.5, z: 2 },
    // the bridge / deckhouse castle aft (white), with windows + funnel
    { geo: B(9, 6.5, 7), color: 0xeceff1, y: 6.4, z: -22 },
    { geo: B(9.1, 1.0, 6.4), color: 0x27303c, y: 8.6, z: -22 },                // bridge windows
    { geo: B(2.4, 3.0, 2.6), color: 0xc0392b, y: 11.2, z: -24 },               // funnel
    { geo: B(2.5, 0.6, 2.7), color: 0x232326, y: 12.9, z: -24 },               // funnel cap
    { geo: CYL(0.12, 0.12, 6, 6), color: 0xd8d8d8, y: 6.0, z: 27 },            // bow mast
    // a row of small upright manifold valves / kingposts along the deck
  ];
  for (let i = 0; i < 6; i++) {
    const z = -14 + i * 6.4;
    parts.push({ geo: CYL(0.5, 0.5, 2.4, 8), color: PIPE, x: 0, y: 4.2, z });
    parts.push({ geo: B(2.6, 0.4, 0.4), color: 0xb6bcc4, x: 0, y: 5.2, z });
    // cross catwalk handrails
    parts.push({ geo: B(8, 0.1, 0.1), color: 0x556070, y: 4.0, z });
  }
  // a couple of deck kingposts/cranes
  for (const z of [-6, 8]) {
    parts.push({ geo: CYL(0.4, 0.5, 7, 8), color: STRUCT, x: 3.6, y: 6.3, z });
    parts.push({ geo: B(0.3, 0.3, 6), color: STRUCT, x: 2.0, y: 9.2, z: z + 1.5, rx: -0.5 });
  }
  const g = new THREE.Group();
  g.add(staticMesh(parts));
  return g;
}

function buildPort(scene, rng) {
  const ch = SITES.shipchannel;
  const waterY = ch.waterY; // -0.8
  const parts = [];

  // ---- main refinery yard: a flat hardstand slab along the channel's west bank
  const yardX = 3240, yardZ = 1300;
  {
    const g = heightAt(yardX, yardZ);
    parts.push({ geo: B(280, 0.18, 220), color: 0x8a877e, x: yardX, y: g + 0.05, z: yardZ });
  }

  // ---- a grid of cylindrical storage tanks (varied radius 5-10m) -----------
  const tankSpots = [
    [3180, 1230], [3210, 1232], [3242, 1228], [3276, 1234],
    [3182, 1268], [3214, 1272], [3248, 1266], [3282, 1272],
    [3186, 1306], [3220, 1310], [3258, 1306],
    [3300, 1250], [3320, 1300], [3300, 1340], [3260, 1352],
  ];
  for (const [tx, tz] of tankSpots) {
    const g = heightAt(tx, tz);
    const r = lerp(5, 10, rng());
    const h = lerp(7, 14, rng());
    pushTank(parts, tx, tz, g, r, h, rng() < 0.5 ? TANKW : TANKC);
    addBlocker(tx, tz, 0, r, r, g + h);
  }

  // ---- distillation / process unit: a tight cluster of tall columns + pipes -
  const unitX = 3210, unitZ = 1360;
  {
    const cols = [
      [3196, 1356, 2.0, 26], [3206, 1360, 1.6, 22], [3216, 1356, 2.4, 30],
      [3224, 1362, 1.4, 18], [3232, 1356, 1.8, 24],
    ];
    for (const [cx, cz, r, h] of cols) {
      const g = heightAt(cx, cz);
      pushColumn(parts, cx, cz, g, r, h, STEEL);
      addBlocker(cx, cz, 0, r + 0.3, r + 0.3, g + h);
    }
    // a structural framework box wrapping the unit
    const g = heightAt(unitX, unitZ);
    for (const [ex, ez] of [[-22, -8], [22, -8], [-22, 8], [22, 8]]) {
      parts.push({ geo: B(0.4, 18, 0.4), color: STRUCT, x: unitX + ex, y: g + 9, z: unitZ + ez });
    }
    for (const ly of [6, 12, 17.5]) {
      parts.push({ geo: B(44, 0.3, 0.3), color: STRUCT, x: unitX, y: g + ly, z: unitZ - 8 });
      parts.push({ geo: B(44, 0.3, 0.3), color: STRUCT, x: unitX, y: g + ly, z: unitZ + 8 });
      parts.push({ geo: B(0.3, 0.3, 16), color: STRUCT, x: unitX - 22, y: g + ly, z: unitZ });
      parts.push({ geo: B(0.3, 0.3, 16), color: STRUCT, x: unitX + 22, y: g + ly, z: unitZ });
    }
  }

  // ---- pipe racks snaking between the tank farm and the process unit --------
  {
    const gy = heightAt(3220, 1330);
    pushPipeRack(parts, 3196, 1340, 3196, 1290, gy, 3.2);
    pushPipeRack(parts, 3196, 1290, 3270, 1290, gy, 3.2);
    pushPipeRack(parts, 3270, 1290, 3300, 1320, gy, 3.0);
  }

  // ---- two flare stacks: thin tall towers with a glowing flame at the top ---
  // (the flame meshes are returned separately so update() can flicker them)
  const flares = [];
  for (const [fx, fz, fh] of [[3340, 1230, 34], [3160, 1380, 30]]) {
    const g = heightAt(fx, fz);
    // guyed lattice tower (a tapering stack with bracing bands)
    parts.push({ geo: CYL(0.7, 1.1, fh, 8), color: 0x9aa0a8, x: fx, y: g + fh / 2, z: fz });
    for (let b = 1; b < Math.floor(fh / 5); b++) {
      parts.push({ geo: CYL(0.9, 0.9, 0.25, 8), color: 0x6f7278, x: fx, y: g + b * 5, z: fz });
    }
    parts.push({ geo: CYL(0.9, 0.7, 2.0, 8), color: 0x33363b, x: fx, y: g + fh + 1.0, z: fz }); // burner tip
    addBlocker(fx, fz, 0, 1.4, 1.4, g + fh);
    flares.push({ x: fx, y: g + fh + 2.8, z: fz });
  }

  // ---- wharf / dock aprons along the channel water edge (x ≈ 3150) ----------
  // a long concrete wharf right at the waterline, with bollards + fenders
  {
    const wx = 3152, wz = 1300;
    parts.push({ geo: B(8, 2.0, 200), color: 0xbdb8ac, x: wx, y: waterY + 0.6, z: wz });   // quay wall top
    parts.push({ geo: B(8.2, 1.6, 200), color: 0x8f8a80, x: wx, y: waterY - 0.6, z: wz }); // quay below water
    for (let z = 1210; z <= 1390; z += 16) {
      parts.push({ geo: CYL(0.3, 0.4, 1.0, 8), color: 0x33363b, x: wx - 3.4, y: waterY + 2.1, z }); // bollards
      parts.push({ geo: B(0.6, 1.4, 1.2), color: 0x1a1a1d, x: wx - 4.1, y: waterY + 0.8, z });      // fenders
    }
    addWalkable(wx, wz, 0, 4, 100, waterY + 1.6);
  }

  // ---- the secondary port strip around x 2950-3120 / z 1470-1560 -----------
  // (warehouses + stacked containers + a smaller tank pair, ≥25m off the rail
  //  which here runs [3090,1410]→[3150,1510])
  {
    const bx = 3010, bz = 1520;
    const g = heightAt(bx, bz);
    parts.push({ geo: B(140, 0.16, 90), color: 0x8a877e, x: bx, y: g + 0.05, z: bz });
    // two long warehouses
    for (const [hx, hz, hw] of [[2980, 1500, 50], [3060, 1540, 44]]) {
      const hg = heightAt(hx, hz);
      parts.push({ geo: B(hw, 8, 22), color: 0xb5ab9a, x: hx, y: hg + 4, z: hz });
      parts.push({ geo: B(hw + 0.5, 1.0, 23), color: 0x6f6558, x: hx, y: hg + 8.3, z: hz });
      // roll-up doors
      for (let d = -1; d <= 1; d++) {
        parts.push({ geo: B(6, 5, 0.3), color: 0x7a838c, x: hx + d * 14, y: hg + 2.5, z: hz + 11.1 });
      }
      addBlocker(hx, hz, 0, hw / 2 + 0.3, 11.3, hg + 8);
    }
    // stacked shipping containers
    const CC = [0x2d6dbb, 0xc0392b, 0x27845e, 0xd8d8d8, 0xb8742d, 0x53428a];
    for (let i = 0; i < 9; i++) {
      const cx = 3030 + (i % 3) * 7, cz = 1488 + Math.floor(i / 3) * 3;
      const cg = heightAt(cx, cz);
      const stack = 1 + Math.floor(rng() * 3);
      for (let lvl = 0; lvl < stack; lvl++) {
        parts.push({ geo: B(2.5, 2.55, 6.2), color: CC[Math.floor(rng() * CC.length)], x: cx, y: cg + 1.3 + lvl * 2.55, z: cz });
      }
    }
    // a small pair of tanks on this strip
    for (const [tx, tz] of [[3092, 1500], [3092, 1518]]) {
      const tg = heightAt(tx, tz);
      pushTank(parts, tx, tz, tg, 5.5, 9, TANKW);
      addBlocker(tx, tz, 0, 5.5, 5.5, tg + 9);
    }
  }

  scene.add(staticMesh(parts));

  // ---- the flame meshes: small glowing cones at the flare tips -------------
  const flameMat = new THREE.MeshLambertMaterial({
    color: FLAME, emissive: 0xff5a14, emissiveIntensity: 1.0, flatShading: true,
  });
  const flameMeshes = [];
  for (const f of flares) {
    const fm = new THREE.Mesh(new THREE.ConeGeometry(1.0, 3.2, 7), flameMat);
    fm.position.set(f.x, f.y, f.z);
    scene.add(fm);
    flameMeshes.push(fm);
  }

  // ---- two gantry cranes on the wharf reaching over the channel ------------
  const crane1 = buildPortCrane(scene, 3158, 1250, waterY + 1.4, -Math.PI / 2);
  const crane2 = buildPortCrane(scene, 3158, 1352, waterY + 1.4, -Math.PI / 2);

  // ---- two docked tanker ships floating on the channel water (y = waterY) --
  const tankerA = buildTanker();
  tankerA.position.set(3220, waterY, 1250);
  tankerA.rotation.y = Math.PI / 2; // lie along the channel (bow toward +x bank)
  scene.add(tankerA);
  const tankerB = buildTanker();
  tankerB.position.set(3300, waterY, 1360);
  tankerB.rotation.y = -Math.PI / 2 + 0.05;
  scene.add(tankerB);

  return { flameMat, flameMeshes, crane1, crane2, tankerA, tankerB, waterY };
}

// =============================================================================
export function buildHouston(scene) {
  const rng = mulberry32(0x40555); // stable Houston layout
  const group = new THREE.Group();
  scene.add(group);

  buildDowntown(group, rng);
  buildUnionStation(group);
  const port = buildPort(group, rng);

  let time = 0;
  function update(dt) {
    time += dt;

    // flare flames flicker — emissive pulse + a little vertical scale jitter
    const flick = 0.7 + 0.3 * Math.sin(time * 11) + 0.18 * Math.sin(time * 27 + 1.3);
    port.flameMat.emissiveIntensity = 0.8 + 0.6 * Math.abs(flick);
    for (let i = 0; i < port.flameMeshes.length; i++) {
      const fm = port.flameMeshes[i];
      fm.scale.y = 0.85 + 0.3 * Math.abs(Math.sin(time * (9 + i * 2) + i));
      fm.scale.x = 0.9 + 0.12 * Math.sin(time * 13 + i * 2);
    }

    // tankers bob gently at their berths
    port.tankerA.position.y = port.waterY + Math.sin(time * 0.5) * 0.07;
    port.tankerA.rotation.z = Math.sin(time * 0.45) * 0.012;
    port.tankerB.position.y = port.waterY + Math.sin(time * 0.5 + 1.7) * 0.07;
    port.tankerB.rotation.z = Math.sin(time * 0.4 + 0.6) * 0.012;

    // crane spreaders sway slightly on their cables
    port.crane1.rotation.x = Math.sin(time * 0.6) * 0.04;
    port.crane1.rotation.z = Math.sin(time * 0.47 + 1.3) * 0.04;
    port.crane2.rotation.x = Math.sin(time * 0.55 + 2.0) * 0.04;
    port.crane2.rotation.z = Math.sin(time * 0.5 + 0.4) * 0.04;
  }

  return {
    places: [
      { name: 'Houston', x: 2660, z: 1400, kind: 'town' },
      { name: 'Union Station', x: 2330, z: 1352, kind: 'town' },
      { name: 'Port of Houston', x: 3300, z: 1300, kind: 'secret' },
    ],
    update,
  };
}
