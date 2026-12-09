// galveston.js — Galveston Island: the sandy barrier island at the south end of
// the Houston–Galveston rail loop. The island runs east–west; Galveston Bay lies
// to the NORTH (SITES.galvbay, waterY -0.8) and the open Gulf to the SOUTH
// (SITES.galvgulf, waterY -1.0). Four attractions, each a few merged meshes on
// shared PART_MAT (chunky flat-shaded look), plus a handful of animated groups:
//   1. Pleasure Pier — an amusement pier on tall pilings reaching south over the
//      Gulf, carrying a roller coaster, a Ferris wheel, a carousel and stalls.
//   2. Beach & seawall — a long concrete seawall with a walkable promenade,
//      sandy beach below, palm trees, umbrellas and towels along the Gulf shore.
//   3. The Strand — a row of Victorian iron-front buildings on the bay side with
//      two tall sailing ships docked at the wharf.
//   4. Cruise terminal — a modern terminal and long dock with one giant cruise
//      ship on the bay.
// Rail clearance: the loop runs east–west around z 1900–1948 and a trolley loop
// circles town around (2600–2900, 1900–2008); every building keeps ≥ 12 m clear.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp, lerp } from './util.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { SITES } from './route.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);

// water surfaces (the planes themselves live in river.js); we only reference Y
const BAY_Y = SITES.galvbay.waterY;   // -0.8
const GULF_Y = SITES.galvgulf.waterY; // -1.0

// palette
const PIER_DECK = 0xcaa06a, PIER_DECK_D = 0x9a7444, PILE = 0x6e5340;
const PALE = 0xf2efe6, SEAWALL = 0xcfc7b4, SEAWALL_D = 0xb4ab96;

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// =============================================================================
// 1. PLEASURE PIER — amusement pier on pilings south over the Gulf
//    deck x 2980..3080, z 1980 (shore) .. 2120 (over galvgulf), top at DECK
// =============================================================================
const DECK = 4.2; // pier deck world-Y (well above GULF_Y -1.0)
const PIER = { x0: 2980, x1: 3080, z0: 1980, z1: 2120 };

function buildPierDeck(scene) {
  const parts = [];
  const cx = (PIER.x0 + PIER.x1) / 2;          // 3030
  const cz = (PIER.z0 + PIER.z1) / 2;          // 2050
  const w = PIER.x1 - PIER.x0;                 // 100
  const len = PIER.z1 - PIER.z0;               // 140
  // main deck slab
  parts.push({ geo: B(w, 0.5, len), color: PIER_DECK, x: cx, y: DECK - 0.25, z: cz });
  // plank seams across the deck
  for (let z = PIER.z0 + 4; z <= PIER.z1 - 4; z += 6) {
    parts.push({ geo: B(w, 0.06, 0.22), color: PIER_DECK_D, x: cx, y: DECK + 0.02, z });
  }
  // edge trim beams
  parts.push({ geo: B(0.6, 0.6, len), color: PIER_DECK_D, x: PIER.x0 + 0.3, y: DECK - 0.3, z: cz });
  parts.push({ geo: B(0.6, 0.6, len), color: PIER_DECK_D, x: PIER.x1 - 0.3, y: DECK - 0.3, z: cz });
  parts.push({ geo: B(w, 0.6, 0.6), color: PIER_DECK_D, x: cx, y: DECK - 0.3, z: PIER.z1 - 0.3 });
  // pilings driven down into the Gulf on a grid; each runs from below the water
  // surface up to the deck underside
  for (let x = PIER.x0 + 6; x <= PIER.x1 - 6; x += 14) {
    for (let z = PIER.z0 + 6; z <= PIER.z1 - 4; z += 14) {
      const bottom = GULF_Y - 3.0;             // sunk well below the surface
      const top = DECK - 0.5;
      const h = top - bottom;
      parts.push({ geo: CYL(0.5, 0.62, h, 7), color: PILE, x, y: bottom + h / 2, z });
    }
  }
  // cross-bracing rails between the outer pilings (suggested, cheap)
  for (const x of [PIER.x0 + 6, PIER.x1 - 6]) {
    parts.push({ geo: B(0.3, 0.3, len - 12), color: PILE, x, y: 0.4, z: cz });
  }
  // a ramp/causeway connecting the shore (z 1980) back toward the island deck,
  // and railings along both long edges with a gap at the shore entrance
  const railColor = 0x5e6b74;
  for (const x of [PIER.x0 + 0.5, PIER.x1 - 0.5]) {
    for (let z = PIER.z0 + 2; z <= PIER.z1 - 2; z += 4) {
      parts.push({ geo: B(0.14, 1.1, 0.14), color: railColor, x, y: DECK + 0.55, z });
    }
    parts.push({ geo: B(0.12, 0.12, len - 4), color: railColor, x, y: DECK + 1.06, z: cz });
  }
  // back (seaward) rail
  for (let x = PIER.x0 + 2; x <= PIER.x1 - 2; x += 4) {
    parts.push({ geo: B(0.14, 1.1, 0.14), color: railColor, x, y: DECK + 0.55, z: PIER.z1 - 0.5 });
  }
  parts.push({ geo: B(w - 4, 0.12, 0.12), color: railColor, x: cx, y: DECK + 1.06, z: PIER.z1 - 0.5 });
  // colorful entrance arch at the shore end
  for (const x of [PIER.x0 + 8, PIER.x1 - 8]) {
    parts.push({ geo: B(1.0, 5.0, 1.0), color: 0xe23b4e, x, y: DECK + 2.5, z: PIER.z0 + 2 });
  }
  parts.push({ geo: B(w - 12, 1.2, 1.0), color: 0xffd23b, x: cx, y: DECK + 5.4, z: PIER.z0 + 2 });
  parts.push({ geo: B(w - 12, 1.0, 0.2), color: 0x2c8fc4, x: cx, y: DECK + 5.4, z: PIER.z0 + 1.4 });

  scene.add(staticMesh(parts));
  // walkable deck (player can stroll the whole pier)
  addWalkable(cx, cz, 0, w / 2 - 1, len / 2 - 1, DECK);
}

