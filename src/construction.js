// construction.js — RIO VERDE DEPOT EXPANSION: a working construction site on the
// south edge of Rio Verde, NM, where the TCNM is building a brand-new depot. One
// end is "phase 1" (a finished slab with the steel depot frame going up); the
// other end is "phase 2" (a freshly-dug foundation pit with rebar & formwork).
//
// Two real machines sit on site and BOTH are drivable: walk up to either and press
// E to climb into the cab. Whichever one you're NOT operating keeps working on its
// own (the crane slews & bobs its girder, the excavator runs a slow dig cycle), so
// the site always feels alive.
//
// Mirrors golf.js / karting.js: buildConstruction(scene) constructs everything and
// returns the venue (its idle update(), map places, the two machines, and a
// createOperator(ctx) factory). createOperator returns the interactive controller
// that main.js drives while mode === 'operate'.
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp, lerp } from './util.js';
import { heightAt, addBlocker, addWalkable } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);

// --- placement: just SOUTH of the Rio Verde station, clear of the main line -----
const CX = -600, CZ = 350;            // site centre (x east, z south of the track)
const BASE = 11;                      // pad ground height (matches the FLAT_PAD)

// --- palette ------------------------------------------------------------------
const GRAVEL = 0xb5a07a, GRAVEL2 = 0xa8916a;       // cleared-lot dirt/gravel
const SLAB = 0xb8b6ad, SLAB_EDGE = 0x8d8b82;       // finished concrete
const STEEL = 0xb5462f, STEEL_DK = 0x9a3a26;       // red-oxide structural steel
const TIMBER = 0xc89a5a, TIMBER_DK = 0xa67c40;     // lumber
const DIRT_WALL = 0x6e5536, SPOIL = 0x7a5f3c;      // pit walls & spoil mounds
const REBAR = 0x8a8170, FORM = 0xcaa66a;           // rebar / plywood formwork
const EXC_Y = 0xf2b21a, EXC_DK = 0xcf9510;         // excavator yellow
const CRANE_C = 0xd9531e, CRANE_DK = 0xb13f15;     // crane orange
const LATTICE = 0x8a929c, CABGLASS = 0x16242c;
const TRACK_RUBBER = 0x26262a, METAL = 0x6b7079;
const HAT = 0xf2c21a, VEST = 0xe8731c, SKIN = 0xdda579, JEANS = 0x32507a;
const FENCE_C = 0xe8731c, CONE_C = 0xe8541c;

// =============================================================================
// small builders
// =============================================================================
function staticMesh(parts, shadow = true) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
}

