// farm.js — LONE STAR FARM: a working Texas-plains farm tucked inside the farm
// spur loop near [1190,-310]. A big red gambrel barn with twin silos and a grain
// elevator beside the rails, a farmhouse with a spinning water-pump windmill,
// a fenced cattle pen with grazing cows, a chicken coop with pecking hens, rows
// of corn, an apple orchard, a pumpkin patch, a parked tractor, and a sign at the
// gate. Chunky merged vertex-color meshes (one mesh per object), module-level
// materials only; only the windmill fans and the hens move in update(dt).
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp } from './util.js';
import { heightAt, addBlocker, pushOffRails } from './world.js';
import { taperBoxGeo, roofGeo } from './shapes.js';

// --- palette -----------------------------------------------------------------
const BARN_RED = 0xa3261c, BARN_RED2 = 0x8a1f17, TRIM = 0xf2efe6;
const ROOF_GREY = 0x4a4a50, DOOR_DK = 0x3a2a1e;
const SILO_GREY = 0xc4c2bb, SILO_TOP = 0x9aa0a8, METAL = 0x9a9ea6;
const HOUSE_WALL = 0xe8e2d2, HOUSE_ROOF = 0x5a4636, BRICK = 0x9c5238;
const WOOD = 0x6e4a2e, WOOD2 = 0x83613f, POST = 0x7a5c3a;
const CORN_GREEN = 0x3f8f3a, CORN_TASSEL = 0xd9c24a, FIELD_DIRT = 0x6e5236;
const LEAF = 0x2f7d34, LEAF2 = 0x3f9442, TRUNK = 0x5a4029, APPLE = 0xc8281e;
const PUMPKIN = 0xe0731a, PUMPKIN_STEM = 0x4a6b2a;
const COW_WHITE = 0xf2f2f4, COW_BLACK = 0x26262a, COW_BROWN = 0x8a5a36, COW_PINK = 0xe0b0ac;
const HEN_RED = 0xb83b2a, HEN_WHITE = 0xf4f1ea, HEN_BROWN = 0xa9743f, COMB = 0xd9402e, BEAK = 0xe8b832;
const GRASS_PEN = 0x6f8a44, TRACTOR_GREEN = 0x2f7d34, TRACTOR_YEL = 0xf2c92e, TIRE = 0x1d1d20;

// --- local helpers -----------------------------------------------------------
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
const SPH = (r, ws = 8, hs = 6) => new THREE.SphereGeometry(r, ws, hs);