// little stalls dotted along the pier deck
function buildPierStalls(scene) {
  const parts = [];
  const stalls = [
    { x: 2992, z: 2000, body: 0x4ab3c9, roof: 0xe84a3c },
    { x: 3068, z: 2002, body: 0xffb73b, roof: 0x2c8fc4 },
    { x: 2992, z: 2104, body: 0x7bc950, roof: 0xf6f3ea },
  ];
  for (const s of stalls) {
    parts.push({ geo: B(3.0, 2.4, 2.6), color: s.body, x: s.x, y: DECK + 1.2, z: s.z });
    parts.push({ geo: B(3.4, 0.16, 3.0), color: PALE, x: s.x, y: DECK + 2.5, z: s.z });
    // striped awning sloping toward the aisle
    for (let i = 0; i < 5; i++) {
      parts.push({
        geo: B(0.55, 0.06, 2.6), color: i % 2 ? 0xf6f3ea : s.roof,
        x: s.x - 1.5 - 0.55 + i * 0.55, y: DECK + 2.0, z: s.z, rz: 0,
      });
    }
    parts.push({ geo: B(0.4, 0.12, 2.0), color: PIER_DECK_D, x: s.x - 1.7, y: DECK + 1.0, z: s.z }); // counter
    addBlocker(s.x, s.z, 0, 1.6, 1.4, DECK + 2.6);
  }
  scene.add(staticMesh(parts));
}

// roller coaster: a chunky track loop with two hills and a vertical loop, on a
// forest of support columns. Returns the train (its own mesh) so update() can
// creep it along a parametric path.
function buildCoaster(scene) {
  const cx = 3030, cz = 2060;          // center of the coaster footprint
  const baseY = DECK;
  const parts = [];

  // ---- support columns under the track on a grid ----
  const colColor = 0x355863;
  for (let dx = -16; dx <= 16; dx += 8) {
    for (let dz = -18; dz <= 18; dz += 9) {
      const h = 5.5 + 2.5 * Math.cos(dx * 0.1) + 1.5 * Math.sin(dz * 0.15);
      parts.push({ geo: B(0.4, h, 0.4), color: colColor, x: cx + dx, y: baseY + h / 2, z: cz + dz });
    }
  }

  // ---- the track: a closed loop of short rail segments. We sample a path
  // function and lay box "rails" + cross ties between consecutive points. ----
  const RAIL = 0xffd23b, TIE = 0xe23b4e;
  const N = 72;
  const pathPt = (t) => {
    // t in [0,1). An oval in plan, with two hills (height bumps) and one
    // pronounced loop bump on the back straight.
    const a = t * Math.PI * 2;
    const rx = 17, rz = 19;
    const x = cx + Math.cos(a) * rx;
    const z = cz + Math.sin(a) * rz;
    // hills: two cosine humps around the oval
    let y = baseY + 4.5 + 3.2 * Math.cos(a * 2);
    // a tall loop centered on the front straight (a ~ -PI/2, i.e. t ~ 0.75)
    const loopPhase = (t - 0.75);
    const bump = clamp(Math.exp(-Math.pow(loopPhase * 9, 2)), 0, 1);
    y += 7.5 * bump;
    return new THREE.Vector3(x, y, z);
  };
  let prev = pathPt(0);
  for (let i = 1; i <= N; i++) {
    const cur = pathPt(i / N);
    const mid = prev.clone().add(cur).multiplyScalar(0.5);
    const seg = cur.clone().sub(prev);
    const segLen = seg.length();
    const yaw = Math.atan2(seg.x, seg.z);
    const pitch = -Math.atan2(seg.y, Math.hypot(seg.x, seg.z));
    // two parallel rails offset left/right of travel
    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(0.55);
    parts.push({ geo: B(0.14, 0.14, segLen + 0.1), color: RAIL, x: mid.x + side.x, y: mid.y, z: mid.z + side.z, ry: yaw, rx: pitch });
    parts.push({ geo: B(0.14, 0.14, segLen + 0.1), color: RAIL, x: mid.x - side.x, y: mid.y, z: mid.z - side.z, ry: yaw, rx: pitch });
    // a cross tie every other segment
    if (i % 2 === 0) {
      parts.push({ geo: B(1.3, 0.12, 0.18), color: TIE, x: mid.x, y: mid.y - 0.12, z: mid.z, ry: yaw, rx: pitch });
    }
    prev = cur;
  }
  scene.add(staticMesh(parts));
  addBlocker(cx, cz, 0, 19, 21, baseY + 12);

  // ---- the coaster train: 4 little cars, each its own merged geo on one mesh,
  // parented to a group we slide along the path ----
  const carColors = [0xe23b4e, 0xffd23b, 0x2c8fc4, 0x7bc950];
  const train = new THREE.Group();
  const cars = [];
  for (let c = 0; c < 4; c++) {
    const carParts = [
      { geo: B(1.1, 0.6, 1.8), color: carColors[c], y: 0.4 },
      { geo: B(1.16, 0.4, 1.2), color: 0x2c2c30, y: 0.2 },            // dark sill
      { geo: B(0.9, 0.5, 0.5), color: carColors[c], y: 0.9, z: -0.4 }, // seat back
      { geo: CYL(0.18, 0.18, 1.3, 8), color: 0x1a1a1d, y: 0.05, rz: Math.PI / 2, z: 0.6 },
      { geo: CYL(0.18, 0.18, 1.3, 8), color: 0x1a1a1d, y: 0.05, rz: Math.PI / 2, z: -0.6 },
    ];
    const car = new THREE.Mesh(mergeParts(carParts), PART_MAT);
    car.castShadow = true;
    car.rotation.order = 'YXZ';
    train.add(car);
    cars.push(car);
  }
  scene.add(train);
  return { cars, pathPt };
}

