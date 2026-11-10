// mine2.js — THE BIG MINE: a huge chamber complex dug deep behind the old
// mine portal. Entry corridor steps down from beside the old walk-in room to
// the Great Cavern (timber bents, lantern strings, ore carts, stalactites),
// then on to the Crystal Grotto (pulsing glow crystals), the Underground Lake
// (plank bridge, rowboat) and the Ore Gallery (gold/silver veins, elevator
// cage, ore chute). A second timber adit on the hillside at (-1040,-595)
// descends on switchback wooden stairs to the cavern. Chunky low-poly,
// merged geometry, stepped addInterior floors (<=1m steps) everywhere.
import * as THREE from 'three';
import { makeWaterMaterial } from './gfx/water.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addWalkable, addInterior } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
const CONE = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);
const ROCK = (r) => new THREE.DodecahedronGeometry(r, 0);

// shared materials — module level only, never created in loops
const LAMP_MAT = new THREE.MeshLambertMaterial({ color: 0xffc36b, emissive: 0xff9a2e, emissiveIntensity: 0.85, flatShading: true });
const CRYSTAL_MAT = new THREE.MeshLambertMaterial({ color: 0xd9b8ff, emissive: 0x9a4dff, emissiveIntensity: 0.7, flatShading: true });
const WATER_MAT = makeWaterMaterial({ color: 0x0c2131, opacity: 1, flow: 0.3 });   // dark mine pool

const ROCKB = 0x463c33, ROCKC = 0x4a4038, CEILC = 0x37302a, FLOORC = 0x3f372e;
const TIMBER = 0x6b4a2c, TIMBERD = 0x5b3e24, WOOD = 0x7a5a38, PLANK = 0x8a6a42;
const PURPLE = 0x8e5bd6, PURPLE2 = 0xa66ee8, TEAL = 0x2fbfae, TEAL2 = 0x46d6c4;
const GOLD = 0xe0bb45, SILVER = 0xc7cbd2;

// the four chambers (axis-aligned boxes, floor heights step down room to room)
const CV = { x0: -1030, x1: -990, z0: -575, z1: -545, f: 14, H: 9.5 };  // Great Cavern 40x30
const GR = { x0: -1071, x1: -1049, z0: -594, z1: -580, f: 10, H: 6.5 }; // Crystal Grotto
const LK = { x0: -1108, x1: -1082, z0: -574, z1: -550, f: 8, H: 6.5 };  // Underground Lake
const OG = { x0: -1081, x1: -1059, z0: -549, z1: -533, f: 12, H: 6.2 }; // Ore Gallery
const DV = { x0: -1160, x1: -980, z0: -500, z1: -390, f: 4, H: 18 };   // Deep Vault
const CX = { x0: -960, x1: -880, z0: -470, z1: -410, f: 4, H: 14 };    // Crystal Cathedral