function meshOf(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildFarm(scene) {
  const rng = mulberry32(0x10e57420 >>> 0); // stable layout
  const gy = (x, z) => heightAt(x, z);

  // place a local-coord parts list at world (x,z), on the ground, rotated yaw
  function place(parts, x, z, yaw = 0) {
    const p = pushOffRails(x, z, 8);
    x = p.x; z = p.z;
    const m = meshOf(parts);
    m.position.set(x, gy(x, z), z);
    m.rotation.y = yaw;
    scene.add(m);
    return m;
  }
  // a solid building footprint the player can't walk through
  function block(x, z, yaw, hw, hl, top) {
    addBlocker(x, z, yaw, hw, hl, gy(x, z) + top);
  }

  // =========================== THE BARN =====================================
  // big red gambrel barn — doors face west (-x) into the farmyard
  {
    const X = 1238, Z = -322;
    const W = 13, D = 17, wallH = 5.2;
    const parts = [
      { geo: B(W + 0.4, 0.5, D + 0.4), color: ROOF_GREY, y: 0.25 },            // stone foundation
      { geo: B(W, wallH, D), color: BARN_RED, y: 0.5 + wallH / 2 },            // main body
      // gambrel (barn) roof: a lower steep slope + an upper shallow slope, both sides
      { geo: taperBoxGeo(W + 0.6, D + 0.8, W * 0.66, D + 0.8, 1.7), color: BARN_RED2, y: wallH + 1.35 },
      { geo: taperBoxGeo(W * 0.66, D + 0.8, 0.4, D + 0.8, 2.0), color: BARN_RED2, y: wallH + 3.2 },
      { geo: B(W * 0.66 + 0.3, 0.18, D + 1.0), color: ROOF_GREY, y: wallH + 2.3 }, // mid roof ridge band
      // white trim corners
    ];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      parts.push({ geo: B(0.4, wallH, 0.4), color: TRIM, x: sx * (W / 2 - 0.05), y: 0.5 + wallH / 2, z: sz * (D / 2 - 0.05) });
    }
    // big sliding doors + hayloft door on the west face
    parts.push({ geo: B(0.3, 3.6, 5.0), color: DOOR_DK, x: -W / 2 - 0.02, y: 2.3, z: 0 });
    parts.push({ geo: B(0.34, 0.4, 5.2), color: TRIM, x: -W / 2 - 0.03, y: 4.2, z: 0 });
    parts.push({ geo: B(0.3, 0.4, 5.2), color: TRIM, x: -W / 2 - 0.03, y: 0.6, z: 0 }); // door rail
    parts.push({ geo: B(0.3, 2.0, 2.0), color: DOOR_DK, x: -W / 2 - 0.02, y: wallH + 1.2, z: 0 }); // hayloft
    // white X-braces on the loft door
    parts.push({ geo: B(0.32, 0.18, 2.6), color: TRIM, x: -W / 2 - 0.04, y: wallH + 1.2, z: 0, rx: 0.7 });
    parts.push({ geo: B(0.32, 0.18, 2.6), color: TRIM, x: -W / 2 - 0.04, y: wallH + 1.2, z: 0, rx: -0.7 });
    // gable vent + a little cupola with a weathervane on the ridge
    parts.push({ geo: B(1.8, 1.5, 1.8), color: TRIM, y: wallH + 4.6, z: D / 2 - 3 });
    parts.push({ geo: taperBoxGeo(2.0, 2.0, 0.3, 0.3, 1.0), color: ROOF_GREY, y: wallH + 5.85, z: D / 2 - 3 });
    parts.push({ geo: C(0.05, 1.2, 6), color: METAL, y: wallH + 7.0, z: D / 2 - 3 });
    parts.push({ geo: B(0.7, 0.4, 0.06), color: METAL, x: 0.2, y: wallH + 7.4, z: D / 2 - 3 }); // vane
    place(parts, X, Z, 0);
    block(X, Z, 0, W / 2, D / 2, wallH + 3);
  }

  // =========================== TWIN SILOS ===================================
  for (const [sx, sz, h] of [[1262, -334, 9.5], [1277, -331, 8.5]]) {
    const r = 2.2;
    const parts = [
      { geo: C(r, h, 14), color: SILO_GREY, y: h / 2 + 0.3 },
      { geo: C(r, 0.3, 14), color: SILO_TOP, y: 0.3 },               // base ring
      { geo: new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), color: SILO_TOP, y: h + 0.3 }, // dome
      { geo: C(0.35, 0.7, 8), color: METAL, y: h + r * 0.6 + 0.3 },  // top cap
    ];
    // hoop bands + a ladder
    for (let k = 1; k < 5; k++) parts.push({ geo: C(r + 0.05, 0.12, 14), color: SILO_TOP, y: 0.3 + h * k / 5 });
    for (let k = 0; k < 8; k++) parts.push({ geo: B(0.08, 0.08, 0.5), color: METAL, x: r + 0.02, y: 0.8 + k * 1.0 });
    place(parts, sx, sz, 0);
    block(sx, sz, 0, r, r, h);
  }

  // =========================== GRAIN ELEVATOR ===============================
  // tall tan elevator beside the rails — where the grain hoppers get loaded
  {
    // (5 Dec 2026: stood at x 1295, right on the farm spur, which runs past here north-north-west. Now 6 m west of it,
    //  with the chute turned to reach over the wagons from the side instead of pointing at the ground.)
    const X = 1289.5, Z = -350, W = 5, D = 5, h = 11;
    const parts = [
      { geo: B(W + 0.4, 0.4, D + 0.4), color: ROOF_GREY, y: 0.2 },
      { geo: B(W, h, D), color: 0xd8c79a, y: h / 2 + 0.4 },                 // main tower
      { geo: B(W + 1.0, 2.6, D + 1.0), color: 0xc2b074, y: h + 1.7 },       // head house
      { geo: roofGeo(W + 1.2, 1.0, D + 1.2), color: ROOF_GREY, y: h + 3.5 },// roof
      // a loading chute angling down toward the track (east, +x), its spout over the hopper wagons' roofs
      { geo: B(3.6, 0.7, 0.7), color: METAL, x: W / 2 + 1.5, y: 5.6, z: 0, rz: -0.45 },
      { geo: B(0.9, 0.8, 0.9), color: METAL, x: W / 2 + 3.1, y: 4.7, z: 0 }, // spout head
    ];
    // vertical ribs
    for (const sx of [-1, 1]) parts.push({ geo: B(0.18, h, 0.2), color: 0xb7a778, x: sx * (W / 2), y: h / 2 + 0.4, z: D / 2 });
    place(parts, X, Z, 0);
    block(X, Z, 0, W / 2 + 0.3, D / 2 + 0.3, h);
  }

  // =========================== FARMHOUSE ====================================
  {
    const X = 1138, Z = -284, W = 9, D = 8, wallH = 3.6;
    const parts = [
      { geo: B(W + 0.3, 0.5, D + 0.3), color: ROOF_GREY, y: 0.25 },
      { geo: B(W, wallH, D), color: HOUSE_WALL, y: 0.5 + wallH / 2 },
      { geo: taperBoxGeo(W + 0.8, D + 0.8, 0.4, D + 0.8, 2.6), color: HOUSE_ROOF, y: wallH + 1.8 }, // gable roof
      { geo: B(0.9, 2.4, 0.9), color: BRICK, x: W / 2 - 1.2, y: wallH + 2.4, z: -D / 2 + 1.4 },     // chimney
    ];
    // porch on the +x (farmyard) side
    parts.push({ geo: B(2.4, 0.3, D - 1), color: WOOD2, x: W / 2 + 1.2, y: 0.5, z: 0 });
    parts.push({ geo: roofGeo(3.0, 0.8, D - 1), color: HOUSE_ROOF, x: W / 2 + 1.0, y: 2.9, z: 0, rz: -Math.PI / 2 });
    for (const pz of [-D / 2 + 1, 0, D / 2 - 1]) parts.push({ geo: B(0.18, 2.3, 0.18), color: TRIM, x: W / 2 + 2.2, y: 1.65, z: pz });
    // door + windows
    parts.push({ geo: B(0.1, 2.0, 1.0), color: DOOR_DK, x: W / 2 + 0.02, y: 1.5, z: 0 });
    for (const wz of [-2.4, 2.4]) {
      parts.push({ geo: B(0.1, 1.0, 1.0), color: 0x9fd8f0, x: W / 2 + 0.02, y: 2.3, z: wz });
      parts.push({ geo: B(0.1, 1.0, 1.0), color: 0x9fd8f0, x: -W / 2 - 0.02, y: 2.3, z: wz });
    }
    place(parts, X, Z, 0);
    block(X, Z, 0, W / 2 + 0.5, D / 2, wallH + 1);
  }

  // =========================== WINDMILL (spinning) ==========================
  const windmillFans = [];
  {
    const X = 1175, Z = -302, towerH = 7.6;
    const tower = [];
    // tapered 4-leg lattice tower
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      tower.push({ geo: B(0.16, towerH, 0.16), color: METAL, x: sx * 0.9, y: towerH / 2, z: sz * 0.9, rz: sx * 0.085, rx: -sz * 0.085 });
    }
    for (let k = 1; k <= 4; k++) {
      const y = towerH * k / 5;
      tower.push({ geo: B(2.0, 0.1, 0.1), color: METAL, y, z: 0.86 - 0 });
      tower.push({ geo: B(2.0, 0.1, 0.1), color: METAL, y, z: -0.86 });
      tower.push({ geo: B(0.1, 0.1, 2.0), color: METAL, x: 0.86, y });
      tower.push({ geo: B(0.1, 0.1, 2.0), color: METAL, x: -0.86, y });
    }
    tower.push({ geo: B(1.0, 0.5, 1.0), color: METAL, y: towerH + 0.2 }); // hub platform
    // tail vane pointing back (-z) and the pump rod
    tower.push({ geo: B(0.08, 0.9, 2.2), color: TRACTOR_GREEN, y: towerH + 0.6, z: -1.6 });
    tower.push({ geo: B(0.06, 0.06, 1.8), color: METAL, y: towerH + 0.3, z: -0.9 });
    tower.push({ geo: B(0.1, towerH, 0.1), color: 0x6a6f76, y: towerH / 2 }); // central pump rod
    place(tower, X, Z, 0);
    block(X, Z, 0, 1.1, 1.1, towerH);

    // the multiblade fan — its own mesh on a pivot so it can spin
    const pivot = new THREE.Group();
    pivot.position.set(X, gy(X, Z) + towerH + 0.25, Z + 0.7);
    scene.add(pivot);
    const blades = [{ geo: C(0.28, 0.3, 8), color: METAL, rx: Math.PI / 2 }]; // hub
    const N = 16;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      blades.push({ geo: B(0.22, 1.7, 0.04), color: i % 2 ? 0xdfe3e8 : METAL, x: Math.cos(a) * 1.05, y: Math.sin(a) * 1.05, rz: a + Math.PI / 2 });
    }
    const fan = meshOf(blades);
    pivot.add(fan);
    windmillFans.push(fan);
  }

  // =========================== CHICKEN COOP =================================
  {
    const X = 1158, Z = -316, W = 3.4, D = 2.6, h = 2.0;
    const parts = [
      { geo: B(W, h, D), color: HEN_RED, y: h / 2 + 0.2 },
      { geo: taperBoxGeo(W + 0.6, D + 0.6, 0.3, D + 0.6, 1.0), color: HOUSE_ROOF, y: h + 0.6 },
      { geo: B(0.1, 0.9, 0.9), color: DOOR_DK, x: W / 2 + 0.01, y: 0.9, z: 0 },   // little door
      { geo: B(W - 0.6, 0.2, 1.2), color: WOOD2, x: W / 2 + 0.7, y: 0.3, z: 0, rz: 0.18 }, // ramp
      { geo: B(0.1, 0.7, 0.7), color: 0x9fd8f0, x: -W / 2 - 0.01, y: 1.2, z: 0.6 }, // window
    ];
    place(parts, X, Z, 0);
    block(X, Z, 0, W / 2, D / 2, h);
  }

  // =========================== CATTLE PEN + COWS ============================
  // a fenced grass pen with grazing cows
  {
    const X = 1300, Z = -292, HW = 17, HL = 13;
    const base = gy(X, Z);
    // grass dirt pad (a low flat slab)
    const padMesh = new THREE.Mesh(B(HW * 2, 0.12, HL * 2), new THREE.MeshLambertMaterial({ color: GRASS_PEN, flatShading: true }));
    padMesh.position.set(X, base + 0.06, Z); padMesh.receiveShadow = true; scene.add(padMesh);
    // post-and-rail fence around the perimeter (one merged mesh)
    const fence = [];
    const addRun = (x0, z0, x1, z1) => {
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / 2.4));
      const yaw = Math.atan2(dx, dz);
      for (let i = 0; i <= n; i++) {
        const px = x0 + dx * i / n - X, pz = z0 + dz * i / n - Z;
        fence.push({ geo: B(0.16, 1.4, 0.16), color: POST, x: px, y: 0.7, z: pz });
      }
      // two rails
      for (const ry of [0.55, 1.05]) fence.push({ geo: B(0.1, 0.12, len), color: WOOD2, x: (x0 + x1) / 2 - X, y: ry, z: (z0 + z1) / 2 - Z, ry: yaw });
    };
    addRun(X - HW, Z - HL, X + HW, Z - HL);
    addRun(X + HW, Z - HL, X + HW, Z + HL);
    addRun(X - HW, Z + HL, X + HW - 7, Z + HL); // leave a gate gap on the south rail
    addRun(X - HW, Z - HL, X - HW, Z + HL);
    place(fence, X, Z, 0);

    // the cows — one merged mesh (axis-aligned, varied position & coat)
    const cows = [];
    const cow = (px, pz, headZ, coat) => {
      const bodyCol = coat === 0 ? COW_WHITE : (coat === 1 ? COW_BROWN : COW_WHITE);
      cows.push({ geo: B(1.0, 1.0, 2.1), color: bodyCol, x: px, y: 1.15, z: pz });        // body
      cows.push({ geo: B(1.04, 0.55, 0.7), color: coat === 1 ? 0x6e4628 : COW_BLACK, x: px, y: 1.35, z: pz + 0.5 }); // patch
      cows.push({ geo: B(1.04, 0.5, 0.55), color: coat === 1 ? 0x6e4628 : COW_BLACK, x: px, y: 1.0, z: pz - 0.6 });  // patch
      cows.push({ geo: B(0.6, 0.6, 0.7), color: bodyCol, x: px, y: 1.25, z: pz + headZ * 1.35 });  // head
      cows.push({ geo: B(0.42, 0.3, 0.3), color: COW_PINK, x: px, y: 1.12, z: pz + headZ * 1.7 }); // muzzle
      cows.push({ geo: B(0.12, 0.2, 0.12), color: COW_BLACK, x: px + 0.22, y: 1.6, z: pz + headZ * 1.2 }); // horns/ears
      cows.push({ geo: B(0.12, 0.2, 0.12), color: COW_BLACK, x: px - 0.22, y: 1.6, z: pz + headZ * 1.2 });
      for (const lx of [-0.36, 0.36]) for (const lz of [-0.8, 0.8]) cows.push({ geo: B(0.18, 0.85, 0.18), color: COW_BLACK, x: px + lx, y: 0.42, z: pz + lz });
      cows.push({ geo: B(0.1, 0.7, 0.1), color: bodyCol, x: px, y: 0.95, z: pz - headZ * 1.25, rx: -headZ * 0.5 }); // tail
    };
    const spots = [[-9, -4, 1, 0], [-3, 5, -1, 2], [6, -6, 1, 1], [10, 4, -1, 0], [1, -2, 1, 2], [-7, 7, 1, 1]];
    for (const [dx, dz, hz, c] of spots) cow(dx, dz, hz, c);
    place(cows, X, Z, 0);
  }

  // =========================== CORN FIELD ===================================
  {
    const X = 1195, Z = -358, base = gy(X, Z);
    const dirt = new THREE.Mesh(B(78, 0.1, 38), new THREE.MeshLambertMaterial({ color: FIELD_DIRT, flatShading: true }));
    dirt.position.set(X, base + 0.05, Z); dirt.receiveShadow = true; scene.add(dirt);
    const stalks = [];
    for (let cx = -33; cx <= 33; cx += 4) {
      for (let cz = -15; cz <= 15; cz += 3) {
        const jx = (rng() - 0.5) * 1.0, jz = (rng() - 0.5) * 0.8;
        const h = 1.5 + rng() * 0.7;
        stalks.push({ geo: B(0.18, h, 0.18), color: CORN_GREEN, x: cx + jx, y: h / 2, z: cz + jz });
        // a couple of leaf blades + a tassel
        stalks.push({ geo: B(0.7, 0.12, 0.1), color: LEAF2, x: cx + jx + 0.25, y: h * 0.6, z: cz + jz, rz: 0.4 });
        stalks.push({ geo: B(0.7, 0.12, 0.1), color: LEAF2, x: cx + jx - 0.25, y: h * 0.8, z: cz + jz, rz: -0.4 });
        stalks.push({ geo: B(0.1, 0.5, 0.1), color: CORN_TASSEL, x: cx + jx, y: h + 0.2, z: cz + jz });
      }
    }
    place(stalks, X, Z, 0);
  }

  // =========================== APPLE ORCHARD ================================
  {
    const X = 1128, Z = -342, base = gy(X, Z);
    const trees = [];
    for (let cx = -20; cx <= 20; cx += 10) {
      for (let cz = -20; cz <= 20; cz += 10) {
        const jx = (rng() - 0.5) * 2, jz = (rng() - 0.5) * 2;
        const th = 1.8 + rng() * 0.5;
        trees.push({ geo: C(0.28, th, 6), color: TRUNK, x: cx + jx, y: th / 2, z: cz + jz });
        trees.push({ geo: SPH(1.5, 8, 6), color: rng() > 0.5 ? LEAF : LEAF2, x: cx + jx, y: th + 1.1, z: cz + jz, sy: 0.85 });
        // a few apples
        for (let a = 0; a < 4; a++) {
          const aa = rng() * Math.PI * 2, ar = 0.9 + rng() * 0.5;
          trees.push({ geo: B(0.18, 0.18, 0.18), color: APPLE, x: cx + jx + Math.cos(aa) * ar, y: th + 0.9 + rng() * 0.6, z: cz + jz + Math.sin(aa) * ar });
        }
      }
    }
    place(trees, X, Z, 0);
  }

  // =========================== PUMPKIN PATCH ================================
  {
    const X = 1108, Z = -312, base = gy(X, Z);
    const dirt = new THREE.Mesh(B(20, 0.1, 18), new THREE.MeshLambertMaterial({ color: 0x5e4a30, flatShading: true }));
    dirt.position.set(X, base + 0.05, Z); dirt.receiveShadow = true; scene.add(dirt);
    const patch = [];
    // winding vines + pumpkins
    for (let i = 0; i < 18; i++) {
      const px = (rng() - 0.5) * 17, pz = (rng() - 0.5) * 15, r = 0.45 + rng() * 0.35;
      patch.push({ geo: SPH(r, 8, 6), color: PUMPKIN, x: px, y: r * 0.8, z: pz, sy: 0.75 });
      patch.push({ geo: B(0.12, 0.25, 0.12), color: PUMPKIN_STEM, x: px, y: r * 1.4, z: pz });
      patch.push({ geo: B(1.4, 0.06, 0.14), color: LEAF, x: px + 0.6, y: 0.06, z: pz, ry: rng() * 3 }); // vine leaf
    }
    place(patch, X, Z, 0);
  }

  // =========================== PARKED TRACTOR ===============================
  {
    const X = 1182, Z = -352, base = gy(X, Z);
    const parts = [
      { geo: B(1.4, 0.9, 3.2), color: TRACTOR_GREEN, y: 1.5 },               // body/hood
      { geo: B(1.5, 0.5, 1.2), color: TRACTOR_YEL, y: 1.2, z: -0.9 },        // yellow belly stripe
      { geo: B(1.5, 1.3, 1.4), color: TRACTOR_GREEN, y: 2.2, z: -1.0 },      // cab block
      { geo: B(1.4, 0.8, 1.2), color: 0x9fd8f0, y: 2.6, z: -1.0 },           // cab glass
      { geo: roofGeo(1.6, 0.3, 1.5), color: TRACTOR_YEL, y: 2.95, z: -1.0 }, // cab roof
      { geo: C(0.12, 0.9, 6), color: 0x3a3a3e, y: 2.4, z: 1.3 },             // exhaust stack
      { geo: B(0.7, 0.3, 0.2), color: TRACTOR_YEL, y: 1.4, z: 1.62 },        // grille/lights
    ];
    // big rear wheels + small front wheels
    for (const sx of [-1, 1]) {
      parts.push({ geo: C(1.05, 0.5, 12), color: TIRE, x: sx * 0.95, y: 1.05, z: -1.1, rz: Math.PI / 2 });
      parts.push({ geo: C(0.5, 0.52, 10), color: TRACTOR_YEL, x: sx * 0.96, y: 1.05, z: -1.1, rz: Math.PI / 2 });
      parts.push({ geo: C(0.55, 0.42, 10), color: TIRE, x: sx * 0.9, y: 0.6, z: 1.2, rz: Math.PI / 2 });
    }
    place(parts, X, Z, 0.4);
    block(X, Z, 0, 1.3, 1.8, 2.4);
  }

  // =========================== SCATTERED HAY BALES ==========================
  {
    const X = 1216, Z = -340;
    const parts = [];
    const bales = [[-2, 0, 0], [0.4, -1.2, 1], [-0.8, 2.0, 0], [2.2, 1.0, 1], [1.0, 3.0, 0]];
    for (const [dx, dz, stack] of bales) {
      parts.push({ geo: C(0.7, 1.0, 9), color: 0xd9b34a, x: dx, y: 0.7, z: dz, rx: Math.PI / 2 });
      parts.push({ geo: C(0.65, 0.05, 9), color: 0xe8d77a, x: dx + 0.52, y: 0.7, z: dz, rx: Math.PI / 2 });
      if (stack) parts.push({ geo: C(0.7, 1.0, 9), color: 0xc89a36, x: dx, y: 1.7, z: dz, rx: Math.PI / 2 });
    }
    place(parts, X, Z, 0);
  }

  // =========================== FARM GATE SIGN ===============================
  {
    const X = 1366, Z = -244;
    const parts = [
      { geo: B(0.4, 5.0, 0.4), color: POST, x: -3.2, y: 2.5 },
      { geo: B(0.4, 5.0, 0.4), color: POST, x: 3.2, y: 2.5 },
      { geo: B(7.4, 1.6, 0.4), color: BARN_RED, y: 4.6 },        // sign board
      { geo: B(7.6, 0.2, 0.5), color: TRIM, y: 5.45 },
      { geo: B(7.6, 0.2, 0.5), color: TRIM, y: 3.75 },
      // a little wheat/star emblem
      { geo: B(0.7, 0.7, 0.5), color: TRACTOR_YEL, x: 0, y: 4.6, z: 0.05, rz: Math.PI / 4 },
    ];
    const m = place(parts, X, Z, -0.5);
    // canvas text panel
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#a3261c'; ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#f2efe6'; ctx.font = 'bold 64px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LONE STAR FARM', 256, 66);
    const tex = new THREE.CanvasTexture(cv);
    const panel = new THREE.Mesh(B(6.6, 1.3, 0.1), new THREE.MeshBasicMaterial({ map: tex }));
    const ny = -0.5;
    panel.position.set(X + Math.sin(ny) * 0.26, gy(X, Z) + 4.6, Z + Math.cos(ny) * 0.26);
    panel.rotation.y = ny;
    scene.add(panel);
  }

  // =========================== HENS (pecking) ===============================
  const hens = [];
  {
    const coatCols = [HEN_RED, HEN_WHITE, HEN_BROWN, HEN_RED, HEN_WHITE, HEN_BROWN];
    const spots = [[1150, -322], [1166, -312], [1144, -308], [1172, -326], [1156, -304], [1138, -320]];
    for (let i = 0; i < spots.length; i++) {
      const [hx, hz] = spots[i];
      const col = coatCols[i];
      const parts = [
        { geo: SPH(0.32, 7, 5), color: col, y: 0.35, sz: 1.25 },             // body
        { geo: SPH(0.2, 7, 5), color: col, y: 0.62, z: 0.22 },               // head
        { geo: B(0.12, 0.12, 0.22), color: BEAK, y: 0.6, z: 0.42 },          // beak
        { geo: B(0.18, 0.22, 0.06), color: COMB, y: 0.78, z: 0.22 },         // comb
        { geo: B(0.06, 0.12, 0.06), color: COMB, y: 0.5, z: 0.36 },          // wattle
        { geo: SPH(0.18, 6, 5), color: col === HEN_WHITE ? 0xdedbd2 : 0x000000, y: 0.42, z: -0.3, sz: 0.8 }, // tail
      ];
      // legs
      for (const lx of [-0.12, 0.12]) parts.push({ geo: B(0.05, 0.22, 0.05), color: BEAK, x: lx, y: 0.12, z: 0.05 });
      const m = meshOf(parts);
      m.position.set(hx, gy(hx, hz), hz);
      m.rotation.y = rng() * Math.PI * 2;
      scene.add(m);
      hens.push({ mesh: m, baseY: gy(hx, hz), phase: rng() * Math.PI * 2, rate: 1.6 + rng() * 1.4 });
    }
  }

  // =============================== UPDATE ====================================
  let t = 0;
  function update(dt) {
    t += dt;
    for (const fan of windmillFans) fan.rotation.z += dt * 1.4;
    for (const h of hens) {
      const a = Math.sin(t * h.rate + h.phase);
      // peck: tip forward when the cycle dips low, with a tiny bob
      h.mesh.rotation.x = a < -0.3 ? (a + 0.3) * 0.9 : 0;
      h.mesh.position.y = h.baseY + Math.max(0, a) * 0.04;
    }
  }

  return {
    update,
    places: [
      { name: '🚜 Lone Star Farm', x: 1190, z: -310, kind: 'town' },
    ],
  };
}