// Ferris wheel standing on the pier deck — rim + spokes + gondolas spin as a
// group around the hub axis (axle along Z, wheel faces the shore)
function buildPierFerris(scene) {
  const x = 3060, z = 2095, baseY = DECK;
  const HUBH = 11, R = 9;
  // static support: A-frame legs + skids
  const supParts = [
    { geo: B(0.5, 13.5, 0.5), color: 0x355863, x: x + 1.6, y: baseY + 6.0, z: z + 2.6, rx: -0.4 },
    { geo: B(0.5, 13.5, 0.5), color: 0x355863, x: x - 1.6, y: baseY + 6.0, z: z + 2.6, rx: -0.4 },
    { geo: B(0.5, 13.5, 0.5), color: 0x355863, x: x + 1.6, y: baseY + 6.0, z: z - 2.6, rx: 0.4 },
    { geo: B(0.5, 13.5, 0.5), color: 0x355863, x: x - 1.6, y: baseY + 6.0, z: z - 2.6, rx: 0.4 },
    { geo: B(3.8, 0.4, 0.4), color: 0x2c2c30, x, y: baseY + 0.2, z: z + 2.6 },
    { geo: B(3.8, 0.4, 0.4), color: 0x2c2c30, x, y: baseY + 0.2, z: z - 2.6 },
    { geo: CYL(0.55, 0.55, 4.0, 10), color: 0x9aa0a8, x, y: baseY + HUBH, z, rx: Math.PI / 2 }, // hub axle
  ];
  scene.add(staticMesh(supParts));
  addBlocker(x, z, 0, 2.5, 3.0, baseY + HUBH + R);

  // spinning wheel group (centered on the hub)
  const cols = [0xe23b4e, 0xffb73b, 0xffd23b, 0x7bc950, 0x2c8fc4, 0x9b6fc9, 0xe88aa0, 0x4ab3c9];
  const wheelParts = [
    { geo: new THREE.TorusGeometry(R, 0.28, 6, 18), color: 0xf2efe6 },
    { geo: new THREE.TorusGeometry(R * 0.55, 0.2, 6, 16), color: 0xf2efe6 },
  ];
  const NS = 8;
  for (let k = 0; k < NS; k++) {
    const a = (k * Math.PI * 2) / NS;
    // spoke from hub to rim
    wheelParts.push({ geo: B(0.12, R * 2, 0.12), color: 0xe6e0d2, rz: a });
    // gondola hanging at the rim
    const gx = Math.cos(a) * R, gy = Math.sin(a) * R;
    wheelParts.push({ geo: B(1.3, 1.1, 1.5), color: cols[k % cols.length], x: gx, y: gy - 0.9 });
    wheelParts.push({ geo: B(1.45, 0.12, 1.65), color: PALE, x: gx, y: gy - 0.35 });
  }
  const wheel = new THREE.Mesh(mergeParts(wheelParts), PART_MAT);
  wheel.castShadow = true;
  wheel.position.set(x, baseY + HUBH, z);
  // face the wheel toward the shore: rotate so the torus (XY plane) stands up
  // with its axis along Z — TorusGeometry already lies in XY, axis +Z, perfect.
  scene.add(wheel);
  return wheel;
}

// carousel on the pier — a striped canopy on a turning platform with horses;
// the platform + horses spin, the canopy/pole stay still
function buildCarousel(scene) {
  const x = 3000, z = 2095, baseY = DECK;
  const R = 4.2;
  // static: center pole + conical canopy
  const stat = [
    { geo: CYL(0.4, 0.4, 5.5, 10), color: 0xe6e0d2, x, y: baseY + 2.75, z },
  ];
  // striped canopy (alternating cone wedges approximated by a segmented cone +
  // colored band underneath)
  stat.push({ geo: new THREE.ConeGeometry(R + 0.8, 2.2, 16), color: 0xe23b4e, x, y: baseY + 6.4, z });
  stat.push({ geo: CYL(R + 0.8, R + 0.8, 0.4, 16), color: 0xffd23b, x, y: baseY + 5.3, z });
  stat.push({ geo: new THREE.SphereGeometry(0.45, 8, 6), color: 0xffd23b, x, y: baseY + 7.6, z });
  scene.add(staticMesh(stat));
  addBlocker(x, z, 0, R + 0.5, R + 0.5, baseY + 6);

  // spinning platform + horses
  const spin = [
    { geo: CYL(R, R, 0.4, 16), color: 0xf6f3ea, y: 0.2 },
    { geo: CYL(R, R, 0.2, 16), color: 0x2c8fc4, y: 0.0 },
  ];
  const horseCols = [0xf4f4ef, 0xe88aa0, 0xffd23b, 0x9fd8f0, 0xc9a86a, 0x7bc950];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI * 2) / 6;
    const hx = Math.cos(a) * (R - 1.0), hz = Math.sin(a) * (R - 1.0);
    const c = horseCols[k];
    // brass pole
    spin.push({ geo: CYL(0.06, 0.06, 3.2, 6), color: 0xd9b24a, x: hx, y: 1.8, z: hz });
    // chunky horse body + head + legs
    spin.push({ geo: B(0.5, 0.55, 1.4), color: c, x: hx, y: 1.5, z: hz });
    spin.push({ geo: B(0.4, 0.7, 0.4), color: c, x: hx, y: 1.95, z: hz + 0.6 });
    spin.push({ geo: B(0.35, 0.45, 0.35), color: c, x: hx, y: 2.3, z: hz + 0.75 });
    for (const [lx, lz] of [[-0.16, 0.5], [0.16, 0.5], [-0.16, -0.5], [0.16, -0.5]]) {
      spin.push({ geo: B(0.12, 0.6, 0.12), color: c, x: hx + lx, y: 1.05, z: hz + lz });
    }
  }
  const platform = new THREE.Mesh(mergeParts(spin), PART_MAT);
  platform.castShadow = true;
  platform.position.set(x, baseY + 0.2, z);
  scene.add(platform);
  return platform;
}