// a painted board sign (front & back faces), like the other venues
function letterSign(lines, w, h, bg, fg) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = lines.length > 1 ? 256 : 150;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = fg; ctx.lineWidth = 8; ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${lines.length > 1 ? 58 : 70}px Arial, sans-serif`;
  lines.forEach((ln, i) => ctx.fillText(ln, canvas.width / 2, canvas.height * (i + 0.5) / lines.length));
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const edge = new THREE.MeshLambertMaterial({ color: 0x3a2c1a });
  return new THREE.Mesh(B(w, h, 0.2), [edge, edge, edge, edge, face, face]);
}

// a simple hard-hatted site worker (merged, posed standing)
function siteWorker(shirt) {
  return staticMesh([
    { geo: B(0.55, 0.85, 0.34), color: VEST, x: 0, y: 1.35, z: 0 },        // hi-vis torso
    { geo: B(0.5, 0.2, 0.3), color: shirt, x: 0, y: 1.74, z: 0 },          // shoulders
    { geo: CYL(0.18, 0.18, 0.28, 8), color: SKIN, x: 0, y: 1.95, z: 0 },   // neck/head
    { geo: B(0.42, 0.18, 0.46), color: HAT, x: 0, y: 2.12, z: 0.02 },      // hard hat
    { geo: B(0.46, 0.06, 0.5), color: HAT, x: 0, y: 2.04, z: 0.02 },       // hat brim
    { geo: B(0.16, 0.7, 0.18), color: JEANS, x: -0.16, y: 0.78, z: 0 },    // legs
    { geo: B(0.16, 0.7, 0.18), color: JEANS, x: 0.16, y: 0.78, z: 0 },
    { geo: B(0.16, 0.8, 0.16), color: shirt, x: -0.34, y: 1.3, z: 0.04 },  // arms
    { geo: B(0.16, 0.8, 0.16), color: shirt, x: 0.34, y: 1.3, z: 0.04 },
    { geo: B(0.2, 0.12, 0.3), color: 0x2a2a2a, x: -0.16, y: 0.46, z: 0.04 }, // boots
    { geo: B(0.2, 0.12, 0.3), color: 0x2a2a2a, x: 0.16, y: 0.46, z: 0.04 },
  ]);
}

// =============================================================================
// the cleared lot + the two construction phases
// =============================================================================
function buildGround(scene) {
  // a big gravel/dirt apron so the lot reads as cleared ground, in two tones
  const parts = [];
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      parts.push({
        geo: B(11, 0.12, 11), color: ((gx + gz) & 1) ? GRAVEL : GRAVEL2,
        x: CX + gx * 11, y: BASE + 0.06, z: CZ + gz * 11,
      });
    }
  }
  scene.add(staticMesh(parts, false));
  // solid cleared ground the player stands on
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      addWalkable(CX + gx * 11, CZ + gz * 11, 0, 5.5, 5.5, BASE + 0.12);
    }
  }
}

// phase 1: a poured slab on the east end with the steel depot frame rising on it
function buildDepotFrame(scene) {
  const dx = CX + 16, dz = CZ - 9;           // depot centre (near the track side)
  const HX = 11, HZ = 4.5;                    // footprint half-extents (22 × 9)
  const slabY = BASE + 0.15;
  const parts = [];

  // the finished foundation slab + a low stem-wall lip
  parts.push({ geo: B(HX * 2 + 1.5, 0.3, HZ * 2 + 1.5), color: SLAB, x: dx, y: slabY, z: dz });
  for (const sgn of [1, -1]) {
    parts.push({ geo: B(HX * 2 + 1.5, 0.5, 0.4), color: SLAB_EDGE, x: dx, y: slabY + 0.3, z: dz + sgn * (HZ + 0.55) });
    parts.push({ geo: B(0.4, 0.5, HZ * 2 + 1.5), color: SLAB_EDGE, x: dx + sgn * (HX + 0.55), y: slabY + 0.3, z: dz });
  }

  // anchor-bolt steel columns in a 5 × 2 grid; the topped-out ones run full height,
  // a couple are still short so the frame reads as a work-in-progress
  const colH = 6.0;
  const cols = [];          // remember tops for the beams
  for (let i = 0; i < 5; i++) {
    const px = dx - HX + 1.5 + i * ((HX * 2 - 3) / 4);
    for (const sgn of [1, -1]) {
      const pz = dz + sgn * (HZ - 0.8);
      const short = (i === 4 && sgn === 1);   // one corner not yet raised
      const h = short ? 2.6 : colH;
      parts.push({ geo: B(0.45, h, 0.45), color: STEEL, x: px, y: slabY + 0.15 + h / 2, z: pz });
      parts.push({ geo: B(0.7, 0.12, 0.7), color: STEEL_DK, x: px, y: slabY + 0.2, z: pz }); // base plate
      if (!short) cols.push([px, pz]);
    }
  }
  const topY = slabY + 0.15 + colH;
  // perimeter ring beams along the two long sides
  for (const sgn of [1, -1]) {
    parts.push({ geo: B(HX * 2 - 3, 0.5, 0.3), color: STEEL_DK, x: dx, y: topY, z: dz + sgn * (HZ - 0.8) });
  }
  // cross/tie beams between paired columns (skip the bay by the short column)
  for (let i = 0; i < 5; i++) {
    if (i === 4) continue;
    const px = dx - HX + 1.5 + i * ((HX * 2 - 3) / 4);
    parts.push({ geo: B(0.3, 0.4, HZ * 2 - 1.6), color: STEEL_DK, x: px, y: topY, z: dz });
  }
  // pitched roof trusses sitting on the tie beams (only the first few installed)
  for (let i = 0; i < 3; i++) {
    const px = dx - HX + 1.5 + i * ((HX * 2 - 3) / 4);
    for (const sgn of [1, -1]) {
      parts.push({ geo: B(0.22, 0.22, HZ + 0.4), color: STEEL, x: px, y: topY + 0.7, z: dz + sgn * (HZ / 2 - 0.2), rx: sgn * 0.5 });
    }
    parts.push({ geo: B(0.24, 0.6, 0.24), color: STEEL, x: px, y: topY + 1.1, z: dz });   // ridge post
  }
  // partial wall cladding on the back (south) wall + corrugated roof sheets on one slope
  parts.push({ geo: B(HX * 2 - 4, colH - 0.6, 0.18), color: 0xcdbf9c, x: dx - 1, y: slabY + colH / 2, z: dz + HZ - 0.7 });
  for (let i = 0; i < 3; i++) {
    const px = dx - HX + 1.5 + i * ((HX * 2 - 3) / 4);
    parts.push({ geo: B((HX * 2 - 3) / 4 + 0.1, 0.12, HZ + 0.6), color: 0x7d6f8a, x: px + ((HX * 2 - 3) / 8), y: topY + 1.0, z: dz - HZ / 2 + 0.1, rx: 0.5 });
  }
  scene.add(staticMesh(parts));

  // scaffolding along the open (north/track) face: standards, ledgers & a plank deck
  const scaff = [];
  const sz = dz - HZ - 1.0;
  for (let i = 0; i <= 5; i++) {
    const px = dx - HX + i * (HX * 2 / 5);
    scaff.push({ geo: CYL(0.06, 0.06, 5.2, 6), color: METAL, x: px, y: slabY + 2.6, z: sz });
    scaff.push({ geo: CYL(0.06, 0.06, 5.2, 6), color: METAL, x: px, y: slabY + 2.6, z: sz - 1.2 });
  }
  for (const ly of [1.6, 3.4, 5.0]) {
    scaff.push({ geo: B(HX * 2, 0.08, 0.08), color: METAL, x: dx, y: slabY + ly, z: sz });
    scaff.push({ geo: B(HX * 2, 0.08, 0.08), color: METAL, x: dx, y: slabY + ly, z: sz - 1.2 });
  }
  for (let i = 0; i < 5; i++) {       // plank decks at two lifts
    scaff.push({ geo: B(HX * 2 / 5 - 0.1, 0.08, 1.2), color: TIMBER, x: dx - HX + (i + 0.5) * (HX * 2 / 5), y: slabY + 3.45, z: sz - 0.6 });
  }
  scene.add(staticMesh(scaff));

  // solid bits the player shouldn't walk through
  addBlocker(dx, dz + HZ - 0.7, 0, HX - 1, 0.4, BASE + 6);    // back clad wall
  // solid foundation slab the player stands on
  addWalkable(dx, dz, 0, HX + 0.8, HZ + 0.8, slabY + 0.15);
  for (const [px, pz] of cols) addBlocker(px, pz, 0, 0.5, 0.5, BASE + 6);

  return { x: dx, z: dz };
}

// phase 2: the freshly-excavated foundation pit (rebar, formwork, a partial footing)
function buildPit(scene) {
  const px = CX - 15, pz = CZ + 3;           // pit centre (west end)
  const HX = 7, HZ = 5, DEPTH = 2.6;
  const floorY = BASE - DEPTH;
  const parts = [];

  // the hole: a dark earth box (floor + four battered walls) sunk into the lot
  parts.push({ geo: B(HX * 2, 0.2, HZ * 2), color: DIRT_WALL, x: px, y: floorY, z: pz });
  for (const sgn of [1, -1]) {
    parts.push({ geo: B(HX * 2 + 0.6, DEPTH, 0.7), color: DIRT_WALL, x: px, y: BASE - DEPTH / 2, z: pz + sgn * HZ, rx: sgn * 0.12 });
    parts.push({ geo: B(0.7, DEPTH, HZ * 2 + 0.6), color: DIRT_WALL, x: px + sgn * HX, y: BASE - DEPTH / 2, z: pz, rz: sgn * 0.12 });
  }
  // plywood formwork lining the north & west edges (where concrete will be poured)
  parts.push({ geo: B(HX * 2 - 1, DEPTH - 0.4, 0.12), color: FORM, x: px, y: BASE - DEPTH / 2 - 0.1, z: pz - HZ + 0.5 });
  parts.push({ geo: B(0.12, DEPTH - 0.4, HZ * 2 - 1), color: FORM, x: px - HX + 0.5, y: BASE - DEPTH / 2 - 0.1, z: pz });
  // a partial poured footing in the SE corner (concrete already down)
  parts.push({ geo: B(HX - 1, 0.5, HZ - 1), color: SLAB, x: px + HX / 2, y: floorY + 0.35, z: pz + HZ / 2 });

  // rebar mat: a grid of thin bars standing off the floor
  for (let i = -HX + 2; i <= HX - 2; i += 1.6) {
    parts.push({ geo: B(0.05, 0.05, HZ * 2 - 3), color: REBAR, x: px + i, y: floorY + 0.5, z: pz - HZ / 3 });
  }
  for (let j = -HZ + 2; j <= HZ - 3; j += 1.6) {
    parts.push({ geo: B(HX * 2 - 4, 0.05, 0.05), color: REBAR, x: px - 1, y: floorY + 0.55, z: pz + j });
    parts.push({ geo: B(0.05, 0.9, 0.05), color: REBAR, x: px - HX + 3, y: floorY + 0.45, z: pz + j });  // a few starter bars
  }
  scene.add(staticMesh(parts, false));
  // solid cleared ground the player stands on
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      addWalkable(CX + gx * 11, CZ + gz * 11, 0, 5.5, 5.5, BASE + 0.12);
    }
  }

  // spoil mounds (the dug-out dirt) heaped on the north berm
  const mounds = [];
  for (let i = 0; i < 4; i++) {
    const mx = px - HX + 2 + i * 3.4, mz = pz - HZ - 2.4;
    mounds.push({ geo: CYL(0.1, 2.2, 1.6, 7), color: SPOIL, x: mx, y: BASE + 0.7, z: mz });
  }
  scene.add(staticMesh(mounds));

  // ring the rim with blockers + an orange barrier so nobody walks into the hole
  addBlocker(px, pz - HZ, 0, HX + 0.6, 0.5, BASE + 1.6);
  addBlocker(px, pz + HZ, 0, HX + 0.6, 0.5, BASE + 1.6);
  addBlocker(px - HX, pz, 0, 0.5, HZ + 0.6, BASE + 1.6);
  addBlocker(px + HX, pz, 0, 0.5, HZ + 0.6, BASE + 1.6);
  const rail = [];
  for (const [cx, cz, w, d] of [[px, pz - HZ - 0.4, HX + 1, 0], [px, pz + HZ + 0.4, HX + 1, 0], [px - HX - 0.4, pz, 0, HZ + 1], [px + HX + 0.4, pz, 0, HZ + 1]]) {
    const len = w || d, along = w ? 'x' : 'z';
    for (let t = -len; t <= len; t += 1.4) {
      rail.push({ geo: CYL(0.06, 0.06, 1.05, 6), color: 0xf2efe6, x: cx + (along === 'x' ? t : 0), y: BASE + 0.5, z: cz + (along === 'z' ? t : 0) });
    }
    rail.push({ geo: B(w ? len * 2 : 0.08, 0.12, d ? len * 2 : 0.08), color: FENCE_C, x: cx, y: BASE + 0.95, z: cz });
  }
  scene.add(staticMesh(rail, false));

  return { x: px, z: pz, floorY, HX, HZ };
}

// site dressing: a job trailer, material stacks (incl. rail & ties), cones, porta-john
function buildDressing(scene, pit) {
  const parts = [];

  // site office trailer on blocks (SE corner)
  const tx = CX + 22, tz = CZ + 15;
  parts.push({ geo: B(7, 2.6, 3.2), color: 0xd8d2c4, x: tx, y: BASE + 1.5, z: tz });
  parts.push({ geo: B(7.2, 0.4, 3.4), color: 0x9a9486, x: tx, y: BASE + 2.9, z: tz });   // roof
  parts.push({ geo: B(0.9, 1.6, 0.1), color: 0x4a5560, x: tx - 2.4, y: BASE + 1.0, z: tz - 1.6 });   // door
  for (const ox of [0, 2.4]) parts.push({ geo: B(1.1, 0.9, 0.1), color: CABGLASS, x: tx + ox, y: BASE + 1.7, z: tz - 1.6 });
  for (const sx of [-3, 3]) for (const sz of [-1.2, 1.2]) parts.push({ geo: B(0.3, 0.6, 0.3), color: 0x33373d, x: tx + sx, y: BASE + 0.3, z: tz + sz });

  // stacked steel rail + a pile of ties (it's a depot, after all)
  const sx0 = CX - 2, sz0 = CZ + 18;
  for (let i = 0; i < 4; i++) parts.push({ geo: B(0.14, 0.14, 9), color: METAL, x: sx0 + i * 0.3, y: BASE + 0.3 + (i % 2) * 0.18, z: sz0 });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    parts.push({ geo: B(0.4, 0.22, 2.6), color: (c & 1) ? TIMBER : TIMBER_DK, x: sx0 + 1.6 + c * 0.5, y: BASE + 0.2 + r * 0.24, z: sz0 + 2.6 });
  }
  // lumber stack + a pallet of bricks/blocks
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
    parts.push({ geo: B(0.18, 0.18, 4), color: (r & 1) ? TIMBER : TIMBER_DK, x: CX + 8 + c * 0.22, y: BASE + 0.3 + r * 0.2, z: CZ + 19 });
  }
  parts.push({ geo: B(2.2, 1.0, 1.6), color: 0xb56a4a, x: CX + 14, y: BASE + 0.6, z: CZ + 19 });   // block cube
  parts.push({ geo: B(2.4, 0.15, 1.8), color: TIMBER_DK, x: CX + 14, y: BASE + 0.07, z: CZ + 19 }); // pallet

  // a big cable/pipe spool + a stack of culvert pipe
  parts.push({ geo: CYL(1.3, 1.3, 0.4, 12), color: TIMBER_DK, x: CX + 18, y: BASE + 1.3, z: CZ + 19, rz: Math.PI / 2 });
  parts.push({ geo: CYL(1.3, 1.3, 0.4, 12), color: TIMBER_DK, x: CX + 19.2, y: BASE + 1.3, z: CZ + 19, rz: Math.PI / 2 });
  parts.push({ geo: CYL(0.5, 0.5, 1.4, 10), color: 0x3a3a40, x: CX + 18.6, y: BASE + 1.3, z: CZ + 19, rz: Math.PI / 2 });
  for (const [ox, oy] of [[-0.6, 0], [0.6, 0], [0, 0.95]]) parts.push({ geo: CYL(0.55, 0.55, 3, 12), color: 0x9a9a96, x: CX - 24 + ox, y: BASE + 0.6 + oy, z: CZ + 6, rz: Math.PI / 2 });

  // a porta-john + a couple of traffic cones
  parts.push({ geo: B(1.1, 2.2, 1.1), color: 0x2f7d4a, x: CX + 26, y: BASE + 1.1, z: CZ + 6 });
  parts.push({ geo: B(1.12, 0.6, 1.12), color: 0x256b3e, x: CX + 26, y: BASE + 1.9, z: CZ + 6 });
  for (const [cx, cz] of [[CX - 6, CZ + 9], [CX + 2, CZ + 11], [CX - 10, CZ - 6], [pit.x + 9, pit.z]]) {
    parts.push({ geo: CYL(0.06, 0.32, 0.6, 8), color: CONE_C, x: cx, y: BASE + 0.3, z: cz });
    parts.push({ geo: B(0.7, 0.05, 0.7), color: CONE_C, x: cx, y: BASE + 0.04, z: cz });
  }
  scene.add(staticMesh(parts));

  // a few workers standing around the job
  for (const [wx, wz, sh, ry] of [[CX + 5, CZ + 6, 0x2f5f8a, 2.3], [pit.x + 8.5, pit.z - 3, 0x8a3a3a, -1.0], [CX + 18, CZ + 12, 0x3a6b4a, 0.6]]) {
    const w = siteWorker(sh); w.position.set(wx, BASE, wz); w.rotation.y = ry; scene.add(w);
  }

  addBlocker(tx, tz, 0, 3.6, 1.8, BASE + 3);          // trailer
  addBlocker(CX + 14, CZ + 19, 0, 1.3, 1.0, BASE + 2); // block cube

  // the site sign, out by the south entrance & angled to read from the train too
  const sign = letterSign(['TCNM RAILWAY', 'DEPOT EXPANSION', '— HARD HAT AREA —'], 8.5, 4.4, '#143a5a', '#f2c41a');
  sign.position.set(CX + 4, BASE + 2.7, CZ + 26);
  sign.rotation.y = Math.PI;     // face south, toward an approaching visitor
  scene.add(sign);
  for (const ox of [-3.6, 3.6]) {
    const post = staticMesh([{ geo: B(0.25, 5.2, 0.25), color: TIMBER_DK, x: 0, y: 2.6, z: 0 }]);
    post.position.set(CX + 4 + ox, BASE, CZ + 26); scene.add(post);
  }
}

// the orange plastic safety fence around the lot (open gap on the south entrance)
function buildFence(scene) {
  const parts = [];
  const x0 = CX - 32, x1 = CX + 32, z0 = CZ - 20, z1 = CZ + 28;
  const post = (x, z) => parts.push({ geo: CYL(0.07, 0.07, 1.3, 6), color: 0x33373d, x, y: BASE + 0.65, z });
  const panel = (x, z, len, horiz) => {
    parts.push({ geo: B(horiz ? len : 0.05, 0.9, horiz ? 0.05 : len), color: FENCE_C, x, y: BASE + 0.75, z });
  };
  // four runs; leave a ~6m gap centred on the south edge for the gate
  for (let x = x0; x <= x1; x += 3) { post(x, z0); if (x < x1) panel(x + 1.5, z0, 3, true); }       // north
  for (let z = z0; z <= z1; z += 3) { post(x0, z); if (z < z1) panel(x0, z + 1.5, 3, false); }       // west
  for (let z = z0; z <= z1; z += 3) { post(x1, z); if (z < z1) panel(x1, z + 1.5, 3, false); }       // east
  for (let x = x0; x <= x1; x += 3) {                                                                 // south w/ gate gap
    post(x, z1);
    if (x < x1 && Math.abs(x + 1.5 - (CX + 4)) > 4) panel(x + 1.5, z1, 3, true);
  }
  scene.add(staticMesh(parts, false));
  // solid cleared ground the player stands on
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      addWalkable(CX + gx * 11, CZ + gz * 11, 0, 5.5, 5.5, BASE + 0.12);
    }
  }
}

// =============================================================================
// THE EXCAVATOR — a tracked digger with a slewing house + boom/stick/bucket arm
// =============================================================================
// (exported: the Alaska Railroad's track gangs use the same machine, src/alaska-works.js)
export function buildExcavator() {
  const root = new THREE.Group();

  // undercarriage: two crawler tracks + a low carbody
  root.add(staticMesh([
    { geo: B(1.0, 0.8, 4.4), color: TRACK_RUBBER, x: -1.3, y: 0.4, z: 0 },
    { geo: B(1.0, 0.8, 4.4), color: TRACK_RUBBER, x: 1.3, y: 0.4, z: 0 },
    { geo: B(2.4, 0.5, 3.0), color: EXC_DK, x: 0, y: 0.95, z: 0 },
  ]));

  // the slewing house (cab + engine deck + counterweight) — A/D rotates this
  const house = new THREE.Group();
  house.position.set(0, 1.3, 0);
  house.add(staticMesh([
    { geo: B(2.6, 1.1, 2.6), color: EXC_Y, x: 0, y: 0.55, z: -0.6 },        // engine deck
    { geo: B(2.7, 0.7, 0.9), color: EXC_DK, x: 0, y: 0.45, z: -1.9 },       // counterweight
    { geo: B(1.2, 1.5, 1.4), color: EXC_Y, x: -0.7, y: 0.85, z: 0.9 },      // cab body
    { geo: B(1.05, 1.0, 0.08), color: CABGLASS, x: -0.7, y: 1.0, z: 1.61 }, // windscreen
    { geo: B(0.08, 1.0, 1.2), color: CABGLASS, x: -1.27, y: 1.0, z: 0.9 },  // side glass
  ]));

  // boom (shoulder pivot, raises/lowers about x) → stick → bucket
  const boom = new THREE.Group();
  boom.position.set(0.6, 0.6, 1.4);
  boom.rotation.x = -0.55;
  boom.add(staticMesh([{ geo: B(0.4, 0.5, 3.6), color: EXC_Y, x: 0, y: 0, z: 1.8 }]));

  const stick = new THREE.Group();
  stick.position.set(0, 0, 3.6);
  stick.rotation.x = 1.15;
  stick.add(staticMesh([{ geo: B(0.32, 0.42, 2.4), color: EXC_DK, x: 0, y: 0, z: 1.2 }]));

  const bucket = new THREE.Group();
  bucket.position.set(0, 0, 2.4);
  bucket.rotation.x = 0.7;
  bucket.add(staticMesh([
    { geo: B(0.95, 0.6, 0.5), color: EXC_DK, x: 0, y: -0.2, z: 0.3 },
    { geo: B(0.95, 0.12, 0.6), color: EXC_DK, x: 0, y: -0.5, z: 0.55, rx: 0.6 },
    { geo: B(0.9, 0.18, 0.18), color: 0x6a5a2a, x: 0, y: -0.72, z: 0.78 },   // teeth bar
  ]));
  // a clump of dirt that shows in the bucket after a scoop (toggled by the operator)
  const load = staticMesh([{ geo: B(0.8, 0.4, 0.5), color: SPOIL, x: 0, y: -0.25, z: 0.35 }], false);
  load.visible = false;
  bucket.add(load);

  stick.add(bucket); boom.add(stick); house.add(boom); root.add(house);

  root.userData = {
    kind: 'excavator', name: 'the excavator', operated: false,
    house, boom, stick, bucket, load, cab: house, cabSeat: [-0.7, 0.5, 0.6],
    rest: { boom: -0.55, stick: 1.15, bucket: 0.7 },
  };
  return root;
}

// =============================================================================
// THE CRANE — a crawler crane: slewing house + luffing lattice boom + a girder load
// =============================================================================
const CR = { boomLen: 13, shoulderY: 2.6, shoulderZ: 1.4 };

function buildCrane() {
  const root = new THREE.Group();

  // undercarriage
  root.add(staticMesh([
    { geo: B(1.2, 0.9, 5.2), color: TRACK_RUBBER, x: -1.6, y: 0.45, z: 0 },
    { geo: B(1.2, 0.9, 5.2), color: TRACK_RUBBER, x: 1.6, y: 0.45, z: 0 },
    { geo: B(3.2, 0.6, 3.6), color: CRANE_DK, x: 0, y: 1.1, z: 0 },
  ]));

  // slewing house (cab + counterweight + winch) — A/D rotates this
  const slew = new THREE.Group();
  slew.position.set(0, 1.5, 0);
  slew.add(staticMesh([
    { geo: B(2.8, 1.6, 3.2), color: CRANE_C, x: 0, y: 0.8, z: -0.8 },        // machinery house
    { geo: B(2.9, 1.0, 1.1), color: CRANE_DK, x: 0, y: 0.5, z: -2.3 },       // counterweight
    { geo: B(1.3, 1.5, 1.5), color: CRANE_C, x: -0.8, y: 0.75, z: 1.1 },     // operator cab
    { geo: B(1.15, 1.0, 0.08), color: CABGLASS, x: -0.8, y: 0.95, z: 1.86 }, // windscreen
    { geo: CYL(0.4, 0.4, 1.4, 10), color: METAL, x: 0.6, y: 0.7, z: 0.4, rz: Math.PI / 2 }, // winch drum
  ]));

  // luffing lattice boom (raises/lowers about x at the shoulder)
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, CR.shoulderY - 1.5, CR.shoulderZ);   // local to slew
  boomPivot.rotation.x = -0.95;                                  // up & forward
  const lattice = [];
  const L = CR.boomLen;
  for (const sx of [-0.45, 0.45]) {
    lattice.push({ geo: B(0.1, 0.1, L), color: LATTICE, x: sx, y: 0.45, z: L / 2 });
    lattice.push({ geo: B(0.1, 0.1, L), color: LATTICE, x: sx, y: -0.45, z: L / 2 });
  }
  for (let z = 0.6; z < L; z += 1.3) {        // zig-zag web + ladder rungs
    lattice.push({ geo: B(1.0, 0.07, 0.07), color: LATTICE, x: 0, y: 0.45, z });
    lattice.push({ geo: B(1.0, 0.07, 0.07), color: LATTICE, x: 0, y: -0.45, z });
    lattice.push({ geo: B(0.07, 0.9, 0.9), color: LATTICE, x: 0.45, y: 0, z, rx: 0.6 });
    lattice.push({ geo: B(0.07, 0.9, 0.9), color: LATTICE, x: -0.45, y: 0, z, rx: -0.6 });
  }
  lattice.push({ geo: B(0.7, 0.4, 0.5), color: METAL, x: 0, y: 0, z: L });        // boom-tip sheave block
  boomPivot.add(staticMesh(lattice));
  slew.add(boomPivot);

  // hook block + cable + a steel girder slung beneath — these hang from the SLEW
  // group (not the boom) so the rope always stays vertical as the boom luffs.
  const cable = new THREE.Mesh(B(0.06, 1, 0.06), new THREE.MeshLambertMaterial({ color: 0x20242a }));
  const hook = new THREE.Group();
  hook.add(staticMesh([
    { geo: B(0.5, 0.5, 0.5), color: 0x2a2e34, x: 0, y: 0, z: 0 },
    { geo: CYL(0.16, 0.16, 0.5, 8), color: 0xb8b08a, x: 0, y: -0.4, z: 0 },
  ]));
  const load = new THREE.Group();          // an I-beam girder on slings
  load.add(staticMesh([
    { geo: B(0.5, 0.12, 6), color: STEEL, x: 0, y: 0.3, z: 0 },           // I-beam top flange
    { geo: B(0.12, 0.7, 6), color: STEEL_DK, x: 0, y: -0.05, z: 0 },      // web
    { geo: B(0.5, 0.12, 6), color: STEEL, x: 0, y: -0.4, z: 0 },          // bottom flange
    { geo: B(0.05, 0.7, 0.05), color: 0x111317, x: -1.6, y: 0.6, z: 0 },  // slings
    { geo: B(0.05, 0.7, 0.05), color: 0x111317, x: 1.6, y: 0.6, z: 0 },
  ]));
  slew.add(cable); slew.add(hook); hook.add(load);
  load.position.set(0, -1.4, 0);

  root.add(slew);
  root.userData = {
    kind: 'crane', name: 'the crawler crane', operated: false,
    slew, boomPivot, cable, hook, load,
    boomA: 0.95,        // luff angle from vertical-ish (see updatePose)
    hookDrop: 6.0,      // metres of cable paid out
    carrying: true,
    cab: slew, cabSeat: [-0.8, 1.5, 1.1],
  };
  updateCranePose(root.userData);
  return root;
}

// position the crane's cable/hook/girder from the current luff & hoist state
function updateCranePose(u) {
  // boom tip in slew-space (boom swings in the y–z plane, forward = +z)
  const a = u.boomA;                       // angle above horizontal
  const baseY = CR.shoulderY - 1.5;
  const tipZ = CR.shoulderZ + Math.cos(a) * CR.boomLen;
  const tipY = baseY + Math.sin(a) * CR.boomLen;
  u.boomPivot.rotation.x = -a;             // keep the visible boom aimed at the tip
  const drop = clamp(u.hookDrop, 0.6, tipY - 0.2);
  u.cable.scale.y = drop;
  u.cable.position.set(0, tipY - drop / 2, tipZ);
  u.hook.position.set(0, tipY - drop, tipZ);
  if (u.carrying) { u.load.position.set(0, -1.4, 0); }
}

// =============================================================================
export function buildConstruction(scene) {
  buildGround(scene);
  const depot = buildDepotFrame(scene);
  const pit = buildPit(scene);
  buildDressing(scene, pit);
  buildFence(scene);

  // the excavator works at the east edge of the pit, digging toward it
  const exc = buildExcavator();
  exc.position.set(pit.x + pit.HX + 1.6, BASE, pit.z);
  exc.rotation.y = -Math.PI / 2;            // boom (+z) points west, into the pit
  scene.add(exc);

  // the crane stands between the pit and the depot, girder slung over the slab
  const crane = buildCrane();
  crane.position.set(CX - 2, BASE, CZ - 13);
  crane.rotation.y = Math.PI;               // boom (+z) points south, over the site
  scene.add(crane);

  addBlocker(exc.position.x, exc.position.z, 0, 2.4, 2.6, BASE + 3);
  addBlocker(crane.position.x, crane.position.z, 0, 2.8, 3.0, BASE + 3);

  const machines = [
    { group: exc, kind: 'excavator', name: 'the excavator', x: exc.position.x, z: exc.position.z },
    { group: crane, kind: 'crane', name: 'the crawler crane', x: crane.position.x, z: crane.position.z },
  ];

  // idle "demo" motion: whichever machine isn't being operated keeps working
  let t = 0;
  function update(dt) {
    t += dt;
    const eu = exc.userData;
    if (!eu.operated) {
      const c = (Math.sin(t * 0.6) + 1) / 2;            // 0..1 dig cycle
      eu.house.rotation.y = Math.sin(t * 0.25) * 0.5;
      eu.boom.rotation.x = lerp(-0.7, -0.35, c);
      eu.stick.rotation.x = lerp(0.7, 1.35, c);
      eu.bucket.rotation.x = lerp(0.2, 1.0, c);
      eu.load.visible = c > 0.7;                         // scoops up a load near the top
    }
    const cu = crane.userData;
    if (!cu.operated) {
      cu.slew.rotation.y = Math.sin(t * 0.18) * 0.7;
      cu.hookDrop = 5.5 + Math.sin(t * 0.5) * 1.2;       // gentle bob
      updateCranePose(cu);
      cu.load.rotation.y = Math.sin(t * 0.4) * 0.08;     // a little sway
    }
  }

  return {
    update,
    machines,
    places: [
      { name: '🏗 Rio Verde Depot Site', x: CX + 4, z: CZ + 24, kind: 'town' },
    ],
    createOperator: (ctx) => createOperator(ctx, machines),
  };
}

// =============================================================================
// THE OPERATOR — climb into either machine and run it (mode === 'operate')
// =============================================================================
function createOperator(ctx, machines) {
  const { scene, player, camera, setMode, toast, keys } = ctx;

  const g = {
    active: false, machine: null, kind: null, u: null,
    camPos: new THREE.Vector3(), camInit: false,
  };
  const _desired = new THREE.Vector3(), _look = new THREE.Vector3(), _wp = new THREE.Vector3();

  function seatPlayer(u) {
    const [sx, sy, sz] = u.cabSeat;
    u.cab.add(player.group);
    player.group.position.set(sx, sy, sz);
    player.group.rotation.set(0, 0, 0);
    player.group.visible = true;
    if (player.legL) { player.legL.rotation.x = -1.4; player.legR.rotation.x = -1.4; }
    if (player.armL) { player.armL.rotation.x = -1.0; player.armR.rotation.x = -1.0; }
    player.vel && player.vel.set(0, 0, 0);
  }
  function unseatPlayer(u) {
    if (player.group.parent === u.cab) u.cab.remove(player.group);
    scene.add(player.group);
    player.group.visible = true;
    if (player.legL) { player.legL.rotation.x = 0; player.legR.rotation.x = 0; }
    if (player.armL) { player.armL.rotation.x = 0; player.armR.rotation.x = 0; }
  }

  function start(machine) {
    g.active = true;
    g.machine = machine; g.kind = machine.kind; g.u = machine.group.userData;
    g.u.operated = true;
    g.camInit = false;
    setMode('operate');
    seatPlayer(g.u);
    if (g.kind === 'excavator') {
      toast('🚜 In the EXCAVATOR! A/D slew · W/S boom · ↑/↓ dipper · ←/→ bucket · Space scoop/dump · E hop out', 7000);
    } else {
      toast('🏗 In the CRANE! A/D slew · ↑/↓ raise/lower boom · W/S hoist the hook · Space drop/grab the girder · E hop out', 7000);
    }
  }

  function exit() {
    if (!g.active) return;
    const u = g.u, group = g.machine.group;
    unseatPlayer(u);
    u.operated = false;
    g.active = false;
    // step the player down beside the machine
    player.spawn(group.position.x + 3.5, group.position.z + 3.5);
    player.vel && player.vel.set(0, 0, 0);
    setMode('walk');
    toast('🦺 Back on the ground — nice work!', 3000);
    g.machine = null; g.u = null;
  }

  // ---- per-frame controls -------------------------------------------------
  function update(dt) {
    if (!g.active) return;
    dt = Math.min(dt, 0.05);
    const u = g.u;

    if (g.kind === 'excavator') {
      if (keys.has('KeyA')) u.house.rotation.y += 0.9 * dt;
      if (keys.has('KeyD')) u.house.rotation.y -= 0.9 * dt;
      if (keys.has('KeyW')) u.boom.rotation.x = clamp(u.boom.rotation.x - 0.7 * dt, -0.95, -0.1);
      if (keys.has('KeyS')) u.boom.rotation.x = clamp(u.boom.rotation.x + 0.7 * dt, -0.95, -0.1);
      if (keys.has('ArrowUp')) u.stick.rotation.x = clamp(u.stick.rotation.x - 1.0 * dt, 0.2, 1.6);
      if (keys.has('ArrowDown')) u.stick.rotation.x = clamp(u.stick.rotation.x + 1.0 * dt, 0.2, 1.6);
      if (keys.has('ArrowLeft')) u.bucket.rotation.x = clamp(u.bucket.rotation.x + 1.1 * dt, 0.0, 1.5);
      if (keys.has('ArrowRight')) u.bucket.rotation.x = clamp(u.bucket.rotation.x - 1.1 * dt, 0.0, 1.5);
    } else { // crane
      if (keys.has('KeyA')) u.slew.rotation.y += 0.6 * dt;
      if (keys.has('KeyD')) u.slew.rotation.y -= 0.6 * dt;
      if (keys.has('ArrowUp')) u.boomA = clamp(u.boomA + 0.5 * dt, 0.55, 1.3);
      if (keys.has('ArrowDown')) u.boomA = clamp(u.boomA - 0.5 * dt, 0.55, 1.3);
      if (keys.has('KeyW')) u.hookDrop = clamp(u.hookDrop - 3.0 * dt, 0.6, 11);
      if (keys.has('KeyS')) u.hookDrop = clamp(u.hookDrop + 3.0 * dt, 0.6, 11);
      updateCranePose(u);
    }
  }

  function updateCamera(dt, focusOut) {
    const group = g.machine.group;
    const h = group.rotation.y + (g.kind === 'excavator' ? g.u.house.rotation.y : g.u.slew.rotation.y);
    const back = g.kind === 'crane' ? 16 : 11, high = g.kind === 'crane' ? 10 : 6.5, ahead = 5;
    const fx = Math.sin(h), fz = Math.cos(h);
    _desired.set(group.position.x - fx * back, BASE + high, group.position.z - fz * back);
    if (!g.camInit) { g.camPos.copy(_desired); g.camInit = true; }
    g.camPos.lerp(_desired, Math.min(1, dt * 3.5));
    camera.position.copy(g.camPos);
    _look.set(group.position.x + fx * ahead, BASE + (g.kind === 'crane' ? 4 : 2.4), group.position.z + fz * ahead);
    camera.lookAt(_look);
    if (focusOut) focusOut.set(group.position.x, BASE, group.position.z);
  }

  function onKeyDown(code) {
    if (!g.active) return;
    if (code === 'Escape' || code === 'KeyE') { exit(); return; }
    if (code === 'Space' && g.kind === 'excavator') {
      const u = g.u;
      u.load.visible = !u.load.visible;     // scoop up a bucket of dirt / dump it out
      toast(u.load.visible ? '⛏ Scooped a bucket of dirt!' : '🪣 Dumped the load!', 2200);
      return;
    }
    if (code === 'Space' && g.kind === 'crane') {
      const u = g.u;
      if (u.carrying) {                 // set the girder down where it hangs
        scene.attach(u.load);
        u.carrying = false;
        toast('🪝 Girder released — slew & hoist to pick another, or line this one up!', 3500);
      } else {                          // grab a fresh girder back onto the hook
        u.hook.attach(u.load);
        u.load.position.set(0, -1.4, 0);
        u.load.rotation.set(0, 0, 0);
        u.carrying = true;
        toast('🪝 Hooked on — lift away!', 2500);
      }
    }
  }

  function state() {
    const prompt = g.kind === 'excavator'
      ? '🚜 EXCAVATOR · A/D slew · W/S boom · ↑/↓ dipper · ←/→ bucket · Space scoop · E hop out'
      : '🏗 CRANE · A/D slew · ↑/↓ boom · W/S hoist · Space drop/grab girder · E hop out';
    return { title: g.kind === 'excavator' ? '🚜 Excavator' : '🏗 Crane', speedMph: 0, braking: false, prompt };
  }

  return { start, exit, update, updateCamera, onKeyDown, state, get active() { return g.active; } };
}