export function buildBigMine(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const rng = mulberry32(91120601);
  const SHELL = [];  // rock floors/walls/ceilings
  const PROPS = [];  // timber, carts, crystals, stalactites, bridge...
  const SURF = [];   // surface pieces (adit portal, cap rocks) — these cast shadow
  const LAMPS = [];  // warm glowing lamp boxes
  const GLOW = [];   // pulsing glow crystals (one shared material)

  // --- stepped corridor: interior zones + slab/walls/ceiling, <=1m floor steps
  function corridor(x0, z0, y0, x1, z1, y1, o = {}) {
    const hw = o.hw || 2.0, clear = o.clear || 4.0;
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const ux = dx / len, uz = dz / len;
    const px = Math.cos(yaw), pz = -Math.sin(yaw); // lateral (local +x) direction
    const dy = y1 - y0;
    const n = dy === 0 ? 1 : Math.ceil(Math.abs(dy) / (o.step || 0.95)) + 1;
    for (let i = 0; i < n; i++) {
      const s0 = (len * i) / n, s1 = (len * (i + 1)) / n;
      const sm = (s0 + s1) / 2, segL = s1 - s0;
      const f = n === 1 ? y0 : y0 + (dy * i) / (n - 1);
      const cx = x0 + ux * sm, cz = z0 + uz * sm;
      addInterior(cx, cz, yaw, hw, segL / 2 + 0.55, f, f + clear);
      SHELL.push({ geo: B(hw * 2 + 1.8, 0.8, segL + 0.9), color: o.wood ? WOOD : FLOORC, x: cx, y: f - 0.4, z: cz, ry: yaw });
      for (const s of [-1, 1]) {
        SHELL.push({ geo: B(1.6, clear + 1.8, segL + 0.9), color: i % 2 ? ROCKC : ROCKB, x: cx + px * (hw + 0.8) * s, y: f + clear / 2, z: cz + pz * (hw + 0.8) * s, ry: yaw });
      }
      SHELL.push({ geo: B(hw * 2 + 4.4, 1.2, segL + 0.9), color: CEILC, x: cx, y: f + clear + 0.6, z: cz, ry: yaw });
      if (o.timber && i % 2 === 1) {
        for (const s of [-1, 1]) {
          PROPS.push({ geo: B(0.45, clear - 0.5, 0.45), color: TIMBER, x: cx + px * (hw - 0.28) * s, y: f + (clear - 0.5) / 2, z: cz + pz * (hw - 0.28) * s, ry: yaw });
        }
        PROPS.push({ geo: B(hw * 2 - 0.1, 0.5, 0.5), color: TIMBER, x: cx, y: f + clear - 0.3, z: cz, ry: yaw });
      }
      if (o.lamps && i % 3 === 1) {
        LAMPS.push({ geo: B(0.36, 0.46, 0.36), color: 0xffc36b, x: cx + px * (hw - 0.5), y: f + clear - 0.78, z: cz + pz * (hw - 0.5) });
      }
    }
  }

  // --- room shells with door gaps in the walls --------------------------------
  function chunks(a, b, put) {
    const L = b - a;
    if (L < 0.05) return;
    const k = Math.max(1, Math.ceil(L / 9));
    for (let j = 0; j < k; j++) put(a + (L * (j + 0.5)) / k, L / k + 0.05, j % 2 ? ROCKC : ROCKB);
  }
  function wallRun(a0, a1, f, H, gaps, seg, head) {
    let cur = a0;
    for (const g of [...gaps].sort((p, q) => p.c - q.c)) {
      chunks(cur, g.c - g.w / 2, seg);
      head(g);
      cur = g.c + g.w / 2;
    }
    chunks(cur, a1, seg);
  }
  function room(r, gaps) {
    const { x0, x1, z0, z1, f, H } = r;
    addInterior((x0 + x1) / 2, (z0 + z1) / 2, 0, (x1 - x0) / 2, (z1 - z0) / 2, f, f + H);
    SHELL.push({ geo: B(x1 - x0 + 3.6, 0.8, z1 - z0 + 3.6), color: FLOORC, x: (x0 + x1) / 2, y: f - 0.4, z: (z0 + z1) / 2 });
    SHELL.push({ geo: B(x1 - x0 + 5.4, 1.4, z1 - z0 + 5.4), color: CEILC, x: (x0 + x1) / 2, y: f + H + 0.7, z: (z0 + z1) / 2 });
    for (const [side, xc] of [['xlo', x0 - 0.9], ['xhi', x1 + 0.9]]) {
      wallRun(z0 - 1.8, z1 + 1.8, f, H, gaps.filter((g) => g.s === side),
        (m, len, col) => SHELL.push({ geo: B(1.8, H + 1.2, len), color: col, x: xc, y: f + H / 2, z: m }),
        (g) => SHELL.push({ geo: B(1.8, H - g.h, g.w + 1.0), color: CEILC, x: xc, y: f + g.h + (H - g.h) / 2, z: g.c }));
    }
    for (const [side, zc] of [['zlo', z0 - 0.9], ['zhi', z1 + 0.9]]) {
      wallRun(x0 - 1.8, x1 + 1.8, f, H, gaps.filter((g) => g.s === side),
        (m, len, col) => SHELL.push({ geo: B(len, H + 1.2, 1.8), color: col, x: m, y: f + H / 2, z: zc }),
        (g) => SHELL.push({ geo: B(g.w + 1.0, H - g.h, 1.8), color: CEILC, x: g.c, y: f + g.h + (H - g.h) / 2, z: zc }));
    }
  }

  // --- little props ------------------------------------------------------------
  function cart(x, z, f, ry, binC, oreC) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const P = (lx, ly, lz, geo, color, rz) => PROPS.push({ geo, color, x: x + lx * c + lz * s, y: f + ly, z: z - lx * s + lz * c, ry, rz: rz || 0 });
    P(0, 0.95, 0, B(1.5, 0.9, 2.2), binC);
    P(0, 1.45, 0, B(1.3, 0.35, 2.0), oreC);
    P(0, 0.42, 0, B(1.1, 0.2, 2.3), 0x33302c);
    for (const dz of [-0.7, 0.7]) for (const dx of [-0.8, 0.8]) P(dx, 0.3, dz, CYL(0.3, 0.18, 8), 0x222226, Math.PI / 2);
  }
  function drips(x0, x1, z0, z1, ceilY, count) { // stalactites hanging from the ceiling
    for (let i = 0; i < count; i++) {
      const r = 0.45 + rng() * 0.85, h = 1.6 + rng() * 2.6;
      PROPS.push({ geo: CONE(r, h, 7), color: rng() < 0.5 ? ROCKC : ROCKB, x: x0 + rng() * (x1 - x0), y: ceilY - h / 2 + 0.2, z: z0 + rng() * (z1 - z0), rx: Math.PI });
    }
  }
  function crystalCluster(x, z, f) {
    const teal = rng() < 0.45;
    const m = 3 + ((rng() * 3) | 0);
    for (let i = 0; i < m; i++) {
      const h = 1.1 + rng() * 1.9;
      PROPS.push({
        geo: CONE(0.32 + rng() * 0.45, h, 6), color: teal ? (i % 2 ? TEAL : TEAL2) : (i % 2 ? PURPLE : PURPLE2),
        x: x + (rng() - 0.5) * 2.2, y: f + h * 0.38, z: z + (rng() - 0.5) * 2.2,
        rx: (rng() - 0.5) * 0.7, rz: (rng() - 0.5) * 0.7,
      });
    }
    PROPS.push({ geo: ROCK(0.7 + rng() * 0.6), color: 0x4a4048, x, y: f + 0.35, z });
  }
  function wallLamp(x, z, y) {
    PROPS.push({ geo: B(0.18, 0.18, 0.7), color: 0x3a322a, x, y: y + 0.35, z });
    LAMPS.push({ geo: B(0.4, 0.48, 0.4), color: 0xffc36b, x, y, z });
  }

  // ============================ THE FOUR CHAMBERS =============================
  room(CV, [
    { s: 'xhi', c: -551.3, w: 6.5, h: 4.8 },  // entry corridor from the old mine
    { s: 'xlo', c: -558, w: 6.5, h: 4.8 },    // to the Crystal Grotto
    { s: 'zlo', c: -1025.8, w: 7, h: 4.8 },   // from the adit stairs
  ]);
  room(GR, [
    { s: 'zhi', c: -1053.7, w: 6.5, h: 4.6 }, // from the cavern
    { s: 'xlo', c: -585.2, w: 6, h: 4.6 },    // to the lake
  ]);
  room(LK, [
    { s: 'xhi', c: -571.1, w: 5.5, h: 4.4 },  // from the grotto
    { s: 'xhi', c: -554.5, w: 5.5, h: 4.4 },  // to the ore gallery
  ]);
  room(OG, [
    { s: 'zlo', c: -1074.5, w: 6, h: 4.6 },   // from the lake
    { s: 'zhi', c: -1070, w: 7, h: 4.8 },     // down into the Deep Vault
  ]);
  room(DV, [
    { s: 'zlo', c: -1070, w: 7, h: 5.2 },     // from the ore gallery
    { s: 'xhi', c: -445, w: 8, h: 6 },        // into the crystal cathedral
  ]);
  room(CX, [
    { s: 'xlo', c: -440, w: 8, h: 6 },
  ]);

  // connecting corridors (4m wide, floors step down <=1m at a time)
  corridor(-977.5, -534.5, 22.6, -992, -554, 14, { timber: true, lamps: true });   // old mine -> cavern
  corridor(-1028, -556, 14, -1058, -584, 10, { timber: true, lamps: true });       // cavern -> grotto
  corridor(-1068, -589, 10, -1086, -566, 8, { timber: true, lamps: true });        // grotto -> lake
  corridor(-1084, -556, 8, -1069, -545, 12, { timber: true, lamps: true });        // lake -> ore gallery
  corridor(-1070, -540, 12, -1070, -492, 4, { hw: 2.4, clear: 4.6, timber: true, lamps: true }); // gallery -> vault
  corridor(-982, -445, 4, -958, -440, 4, { hw: 2.6, clear: 5, timber: true, lamps: true });     // vault -> cathedral

  // doorway punched through the old mine room's back wall (room at -975,-530
  // yaw 0.6): timber frame + stripes straddle the wall so the way in reads
  const jx = -978.97, jz = -536.47, jy = 22.6, jyaw = 0.6;
  const jc = Math.cos(jyaw), js = Math.sin(jyaw);
  for (const s of [-1, 1]) {
    PROPS.push({ geo: B(0.7, 4.7, 0.9), color: TIMBERD, x: jx + s * 2.15 * jc, y: jy + 2.35, z: jz - s * 2.15 * js, ry: jyaw });
  }
  PROPS.push({ geo: B(5.3, 0.8, 0.9), color: TIMBERD, x: jx, y: jy + 5.0, z: jz, ry: jyaw });
  for (let i = 0; i < 4; i++) {
    PROPS.push({ geo: B(1.22, 0.45, 0.22), color: i % 2 ? 0x222222 : 0xf2c12e, x: jx + (-1.83 + i * 1.22) * jc + 0.6 * js, y: jy + 5.0, z: jz - (-1.83 + i * 1.22) * js + 0.6 * jc, ry: jyaw });
  }
  for (const s of [-1, 1]) LAMPS.push({ geo: B(0.36, 0.46, 0.36), color: 0xffc36b, x: jx + s * 2.15 * jc, y: jy + 4.0, z: jz - s * 2.15 * js });
  // rocky caps on the hillside where the entry corridor runs shallow
  for (let i = 0; i < 5; i++) {
    const s = 2.5 + i * 3.1;
    const px2 = -977.5 - 0.597 * s, pz2 = -534.5 - 0.803 * s;
    SURF.push({ geo: ROCK(2.3 + rng() * 1.6), color: i % 2 ? 0x55493e : 0x4e433a, x: px2 + (rng() - 0.5) * 2, y: heightAt(px2, pz2) + 0.4, z: pz2 + (rng() - 0.5) * 2, sy: 0.72 });
  }

  // ============================ THE GREAT CAVERN ==============================
  // timber bent sets every 6m: posts + cross beam spanning the cavern
  for (let x = -1026; x <= -996; x += 6) {
    for (const z of [-553, -567]) PROPS.push({ geo: B(0.7, 5.2, 0.7), color: TIMBER, x, y: 16.6, z });
    PROPS.push({ geo: B(0.6, 0.55, 14.9), color: TIMBER, x, y: 19.45, z: -560 });
  }
  // stringers between posts carry the lantern strings (2 hanging lamps a span)
  for (let x = -1026; x < -996; x += 6) {
    for (const z of [-553, -567]) {
      PROPS.push({ geo: B(6.4, 0.4, 0.5), color: TIMBERD, x: x + 3, y: 18.75, z });
      for (const ox of [1.8, 4.2]) {
        PROPS.push({ geo: B(0.06, 0.55, 0.06), color: 0x2a2622, x: x + ox, y: 18.2, z });
        LAMPS.push({ geo: B(0.42, 0.5, 0.42), color: 0xffc36b, x: x + ox, y: 17.68, z });
      }
    }
  }
  // decorative narrow-gauge rails with scattered ore carts
  for (const s of [-1, 1]) PROPS.push({ geo: B(26, 0.2, 0.16), color: 0x6e6e74, x: -1013, y: 14.2, z: -560 + s * 0.55 });
  for (let x = -1025.5; x <= -1000.5; x += 1.9) PROPS.push({ geo: B(1.7, 0.12, 0.5), color: 0x4f3c28, x, y: 14.06, z: -560 });
  cart(-1018, -560, 14.05, Math.PI / 2, 0x5a5a60, 0x6e5a40);
  cart(-1009, -560, 14.05, Math.PI / 2, 0x6b4a2c, 0x8a6d3a);
  cart(-1003, -559.3, 14.0, Math.PI / 2 + 0.22, 0x5a5a60, 0x4a4038);
  drips(CV.x0 + 2, CV.x1 - 2, CV.z0 + 2, CV.z1 - 2, CV.f + CV.H, 16);
  for (let i = 0; i < 7; i++) { // stalagmites rising to meet them
    const h = 1.2 + rng() * 1.8;
    PROPS.push({ geo: CONE(0.5 + rng() * 0.6, h, 7), color: ROCKB, x: -1028 + rng() * 36, y: 14 + h / 2 - 0.1, z: -573 + rng() * 26 });
  }
  for (let i = 0; i < 6; i++) { // boulders along the walls
    PROPS.push({ geo: ROCK(1.1 + rng() * 1.5), color: i % 2 ? ROCKC : 0x52473c, x: -1028 + rng() * 36, y: 14.5, z: rng() < 0.5 ? -572.5 : -547.5 });
  }
  for (const [x, z] of [[-995, -570], [-1026, -549], [-1000, -547]]) {
    PROPS.push({ geo: CONE(2.2, 1.7, 9), color: 0x4f463c, x, y: 14.8, z }); // rubble piles
  }
  for (const x of [-1024, -1012, -1000]) wallLamp(x, -545.6, 17.6);
  wallLamp(-990.6, -562, 17.6);

  // ============================ CRYSTAL GROTTO ================================
  for (const [x, z] of [[-1068, -582.5], [-1066, -592], [-1059, -581.6], [-1052.5, -590.5], [-1051.5, -583.5], [-1062, -588.5], [-1056.5, -592.5]]) {
    crystalCluster(x, z, GR.f);
  }
  // glow crystals — ONE shared pulsing material, gently breathing in update()
  GLOW.push({ geo: CONE(0.75, 2.5, 6), color: 0xd9b8ff, x: -1067, y: 10.95, z: -590.5, rz: 0.16 });
  GLOW.push({ geo: CONE(0.55, 1.9, 6), color: 0xd9b8ff, x: -1051.5, y: 10.7, z: -584.5, rx: -0.2 });
  GLOW.push({ geo: CONE(0.85, 2.9, 6), color: 0xd9b8ff, x: -1058.5, y: 11.1, z: -581.8, rz: -0.22 });
  GLOW.push({ geo: CONE(0.5, 1.6, 6), color: 0xd9b8ff, x: -1063.5, y: 10.6, z: -586.5, rx: 0.25 });
  drips(GR.x0 + 2, GR.x1 - 2, GR.z0 + 2, GR.z1 - 2, GR.f + GR.H, 9);
  PROPS.push({ geo: CONE(0.5, 2.0, 6), color: PURPLE, x: -1054, y: 15.6, z: -587, rx: Math.PI }); // crystal stalactites
  PROPS.push({ geo: CONE(0.42, 1.7, 6), color: TEAL, x: -1064, y: 15.75, z: -584, rx: Math.PI });
  wallLamp(-1053.7, -580.6, 13.0);
  wallLamp(-1070.4, -587.5, 13.0);

  // ============================ UNDERGROUND LAKE ==============================
  const water = new THREE.Mesh(CYL(9.5, 0.3, 14), WATER_MAT);
  water.position.set(-1095, 8.32, -562);
  water.receiveShadow = true;
  group.add(water);
  // plank bridge straight across the water (walkable)
  addWalkable(-1095, -562, 0, 11.6, 1.45, 8.82);
  for (const s of [-1, 1]) {
    PROPS.push({ geo: B(23.5, 0.3, 0.35), color: TIMBERD, x: -1095, y: 8.5, z: -562 + s * 1.05 });
    PROPS.push({ geo: B(23.5, 0.16, 0.16), color: PLANK, x: -1095, y: 9.55, z: -562 + s * 1.32 });
  }
  for (let x = -1105.5; x <= -1084.5; x += 1.9) PROPS.push({ geo: B(1.65, 0.2, 2.7), color: PLANK, x, y: 8.72, z: -562 });
  for (const x of [-1101, -1095, -1089]) {
    for (const s of [-1, 1]) {
      PROPS.push({ geo: B(0.3, 1.7, 0.3), color: TIMBERD, x, y: 7.85, z: -562 + s * 1.2 });
      PROPS.push({ geo: B(0.16, 0.85, 0.16), color: PLANK, x, y: 9.12, z: -562 + s * 1.32 });
    }
  }
  // rowboat drifting on the still water (bobs in update)
  const boatParts = [
    { geo: B(1.5, 0.35, 3.2), color: 0x7a4a2a, y: 0.2 },
    { geo: B(0.16, 0.55, 3.3), color: 0x8a5a34, x: -0.75, y: 0.55 },
    { geo: B(0.16, 0.55, 3.3), color: 0x8a5a34, x: 0.75, y: 0.55 },
    { geo: B(1.55, 0.55, 0.16), color: 0x8a5a34, y: 0.55, z: 1.6 },
    { geo: B(1.55, 0.55, 0.16), color: 0x8a5a34, y: 0.55, z: -1.6 },
    { geo: B(1.4, 0.12, 0.5), color: 0xa8743e, y: 0.66, z: 0.45 },
    { geo: B(1.4, 0.12, 0.5), color: 0xa8743e, y: 0.66, z: -0.75 },
  ];
  const boat = new THREE.Mesh(mergeParts(boatParts), PART_MAT);
  boat.castShadow = true;
  const boatY = 8.42;
  boat.position.set(-1098.5, boatY, -556);
  boat.rotation.y = 0.7;
  group.add(boat);
  drips(LK.x0 + 2, LK.x1 - 2, LK.z0 + 2, LK.z1 - 2, LK.f + LK.H, 10);
  for (let i = 0; i < 5; i++) { // shore rocks
    PROPS.push({ geo: ROCK(0.8 + rng() * 0.9), color: ROCKC, x: LK.x0 + 1.5 + rng() * 4, y: 8.4, z: LK.z0 + 2 + rng() * 20 });
  }
  GLOW.push({ geo: CONE(0.45, 1.5, 6), color: 0xd9b8ff, x: -1106, y: 8.55, z: -567, rz: 0.2 });
  GLOW.push({ geo: CONE(0.38, 1.3, 6), color: 0xd9b8ff, x: -1105, y: 8.5, z: -557.5, rx: -0.2 });
  for (const [x, z] of [[-1083.5, -569], [-1083.5, -556.5], [-1105.5, -562]]) {
    PROPS.push({ geo: B(0.28, 3.0, 0.28), color: TIMBERD, x, y: 9.5, z });
    PROPS.push({ geo: B(0.66, 0.16, 0.66), color: 0x33302c, x, y: 11.05, z });
    LAMPS.push({ geo: B(0.4, 0.48, 0.4), color: 0xffc36b, x, y: 10.75, z });
  }

  // ============================== ORE GALLERY =================================
  // gold & silver veins streaking the rock walls
  const veins = [
    [-1080.6, -546.5, 14.2, 4.5, 0.35, GOLD], [-1080.6, -541, 15.4, 6, -0.25, GOLD],
    [-1080.6, -536.5, 13.2, 3.5, 0.5, GOLD], [-1080.6, -544, 16.2, 3, -0.45, GOLD],
    [-1059.4, -546, 14.8, 5, -0.3, SILVER], [-1059.4, -540.5, 13.4, 4, 0.4, SILVER],
    [-1059.4, -536, 15.8, 3.5, 0.3, SILVER], [-1059.4, -543, 16.4, 2.6, -0.5, SILVER],
  ];
  for (const [x, z, y, L, tilt, col] of veins) PROPS.push({ geo: B(0.35, 0.6, L), color: col, x, y, z, rx: tilt });
  PROPS.push({ geo: B(5, 0.6, 0.35), color: GOLD, x: -1071, y: 14.4, z: -533.4, rz: 0.3 });
  PROPS.push({ geo: B(4, 0.6, 0.35), color: SILVER, x: -1065, y: 15.6, z: -533.4, rz: -0.35 });
  PROPS.push({ geo: B(3.6, 0.6, 0.35), color: GOLD, x: -1076, y: 16.2, z: -533.4, rz: -0.2 });
  for (let i = 0; i < 6; i++) {
    PROPS.push({ geo: ROCK(0.24 + rng() * 0.16), color: i % 2 ? GOLD : SILVER, x: -1080 + rng() * 20, y: 12.25, z: -548 + rng() * 14 });
  }
  // elevator cage with cable up to the headgear sheave
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) PROPS.push({ geo: B(0.18, 3.7, 0.18), color: 0x4a4e54, x: -1077 + dx, y: 13.85, z: -538 + dz });
  PROPS.push({ geo: B(2.3, 0.16, 2.3), color: 0x5a5e64, x: -1077, y: 12.35, z: -538 });
  PROPS.push({ geo: B(2.4, 0.2, 2.4), color: 0x4a4e54, x: -1077, y: 15.8, z: -538 });
  PROPS.push({ geo: B(0.12, 1.5, 2.2), color: 0x6a6e74, x: -1078.05, y: 13.2, z: -538 });
  for (const dz of [-1.05, 1.05]) PROPS.push({ geo: B(2.2, 1.5, 0.12), color: 0x6a6e74, x: -1077, y: 13.2, z: -538 + dz });
  PROPS.push({ geo: CYL(0.07, 2.3, 6), color: 0x2a2a2e, x: -1077, y: 17.05, z: -538 });
  PROPS.push({ geo: CYL(0.55, 0.28, 10), color: 0x33363c, x: -1077, y: 17.7, z: -538, rx: Math.PI / 2 });
  PROPS.push({ geo: B(0.3, 0.9, 0.3), color: TIMBERD, x: -1077.5, y: 17.5, z: -538 });
  PROPS.push({ geo: CYL(0.45, 1.5, 8), color: 0x55585e, x: -1074, y: 12.6, z: -535.5, rz: Math.PI / 2 });
  PROPS.push({ geo: B(1.0, 0.8, 0.9), color: 0x6e4a28, x: -1074, y: 12.4, z: -534.3 });
  // big wooden ore chute sloping down from a wall hopper to a waiting cart
  PROPS.push({ geo: B(3, 2.4, 2.4), color: TIMBERD, x: -1060.6, y: 16.0, z: -543 });
  PROPS.push({ geo: B(7, 0.3, 2.0), color: WOOD, x: -1065, y: 14.6, z: -543, rz: 0.42 });
  for (const s of [-1, 1]) PROPS.push({ geo: B(7, 1.1, 0.22), color: PLANK, x: -1065, y: 15.0, z: -543 + s * 1.05, rz: 0.42 });
  for (const [lx, ly] of [[-1067.3, 12.9], [-1063, 13.8]]) {
    for (const s of [-1, 1]) PROPS.push({ geo: B(0.4, ly - 12, 0.4), color: TIMBERD, x: lx, y: 12 + (ly - 12) / 2, z: -543 + s * 0.9 });
  }
  cart(-1070.5, -543, 12, Math.PI / 2, 0x6b4a2c, 0x8a6d3a);
  cart(-1064, -536.5, 12, 0.4, 0x5a5a60, 0xb9bcc4);
  PROPS.push({ geo: CONE(2.4, 2.1, 9), color: 0x8a6d3a, x: -1073.5, y: 13.0, z: -543 });
  PROPS.push({ geo: CONE(1.8, 1.6, 9), color: 0x9ea2a8, x: -1063, y: 12.75, z: -547.5 });
  for (const [x, z] of [[-1079.5, -547.5], [-1078.4, -546.2], [-1079.2, -545]]) {
    PROPS.push({ geo: CYL(0.55, 1.15, 9), color: 0x7a5230, x, y: 12.58, z });
  }
  PROPS.push({ geo: B(1.2, 1.2, 1.2), color: 0x8a6a42, x: -1061, y: 12.6, z: -547.8 });
  PROPS.push({ geo: B(1.0, 1.0, 1.0), color: 0x7a5a38, x: -1061.6, y: 12.5, z: -546.4 });
  for (const z of [-541, -537]) { // mid-room timber sets
    for (const s of [-1, 1]) PROPS.push({ geo: B(0.5, 4.6, 0.5), color: TIMBER, x: -1070 + s * 3.6, y: 14.3, z });
    PROPS.push({ geo: B(7.9, 0.5, 0.55), color: TIMBER, x: -1070, y: 16.75, z });
  }
  drips(OG.x0 + 2, OG.x1 - 2, OG.z0 + 2, OG.z1 - 2, OG.f + OG.H, 7);
  wallLamp(-1074.5, -534, 15.2);
  wallLamp(-1066, -548.4, 15.2);
  wallLamp(-1080.4, -538, 15.2);
  wallLamp(-1060, -541, 15.2);

  // ====================== UPPER ADIT & SWITCHBACK STAIRS ======================
  // timber portal on the hillside at (-1040, heightAt, -595); wooden stair
  // flights zigzag down inside the hill to the Great Cavern floor (y 14)
  const hP = Math.max(16, heightAt(-1040, -595));
  const D = hP - 14;
  const nF = Math.min(3, Math.max(1, Math.ceil(D / 8)));
  const per = D / nF;
  const xE = -1033, xW = -1047, lanes = [-590, -585, -580];

  // portal mouth zone + shell (open to the north, downhill side)
  addInterior(-1040, -594.6, 0, 2.2, 2.6, hP, hP + 4);
  SHELL.push({ geo: B(5.4, 0.7, 5.6), color: FLOORC, x: -1040, y: hP - 0.35, z: -594.6 });
  for (const s of [-1, 1]) SHELL.push({ geo: B(1.5, 5.6, 5.8), color: ROCKB, x: -1040 + s * 2.95, y: hP + 2.0, z: -594.6 });
  SHELL.push({ geo: B(7.4, 1.2, 5.8), color: CEILC, x: -1040, y: hP + 4.4, z: -594.6 });

  const startEast = nF % 2 === 0; // flights always finish at the east end
  corridor(-1040, -594.4, hP, startEast ? xE - 1 : xW + 1, -590.6, hP, { hw: 2, clear: 3.6 });
  let fy = hP, east = startEast;
  for (let i = 0; i < nF; i++) {
    const z = lanes[i];
    const xa = east ? xE : xW, xb = east ? xW : xE;
    // level landing strip first, so zones brushed from the side match floors
    const lead = xa + 4.5 * Math.sign(xb - xa);
    corridor(xa, z, fy, lead, z, fy, { hw: 1.8, clear: 3.4, wood: true });
    corridor(lead, z, fy, xb, z, fy - per, { hw: 1.8, clear: 3.4, step: 1.0, wood: true, timber: true, lamps: true });
    fy -= per;
    east = !east;
    if (i < nF - 1) { // open U-turn pocket past the flight's end
      const side = east ? 1 : -1; // arrived east => pocket bulges +x
      const xc = (east ? xE : xW) + side * 1.3;
      const z1 = lanes[i + 1];
      addInterior(xc, (z + z1) / 2, 0, 2.1, Math.abs(z1 - z) / 2 + 2.0, fy, fy + 4);
      SHELL.push({ geo: B(5.9, 0.8, Math.abs(z1 - z) + 4.2), color: WOOD, x: xc, y: fy - 0.4, z: (z + z1) / 2 });
      SHELL.push({ geo: B(1.6, 5.2, Math.abs(z1 - z) + 4.2), color: ROCKB, x: xc + side * 2.9, y: fy + 1.7, z: (z + z1) / 2 });
      SHELL.push({ geo: B(7.4, 5.2, 1.6), color: ROCKC, x: xc - side * 0.5, y: fy + 1.7, z: Math.min(z, z1) - 2.85 });
      SHELL.push({ geo: B(7.4, 5.2, 1.6), color: ROCKC, x: xc - side * 0.5, y: fy + 1.7, z: Math.max(z, z1) + 2.85 });
      SHELL.push({ geo: B(7.6, 1.2, Math.abs(z1 - z) + 7), color: CEILC, x: xc, y: fy + 4.0, z: (z + z1) / 2 });
      LAMPS.push({ geo: B(0.4, 0.48, 0.4), color: 0xffc36b, x: xc + side * 1.7, y: fy + 2.7, z: (z + z1) / 2 });
    }
  }
  corridor(-1032, lanes[nF - 1], 14, -1025.2, -574.4, 14, { hw: 2, clear: 3.8, timber: true }); // out into the cavern

  // adit portal frame, stripes, lamps and masking rocks (all surface props,
  // >= 14m clear of the Old Mine Spur polylines)
  for (const s of [-1, 1]) SURF.push({ geo: B(0.9, 5.4, 0.9), color: TIMBERD, x: -1040 + s * 2.6, y: hP + 2.7, z: -595.6 });
  SURF.push({ geo: B(7.0, 1.0, 1.0), color: TIMBERD, x: -1040, y: hP + 5.6, z: -595.6 });
  for (let i = 0; i < 5; i++) SURF.push({ geo: B(1.18, 0.5, 0.2), color: i % 2 ? 0x222222 : 0xf2c12e, x: -1042.36 + i * 1.18, y: hP + 5.6, z: -596.2 });
  for (const s of [-1, 1]) LAMPS.push({ geo: B(0.4, 0.5, 0.4), color: 0xffc36b, x: -1040 + s * 2.6, y: hP + 4.5, z: -596.15 });
  SURF.push({ geo: ROCK(3.4), color: 0x55493e, x: -1044.5, y: hP + 5.2, z: -593.5 });
  SURF.push({ geo: ROCK(4.0), color: 0x4e433a, x: -1035.6, y: hP + 5.6, z: -592.8 });
  SURF.push({ geo: ROCK(3.0), color: 0x55493e, x: -1040, y: hP + 6.3, z: -591.5 });
  SURF.push({ geo: ROCK(3.8), color: 0x4e433a, x: -1043.5, y: hP + 4.6, z: -588.5, sy: 0.8 });
  SURF.push({ geo: ROCK(3.2), color: 0x55493e, x: -1036, y: hP + 4.2, z: -588, sy: 0.8 });

  // ============================== DEEP VAULT ==================================
  // a tall hall under the ore gallery: gold hill, a pool, a lookout, and carts
  const goldHill = [
    { geo: CONE(10, 6.5, 10), color: GOLD, x: -1070, y: 6.6, z: -445 },
    { geo: CONE(6, 4.2, 9), color: 0xf0d56a, x: -1064, y: 7.4, z: -448 },
    { geo: CONE(4.2, 3.2, 8), color: SILVER, x: -1078, y: 6.2, z: -440 },
    { geo: ROCK(2.2), color: GOLD, x: -1058, y: 5.2, z: -452 },
    { geo: ROCK(1.6), color: 0xf0d56a, x: -1084, y: 4.9, z: -438 },
  ];
  for (const p of goldHill) PROPS.push(p);
  for (let i = 0; i < 14; i++) {
    PROPS.push({
      geo: ROCK(0.35 + rng() * 0.45), color: i % 3 ? GOLD : SILVER,
      x: -1090 + rng() * 40, y: 4.3, z: -470 + rng() * 50,
    });
  }
  drips(DV.x0 + 6, DV.x1 - 6, DV.z0 + 6, DV.z1 - 6, DV.f + DV.H, 28);
  for (let i = 0; i < 10; i++) {
    const h = 2.2 + rng() * 4.5;
    PROPS.push({ geo: CONE(0.7 + rng() * 0.8, h, 7), color: ROCKB, x: -1148 + rng() * 150, y: 4 + h / 2, z: -490 + rng() * 90 });
  }
  for (let x = -1140; x <= -1000; x += 20) {
    for (const z of [-488, -402]) {
      PROPS.push({ geo: B(0.4, 6, 0.4), color: TIMBER, x, y: 7, z });
      LAMPS.push({ geo: B(0.46, 0.55, 0.46), color: 0xffc36b, x, y: 9.2, z });
    }
  }
  for (const s of [-1, 1]) PROPS.push({ geo: B(150, 0.16, 0.14), color: 0x6e6e74, x: -1070, y: 4.22, z: -445 + s * 0.7 });
  cart(-1120, -445, 4.05, Math.PI / 2, 0x5a5a60, GOLD);
  cart(-1100, -445, 4.05, Math.PI / 2, 0x6b4a2c, 0xf0d56a);
  cart(-1040, -445, 4.05, Math.PI / 2, 0x5a5a60, SILVER);
  // walk-up lookout along the west wall
  addWalkable(-1148, -445, 0, 4.2, 18, 8.2);
  PROPS.push({ geo: B(8, 0.35, 36), color: PLANK, x: -1148, y: 8.0, z: -445 });
  for (const z of [-460, -445, -430]) {
    PROPS.push({ geo: B(0.4, 4.2, 0.4), color: TIMBERD, x: -1151.5, y: 6.1, z });
    PROPS.push({ geo: B(0.4, 4.2, 0.4), color: TIMBERD, x: -1144.5, y: 6.1, z });
  }
  PROPS.push({ geo: B(8.4, 0.9, 0.25), color: TIMBERD, x: -1148, y: 8.7, z: -427 });
  // stairs from the floor up to the lookout
  for (let i = 0; i < 6; i++) {
    const y = 4.35 + i * 0.65;
    addWalkable(-1136, -478 + i * 1.3, 0, 1.6, 0.7, y + 0.2);
    PROPS.push({ geo: B(3.2, 0.28, 1.3), color: PLANK, x: -1136, y, z: -478 + i * 1.3 });
  }
  const vaultWater = new THREE.Mesh(CYL(14, 0.35, 16), WATER_MAT);
  vaultWater.position.set(-1020, 4.15, -420);
  vaultWater.receiveShadow = true;
  group.add(vaultWater);
  addWalkable(-1020, -438, 0, 8, 1.3, 4.7);
  PROPS.push({ geo: B(16, 0.22, 2.4), color: PLANK, x: -1020, y: 4.55, z: -438 });
  for (const x of [-1028, -1020, -1012]) {
    PROPS.push({ geo: B(0.28, 2.4, 0.28), color: TIMBERD, x, y: 5.6, z: -436.6 });
    LAMPS.push({ geo: B(0.4, 0.48, 0.4), color: 0xffc36b, x, y: 6.7, z: -436.6 });
  }
  for (const [x, z] of [[-1110, -470], [-1045, -480], [-1005, -455], [-1135, -410]]) crystalCluster(x, z, DV.f);
  GLOW.push({ geo: CONE(1.1, 4.2, 6), color: 0xd9b8ff, x: -1115, y: 6.2, z: -420, rz: 0.1 });
  GLOW.push({ geo: CONE(0.8, 3.1, 6), color: 0xd9b8ff, x: -1048, y: 5.6, z: -410, rx: -0.15 });

  // ============================ CRYSTAL CATHEDRAL =============================
  for (let i = 0; i < 16; i++) {
    const h = 2.4 + rng() * 6;
    const x = CX.x0 + 6 + rng() * (CX.x1 - CX.x0 - 12);
    const z = CX.z0 + 6 + rng() * (CX.z1 - CX.z0 - 12);
    crystalCluster(x, z, CX.f);
    if (i % 2 === 0) GLOW.push({ geo: CONE(0.45 + rng() * 0.4, h, 6), color: 0xd9b8ff, x, y: CX.f + h * 0.4, z, rz: (rng() - 0.5) * 0.3 });
  }
  drips(CX.x0 + 3, CX.x1 - 3, CX.z0 + 3, CX.z1 - 3, CX.f + CX.H, 12);
  wallLamp(-955, -440, 9);
  wallLamp(-890, -450, 9);
  wallLamp(-920, -415, 9);

  // =============================== MESHES =====================================
  const shellMesh = new THREE.Mesh(mergeParts(SHELL), PART_MAT);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  group.add(shellMesh);
  const propsMesh = new THREE.Mesh(mergeParts(PROPS), PART_MAT);
  propsMesh.castShadow = true;
  propsMesh.receiveShadow = true;
  group.add(propsMesh);
  const surfMesh = new THREE.Mesh(mergeParts(SURF), PART_MAT);
  surfMesh.castShadow = true;
  surfMesh.receiveShadow = true;
  group.add(surfMesh);
  group.add(new THREE.Mesh(mergeParts(LAMPS), LAMP_MAT));
  group.add(new THREE.Mesh(mergeParts(GLOW), CRYSTAL_MAT));

  let t = 0;
  return {
    places: [
      { name: 'The Great Cavern', x: -1010, z: -560, kind: 'secret' },
      { name: 'Crystal Grotto', x: -1060, z: -590, kind: 'secret' },
      { name: 'Deep Vault', x: -1070, z: -445, kind: 'secret' },
      { name: 'Crystal Cathedral', x: -920, z: -440, kind: 'secret' },
    ],
    update(dt) {
      const d = Math.min(dt, 0.1);
      t += d;
      CRYSTAL_MAT.emissiveIntensity = 0.55 + 0.32 * Math.sin(t * 2.0); // breathing crystals
      boat.position.y = boatY + Math.sin(t * 1.05) * 0.05;
      boat.rotation.x = Math.sin(t * 0.7) * 0.02;
      boat.rotation.z = Math.sin(t * 0.9 + 1) * 0.03;
    },
  };
}