// =============================================================================
// 2. BEACH & SEAWALL — along the island's south (Gulf) shore
//    seawall z ≈ 1972, beach below it down to the Gulf, x 2520..3120
// =============================================================================
function buildSeawall(scene) {
  const parts = [];
  const zWall = 1972;                 // seawall centerline
  const x0 = 2520, x1 = 3120;
  const wLen = x1 - x0;               // 600
  const wcx = (x0 + x1) / 2;          // 2820
  // the seawall: a low concrete wall whose TOP is a flat walkable promenade.
  // The promenade top sits at a fixed world Y (above the beach, below the town).
  const TOP = 2.6;
  // wall body — front face drops toward the beach (south), back is against town
  parts.push({ geo: B(wLen, TOP + 4.0, 3.2), color: SEAWALL, x: wcx, y: TOP - (TOP + 4.0) / 2, z: zWall });
  // promenade cap
  parts.push({ geo: B(wLen, 0.4, 4.4), color: SEAWALL_D, x: wcx, y: TOP - 0.2, z: zWall });
  // expansion-joint grooves along the cap
  for (let x = x0 + 12; x <= x1 - 12; x += 24) {
    parts.push({ geo: B(0.16, 0.42, 4.4), color: SEAWALL, x, y: TOP - 0.18, z: zWall });
  }
  // a railing along the seaward edge of the promenade
  // (a gap 6 m wide at x 2632, where the airport ferry's pier leaves the promenade: airisland.js)
  const GAP = 2632;
  for (let x = x0 + 3; x <= x1 - 3; x += 5) {
    if (Math.abs(x - GAP) < 3.2) continue;
    parts.push({ geo: B(0.14, 1.0, 0.14), color: 0xe6e0d2, x, y: TOP + 0.5, z: zWall + 2.0 });
  }
  for (const [a, b] of [[x0 + 3, GAP - 3.2], [GAP + 3.2, x1 - 3]]) parts.push({ geo: B(b - a, 0.12, 0.12), color: 0xe6e0d2, x: (a + b) / 2, y: TOP + 0.98, z: zWall + 2.0 });
  for (const sx of [-3.2, 3.2]) parts.push({ geo: B(0.14, 1.0, 0.14), color: 0xe6e0d2, x: GAP + sx, y: TOP + 0.5, z: zWall + 2.0 });
  // a couple of stairways down the front face to the beach (cosmetic steps)
  for (const sx of [2650, 2980]) {
    for (let i = 0; i < 6; i++) {
      parts.push({ geo: B(4.0, 0.3, 0.6), color: SEAWALL_D, x: sx, y: TOP - 0.4 - i * 0.4, z: zWall + 2.4 + i * 0.5 });
    }
  }
  scene.add(staticMesh(parts));
  // walkable promenade on top of the seawall
  addWalkable(wcx, zWall, 0, wLen / 2 - 2, 2.0, TOP);
  addBlocker(wcx, zWall - 0.6, 0, wLen / 2, 1.5, TOP - 0.2); // the wall itself blocks
}

// curved palm: a tilted segmented trunk topped with a burst of frond cones
function palm(parts, x, z, rng) {
  const g = heightAt(x, z);
  const lean = (rng() - 0.5) * 0.5;
  const dir = rng() * Math.PI * 2;
  const lx = Math.cos(dir), lz = Math.sin(dir);
  let py = g, px = x, pz = z;
  const segs = 5;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const seg = 1.4;
    const tilt = lean * t;
    const cy = py + Math.cos(tilt) * seg / 2;
    const cxp = px + lx * Math.sin(tilt) * seg / 2;
    const czp = pz + lz * Math.sin(tilt) * seg / 2;
    parts.push({
      geo: CYL(0.18 - t * 0.06, 0.24 - t * 0.06, seg, 7), color: 0x9c7b4a,
      x: cxp, y: cy, z: czp, rx: -lz * tilt, rz: lx * tilt,
    });
    py = py + Math.cos(tilt) * seg;
    px = px + lx * Math.sin(tilt) * seg;
    pz = pz + lz * Math.sin(tilt) * seg;
  }
  // crown: a burst of frond cones radiating out and down
  for (let k = 0; k < 7; k++) {
    const a = (k * Math.PI * 2) / 7;
    parts.push({
      geo: new THREE.ConeGeometry(0.45, 2.6, 5), color: k % 2 ? 0x3f8a3a : 0x4f9d44,
      x: px + Math.cos(a) * 1.0, y: py + 0.2, z: pz + Math.sin(a) * 1.0,
      rx: Math.PI / 2.4 * Math.sin(a + Math.PI / 2), rz: Math.PI / 2.4 * Math.cos(a) , ry: a,
    });
  }
  // a couple of coconuts
  parts.push({ geo: new THREE.SphereGeometry(0.18, 6, 5), color: 0x5b4632, x: px + 0.2, y: py - 0.1, z: pz });
  parts.push({ geo: new THREE.SphereGeometry(0.18, 6, 5), color: 0x5b4632, x: px - 0.25, y: py - 0.15, z: pz + 0.15 });
}

function buildBeach(scene) {
  const rng = mulberry32(0x6A1E5707);
  const parts = [];

  // pale sand-foam strip along the Gulf shore just south of the seawall —
  // merged white slabs so it stays on PART_MAT
  for (let i = 0; i < 16; i++) {
    const xc = 2540 + i * 38;
    const g = heightAt(xc, 1984);
    parts.push({ geo: B(40, 0.08, 16), color: 0xf5f0e2, x: xc, y: g + 0.05, z: 1984 });
  }

  // palm trees scattered along the shore (off the seawall, on the beach/island)
  const palmSpots = [
    [2560, 1968], [2615, 1966], [2690, 1969], [2745, 1967], [2820, 1968],
    [2900, 1966], [2960, 1968], [3030, 1966], [3095, 1969],
    [2585, 1958], [2710, 1957], [2860, 1967.5], [2995, 1967.5],      // (Dec 2026: the last two moved 10 m south, out of the freight yard and Dock Road)
  ];
  for (const [px, pz] of palmSpots) palm(parts, px, pz, rng);

  // beach umbrellas + towels on the sand below the seawall
  const umbSpots = [
    [2600, 1984, 0xe23b4e], [2680, 1986, 0xffb73b], [2760, 1985, 0x4ab3c9],
    [2860, 1986, 0x7bc950], [2940, 1985, 0x9b6fc9], [3020, 1986, 0xffd23b],
    [3090, 1984, 0xe23b4e],
  ];
  const towelCols = [0xe88aa0, 0x9fd8f0, 0xffd23b, 0x7bc950, 0xf6f3ea];
  for (let i = 0; i < umbSpots.length; i++) {
    const [ux, uz, col] = umbSpots[i];
    const g = heightAt(ux, uz);
    parts.push({ geo: CYL(0.05, 0.05, 2.4, 6), color: PALE, x: ux, y: g + 1.0, z: uz });
    parts.push({
      geo: new THREE.ConeGeometry(1.7, 0.8, 10), color: col,
      x: ux, y: g + 2.3, z: uz, rx: (rng() - 0.5) * 0.3, rz: (rng() - 0.5) * 0.3, ry: rng() * Math.PI,
    });
    parts.push({ geo: new THREE.SphereGeometry(0.09, 6, 5), color: PALE, x: ux, y: g + 2.75, z: uz });
    if (i % 3 !== 2) {
      const tx = ux + 1.8, tz = uz + (rng() - 0.5) * 1.5;
      const tg = heightAt(tx, tz);
      parts.push({ geo: B(1.0, 0.05, 1.9), color: towelCols[i % towelCols.length], x: tx, y: tg + 0.06, z: tz, ry: rng() * Math.PI });
    }
  }

  scene.add(staticMesh(parts));
}

// =============================================================================
// 3. THE STRAND — Victorian iron-front row on the bay side + tall ships
//    buildings around (2620..2860, 1888), wharf + ships on the bay (z ~ 1865)
// =============================================================================
function buildStrand(scene) {
  const parts = [];
  const zFront = 1892;                // building fronts face north (the bay)
  // a row of charming 2–3 story iron-front buildings
  const defs = [
    { x: 2628, w: 22, floors: 3, wall: 0xb2503e, trim: 0xf2ead2 }, // brick red
    { x: 2699, w: 22, floors: 3, wall: 0x6f8f6a, trim: 0xf2ead2 }, // sage green (9 m east of where it was: the trolley skimmed its back corner)
    { x: 2722, w: 20, floors: 2, wall: 0xcf9f5a, trim: 0x7a4b2e }, // ochre
    { x: 2754, w: 24, floors: 3, wall: 0x9c5a4a, trim: 0xe6d9b8 }, // terracotta
    { x: 2791, w: 20, floors: 2, wall: 0xd8c7a0, trim: 0x6f8f6a }, // tan (3 m east of where it was: connector-3 passes its west end)
    { x: 2820, w: 22, floors: 3, wall: 0x7a8fa6, trim: 0xf2ead2 }, // slate blue
    { x: 2852, w: 20, floors: 2, wall: 0xc06a45, trim: 0xe6d9b8 }, // rust
    // (5 Dec 2026: the cream one stood at x 2660, right where the trolley loop turns: the tram ran through it. Moved to the
    //  east end of the row, clear of the loop's other turn.)
    { x: 2875, w: 18, floors: 2, wall: 0xe6d9b8, trim: 0xb2503e }, // cream
  ];
  for (const d of defs) {
    const g = heightAt(d.x, zFront - 6);
    const fh = 3.6;                    // per-floor height
    const H = d.floors * fh;
    const depth = 12;
    const cz = zFront - depth / 2;     // building sits south of the front line
    // body
    parts.push({ geo: B(d.w, H, depth), color: d.wall, x: d.x, y: g + H / 2, z: cz });
    // ground-floor storefront band (dark glass + iron columns)
    parts.push({ geo: B(d.w - 1.0, fh - 1.0, 0.3), color: 0x2c3540, x: d.x, y: g + (fh - 1.0) / 2 + 0.4, z: zFront + 0.05 });
    for (let cxp = d.x - d.w / 2 + 1.2; cxp <= d.x + d.w / 2 - 1.0; cxp += 3.2) {
      parts.push({ geo: B(0.4, fh, 0.45), color: d.trim, x: cxp, y: g + fh / 2, z: zFront + 0.12 });
    }
    // upper-floor windows (tall iron-front windows in rows)
    for (let f = 1; f < d.floors; f++) {
      const wy = g + f * fh + fh / 2;
      for (let cxp = d.x - d.w / 2 + 2.2; cxp <= d.x + d.w / 2 - 1.8; cxp += 3.4) {
        parts.push({ geo: B(1.6, 2.2, 0.25), color: 0x9fc0d8, x: cxp, y: wy, z: zFront + 0.08 });
        parts.push({ geo: B(1.9, 0.3, 0.35), color: d.trim, x: cxp, y: wy + 1.3, z: zFront + 0.12 }); // window cornice
      }
      // floor band / belt course
      parts.push({ geo: B(d.w + 0.3, 0.35, 0.4), color: d.trim, x: d.x, y: g + f * fh, z: zFront + 0.12 });
    }
    // ornate cornice along the top
    parts.push({ geo: B(d.w + 0.6, 0.7, 0.7), color: d.trim, x: d.x, y: g + H + 0.2, z: zFront + 0.1 });
    parts.push({ geo: B(d.w + 0.3, 0.4, 0.5), color: d.wall, x: d.x, y: g + H + 0.7, z: zFront + 0.1 });
    // a colorful fabric awning over the storefront
    const awn = [0xe23b4e, 0x2c8fc4, 0x7bc950, 0xffb73b][Math.abs(d.x) % 4];
    parts.push({ geo: B(d.w - 1.2, 0.16, 2.0), color: awn, x: d.x, y: g + fh + 0.2, z: zFront + 1.0, rx: 0.32 });
    addBlocker(d.x, cz, 0, d.w / 2, depth / 2, g + H);
  }

  // the wharf: a low wooden deck along the bay edge in front of the buildings
  const wcx = 2740, wz = 1880, wLen = 250, wWide = 12;
  let flip = false;
  for (let x = wcx - wLen / 2; x <= wcx + wLen / 2; x += 1.8) {
    parts.push({ geo: B(1.85, 0.22, wWide), color: flip ? 0x8a6038 : 0x7c5631, x, y: 1.15, z: wz });
    flip = !flip;
  }
  // wharf edge bumper + pilings down to the bay
  parts.push({ geo: B(wLen, 0.4, 0.4), color: 0x4a3526, x: wcx, y: 1.35, z: wz - wWide / 2 });
  for (let x = wcx - wLen / 2 + 4; x <= wcx + wLen / 2; x += 10) {
    for (const oz of [-wWide / 2 + 0.5, wWide / 2 - 0.5]) {
      parts.push({ geo: CYL(0.3, 0.36, 4.4, 7), color: 0x55391f, x, y: BAY_Y - 0.6, z: wz + oz });
    }
  }
  // a few bollards
  for (let x = wcx - 90; x <= wcx + 90; x += 30) {
    parts.push({ geo: CYL(0.18, 0.24, 0.7, 8), color: 0x33363b, x, y: 1.6, z: wz - wWide / 2 + 0.4 });
  }
  scene.add(staticMesh(parts));
  addWalkable(wcx, wz, 0, wLen / 2, wWide / 2, 1.26);
}

// a tall sailing ship: dark hull (modeled like river.js but bigger) with masts,
// crossed yardarms and furled white sails. forward = +X here (broadside to dock).
function buildTallShip() {
  const HULL = 0x3a2a1c, HULL_D = 0x241910, TRIM = 0xc9a24a, SAIL = 0xf2efe6;
  const L = 34, Wd = 7;
  const parts = [
    // hull: long box, sunk so waterline sits near local y=0
    { geo: B(L, 5.0, Wd), color: HULL, y: 0.4 },
    { geo: B(L + 0.1, 1.0, Wd + 0.1), color: 0x8a2f23, y: -0.7 },         // boot stripe
    { geo: B(L, 1.0, Wd + 0.2), color: TRIM, y: 2.6 },                    // gold sheer rail
    // raised quarterdeck (stern, -X) and forecastle (bow, +X)
    { geo: B(8, 2.0, Wd - 0.6), color: HULL_D, x: -L / 2 + 4, y: 3.9 },
    { geo: B(5, 1.6, Wd - 1.0), color: HULL_D, x: L / 2 - 3, y: 3.7 },
    // bowsprit jutting forward
    { geo: CYL(0.18, 0.26, 8, 6), color: 0x6e4a2e, x: L / 2 + 3, y: 3.8, rz: Math.PI / 2 - 0.25 },
    // deck planking
    { geo: B(L - 2, 0.3, Wd - 0.8), color: 0x8a6038, y: 3.05 },
  ];
  // three masts, each: tall pole + two crossed yardarms + a furled sail band
  const mastX = [-9, 1, 11];
  const mastH = [20, 23, 19];
  for (let i = 0; i < mastX.length; i++) {
    const mx = mastX[i], mh = mastH[i];
    parts.push({ geo: CYL(0.18, 0.34, mh, 7), color: 0x6e4a2e, x: mx, y: 3.0 + mh / 2 });
    // lower & upper yardarms (cross spars along Z)
    for (const [yy, yw] of [[mh * 0.5, Wd + 4], [mh * 0.78, Wd + 1.5]]) {
      parts.push({ geo: CYL(0.12, 0.12, yw, 6), color: 0x5b4632, x: mx, y: 3.0 + yy, rx: Math.PI / 2 });
      // furled/white sail hung below the yard
      parts.push({ geo: B(0.3, mh * 0.22, yw - 1.2), color: SAIL, x: mx, y: 3.0 + yy - mh * 0.12 });
    }
    // masthead pennant
    parts.push({ geo: B(0.04, 0.4, 1.0), color: i === 1 ? 0xe23b4e : 0x2c8fc4, x: mx, y: 3.0 + mh + 0.4, z: 0.5 });
  }
  // suggested rigging: thin diagonal stays from the main masthead down fore & aft
  parts.push({ geo: B(0.05, 26, 0.05), color: 0x2c2c30, x: 6, y: 15, rz: 0.62 });   // forestay
  parts.push({ geo: B(0.05, 26, 0.05), color: 0x2c2c30, x: -5, y: 15, rz: -0.6 });  // backstay
  const g = new THREE.Group();
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  g.add(m);
  return g;
}

// =============================================================================
// 4. CRUISE TERMINAL — modern terminal + long dock + one giant cruise ship
//    near the east end of the bay side (~3000, 1875)
// =============================================================================
function buildCruiseTerminal(scene) {
  const parts = [];
  const tx = 3000, tz = 1888;
  const g = heightAt(tx, tz);
  // terminal building: a big modern shed with a glass curtain wall + canopy
  parts.push({ geo: B(40, 9, 22), color: 0xeef1f4, x: tx, y: g + 4.5, z: tz });
  parts.push({ geo: B(40.4, 1.0, 22.4), color: 0x2c8fc4, x: tx, y: g + 8.6, z: tz });       // blue fascia
  // glass curtain wall facing the bay (north)
  parts.push({ geo: B(36, 6.5, 0.4), color: 0x8fb8d0, x: tx, y: g + 4.0, z: tz - 11.0 });
  for (let mx = tx - 18; mx <= tx + 18; mx += 4) {
    parts.push({ geo: B(0.4, 7.0, 0.5), color: 0xd7dade, x: mx, y: g + 4.2, z: tz - 11.1 });
  }
  // entrance canopy
  parts.push({ geo: B(16, 0.4, 5), color: 0x2c8fc4, x: tx, y: g + 3.2, z: tz - 13.0 });
  for (const cxp of [tx - 7, tx, tx + 7]) {
    parts.push({ geo: CYL(0.3, 0.3, 3.2, 8), color: 0xd7dade, x: cxp, y: g + 1.6, z: tz - 13.0 });
  }
  // a "CRUISE TERMINAL" sign block on the roof
  parts.push({ geo: B(14, 1.8, 0.6), color: 0x14507a, x: tx, y: g + 10.0, z: tz - 10.5 });
  // rooftop boxes (HVAC)
  for (const [bx, bz] of [[tx - 10, tz + 4], [tx + 8, tz - 2], [tx + 12, tz + 5]]) {
    parts.push({ geo: B(3.5, 1.6, 3.0), color: 0xb8bdc4, x: bx, y: g + 9.8, z: bz });
  }
  addBlocker(tx, tz, 0, 20, 11, g + 9);

  // the dock: a long concrete quay reaching west along the bay edge where the
  // ship berths
  const dz = 1872, dcx = 2940, dLen = 200, dWide = 10;
  parts.push({ geo: B(dLen, 1.4, dWide), color: 0xc7c2b4, x: dcx, y: 0.7, z: dz });
  parts.push({ geo: B(dLen, 0.4, dWide + 0.4), color: 0x9aa0a8, x: dcx, y: 1.4, z: dz });   // cap
  // bollards & cleats along the quay
  for (let x = dcx - dLen / 2 + 8; x <= dcx + dLen / 2; x += 16) {
    parts.push({ geo: CYL(0.22, 0.3, 0.9, 8), color: 0x33363b, x, y: 1.85, z: dz - dWide / 2 + 0.6 });
  }
  // a gangway from the terminal canopy out toward the berth
  parts.push({ geo: B(3, 0.3, 14), color: 0xb8bdc4, x: tx - 6, y: 2.2, z: (tz + dz) / 2 - 4, rx: 0.06 });
  scene.add(staticMesh(parts));
  addWalkable(dcx, dz, 0, dLen / 2, dWide / 2, 1.4);
}

// the giant cruise ship: a huge white multi-deck hull with window/balcony bands
// and two funnels. forward = +X (broadside to the quay). way bigger than the
// tall ships. Returns a group so it can bob very slightly.
function buildCruiseShip() {
  const HULL = 0x2b3a52, WHITE = 0xf4f5f2, WIN = 0x27303c, TRIM = 0x14507a;
  const L = 110, Wd = 16;
  const parts = [
    // dark lower hull, sunk so the waterline sits near local y=0
    { geo: B(L, 9, Wd), color: HULL, y: 1.0 },
    { geo: B(L * 0.5, 9, Wd - 4), color: HULL, x: L / 2 - L * 0.22, y: 1.0, sx: 1, sz: 1 }, // (filler keeps bow solid)
    // raked bow wedge
    { geo: B(14, 9, Wd), color: HULL, x: L / 2 + 2, y: 1.0, ry: 0, rz: 0, sx: 0.6, sz: 0.55 },
    { geo: B(L + 0.2, 1.2, Wd + 0.2), color: 0x8a2f23, y: -2.6 },          // boot stripe
    // white superstructure stack: several setback decks
    { geo: B(L - 4, 6, Wd), color: WHITE, y: 8.5 },
    { geo: B(L - 14, 5, Wd - 1.5), color: WHITE, y: 13.5 },
    { geo: B(L - 30, 4.5, Wd - 3), color: WHITE, y: 18.0 },
    { geo: B(L - 50, 3.5, Wd - 5), color: WHITE, y: 22.0 },
  ];
  // window/balcony bands along each white deck (dark strips broken by white ribs)
  const decks = [
    { y: 8.5, len: L - 6, w: Wd },
    { y: 13.5, len: L - 16, w: Wd - 1.5 },
    { y: 18.0, len: L - 32, w: Wd - 3 },
    { y: 22.0, len: L - 52, w: Wd - 5 },
  ];
  for (let di = 0; di < decks.length; di++) {
    const d = decks[di];
    // higher decks catch more sky: lerp the window tint from deep to lighter blue
    const t = lerp(0.0, 0.5, di / (decks.length - 1));
    const winCol = new THREE.Color(WIN).lerp(new THREE.Color(0x4a6a86), t);
    for (const side of [d.w / 2 + 0.02, -d.w / 2 - 0.02]) {
      parts.push({ geo: B(d.len, 1.6, 0.3), color: winCol, x: 0, y: d.y + 0.6, z: side });
      parts.push({ geo: B(d.len, 1.4, 0.3), color: winCol, x: 0, y: d.y - 1.4, z: side });
      // white balcony rib dividers
      for (let bx = -d.len / 2 + 2; bx <= d.len / 2 - 1; bx += 4) {
        parts.push({ geo: B(0.3, 1.7, 0.4), color: WHITE, x: bx, y: d.y + 0.55, z: side });
      }
    }
  }
  // blue funnel band along the top deck edge
  parts.push({ geo: B(L - 54, 0.6, Wd - 4.6), color: TRIM, x: 0, y: 24.0, z: 0 });
  // two big funnels
  for (const fx of [-8, 10]) {
    parts.push({ geo: B(6, 7, 5), color: WHITE, x: fx, y: 27.5 });
    parts.push({ geo: B(6.2, 1.4, 5.2), color: TRIM, x: fx, y: 31.0 });
    parts.push({ geo: B(6.4, 0.6, 5.4), color: 0x14507a, x: fx, y: 31.9 });
  }
  // a couple of mast/radar bits forward
  parts.push({ geo: CYL(0.2, 0.3, 8, 6), color: 0xd7dade, x: 24, y: 28 });
  // lifeboats slung along the lowest white deck
  for (let bx = -L / 2 + 14; bx <= L / 2 - 14; bx += 9) {
    for (const side of [Wd / 2 + 0.4, -Wd / 2 - 0.4]) {
      parts.push({ geo: B(3.2, 1.0, 1.2), color: 0xe8a33d, x: bx, y: 6.2, z: side });
    }
  }
  const g = new THREE.Group();
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  g.add(m);
  return g;
}

// =============================================================================
export function buildGalveston(scene) {
  // --- pier & rides ---
  buildPierDeck(scene);
  buildPierStalls(scene);
  const coaster = buildCoaster(scene);
  const ferris = buildPierFerris(scene);
  const carousel = buildCarousel(scene);

  // --- beach & seawall ---
  buildSeawall(scene);
  buildBeach(scene);

  // --- the Strand + tall ships ---
  buildStrand(scene);
  const tallA = buildTallShip();
  tallA.position.set(2680, BAY_Y, 1866);
  tallA.rotation.y = 0;                 // broadside to the wharf (hull runs E–W)
  scene.add(tallA);
  const tallB = buildTallShip();
  tallB.position.set(2800, BAY_Y, 1864);
  tallB.rotation.y = 0.04;
  tallB.scale.setScalar(0.92);
  scene.add(tallB);

  // --- cruise terminal + ship ---
  buildCruiseTerminal(scene);
  const cruise = buildCruiseShip();
  cruise.position.set(2940, BAY_Y, 1860);
  cruise.rotation.y = 0;                // broadside to the quay (hull runs E–W)
  scene.add(cruise);

  // a few seagulls wheeling over the pier (cheap, like beachtown)
  const gullGeo = mergeParts([
    { geo: B(0.16, 0.1, 0.44), color: 0xfafafa },
    { geo: B(0.12, 0.09, 0.12), color: 0xfafafa, y: 0.05, z: 0.27 },
    { geo: B(0.62, 0.035, 0.24), color: 0xfafafa, x: -0.37, y: 0.08, rz: 0.32 },
    { geo: B(0.62, 0.035, 0.24), color: 0xfafafa, x: 0.37, y: 0.08, rz: -0.32 },
  ]);
  const GCX = 3030, GCZ = 2040;
  const gulls = [];
  for (const d of [
    { r: 18, h: 14, sp: 0.3, ph: 0.0 },
    { r: 26, h: 16, sp: -0.22, ph: 2.3 },
    { r: 22, h: 18, sp: 0.26, ph: 4.0 },
  ]) {
    const m = new THREE.Mesh(gullGeo, PART_MAT);
    m.castShadow = true;
    m.rotation.order = 'YXZ';
    m.rotation.z = d.sp > 0 ? 0.2 : -0.2;
    scene.add(m);
    gulls.push({ m, ...d });
  }

  let time = 0;
  function update(dt) {
    time += dt;

    // Ferris wheel turns slowly about its hub axis (Z)
    ferris.rotation.z += dt * 0.35;

    // carousel platform spins
    carousel.rotation.y += dt * 0.6;

    // coaster train creeps along the track path; cars follow at fixed spacing
    const speed = 0.06; // laps per second
    const headT = (time * speed) % 1;
    for (let c = 0; c < coaster.cars.length; c++) {
      const t = ((headT - c * 0.012) % 1 + 1) % 1;
      const p = coaster.pathPt(t);
      const ahead = coaster.pathPt((t + 0.01) % 1);
      const car = coaster.cars[c];
      car.position.copy(p);
      const seg = ahead.clone().sub(p);
      car.rotation.y = Math.atan2(seg.x, seg.z);
      car.rotation.x = -Math.atan2(seg.y, Math.hypot(seg.x, seg.z));
    }

    // tall ships bob gently at the wharf
    tallA.position.y = BAY_Y + Math.sin(time * 0.6) * 0.09;
    tallA.rotation.z = Math.sin(time * 0.5) * 0.025;
    tallB.position.y = BAY_Y + Math.sin(time * 0.55 + 1.4) * 0.08;
    tallB.rotation.z = Math.sin(time * 0.48 + 0.7) * 0.022;

    // the cruise ship bobs very slightly (it's huge)
    cruise.position.y = BAY_Y + Math.sin(time * 0.4 + 0.6) * 0.04;
    cruise.rotation.z = Math.sin(time * 0.35) * 0.006;

    // seagulls wheel over the pier
    for (let i = 0; i < gulls.length; i++) {
      const gl = gulls[i];
      const a = gl.ph + time * gl.sp;
      gl.m.position.set(
        GCX + Math.cos(a) * gl.r,
        gl.h + Math.sin(time * 1.6 + gl.ph) * 0.5,
        GCZ + Math.sin(a) * gl.r,
      );
      gl.m.rotation.y = gl.sp > 0 ? -a : -a + Math.PI;
    }
  }

  return {
    places: [
      { name: 'Galveston', x: 2760, z: 1905, kind: 'town' },
      { name: 'Pleasure Pier', x: 3030, z: 2050, kind: 'secret' },
      { name: 'The Strand', x: 2740, z: 1898, kind: 'secret' },
      { name: 'Cruise Terminal', x: 3000, z: 1875, kind: 'secret' },
    ],
    update,
  };
}
