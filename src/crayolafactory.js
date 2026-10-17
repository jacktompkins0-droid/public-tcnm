// crayolafactory.js — the CRAYOLA FACTORY: a giant open crayon box on the Texas
// plains beside the main line at [1000,-330]. Bright yellow box with green bands
// and the "Crayola" wordmark, eight oversized crayons poking out the open top,
// three crayon-shaped smokestacks puffing colored smoke, a rainbow conveyor
// angled down to a dead-end siding, and two big "Tip" crayon greeters out front —
// one waves. A Crayola boxcar train (green diesel + crayon-colored boxcars +
// caboose) sits parked on the siding. Chunky merged vertex-color geometry.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { roofGeo } from './shapes.js';
import { OpenTrack, buildTrackMeshes } from './track.js';
import { Train } from './train.js';
import { buildDiesel, buildBoxcar, buildCaboose } from './stock.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const CONE = (r, h, seg = 12) => new THREE.ConeGeometry(r, h, seg);

// --- the factory site --------------------------------------------------------
const HX = 760, HZ = -560;           // south of the main line, clear of the farm
const BRAND_YELLOW = 0xffd21a;
const BRAND_GREEN = 0x00a651;
const WRAP = 0x222226;               // black crayon-wrapper bands
const CREAM = 0xf6efdc;

// eight classic crayon colors — used everywhere (box-top crayons, belt, crates,
// the boxcars and the mascots)
const CRAYON_COLS = [
  0xed0a3f, // red
  0xff8c19, // orange
  0xfbe251, // yellow
  0x3aa655, // green
  0x0066ff, // blue
  0x8359a3, // violet
  0xff6fa3, // pink
  0x8b5a2b, // brown
];

// --- module-level materials (never created in loops) -------------------------
const GLASS_MAT = new THREE.MeshLambertMaterial({
  color: 0xbfe6f5, transparent: true, opacity: 0.42, flatShading: true,
});
const PUFF_GEO = new THREE.BoxGeometry(1, 1, 1);

// shared "CRAYOLA" wordmark for the boxcar sides (created once, lazily)
let _wordmarkMat = null;
function crayolaWordmarkMat() {
  if (_wordmarkMat) return _wordmarkMat;
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f6efdc';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#00a651';
  ctx.fillRect(0, 100, 512, 16);          // green underline
  ctx.fillStyle = '#0a7a3c';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold italic 76px Georgia, "Times New Roman", serif';
  ctx.fillText('Crayola', 256, 52);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _wordmarkMat = new THREE.MeshLambertMaterial({ map: tex });
  return _wordmarkMat;
}

// --- shared helpers ----------------------------------------------------------
function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// the big roadside "CRAYOLA FACTORY" board (created once)
function factorySignMesh() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 168;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#00a651';
  ctx.fillRect(0, 0, 512, 168);
  ctx.strokeStyle = '#ffd21a'; ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 492, 148);
  ctx.fillStyle = '#fffdf5';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold italic 66px Georgia, serif';
  ctx.fillText('Crayola', 256, 58);
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText('FACTORY', 256, 120);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x0a7a3c });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 2.1, 0.16),
    [side, side, side, side, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// push a standing giant crayon into a parts list (local coords; base at y).
// A colored body with two black wrapper bands and a conical wax tip.
function pushCrayon(parts, x, y, z, color, r, bodyH, tipH) {
  parts.push({ geo: C(r, bodyH, 12), color, x, y: y + bodyH / 2, z });
  parts.push({ geo: C(r * 1.04, 0.12, 12), color: WRAP, x, y: y + bodyH * 0.58, z });
  parts.push({ geo: C(r * 1.04, 0.12, 12), color: WRAP, x, y: y + bodyH * 0.5, z });
  parts.push({ geo: CONE(r, tipH, 12), color, x, y: y + bodyH + tipH / 2, z });
}

// a small wobbly stack of crayon BOXES (mini Crayola boxes), ground-sampled
function crateStack(parts, x, z, n, rng, ci) {
  const g = heightAt(x, z);
  for (let i = 0; i < n; i++) {
    parts.push({
      geo: B(1.1, 0.78, 0.7), color: BRAND_YELLOW,
      x: x + (rng() - 0.5) * 0.18, y: g + 0.4 + i * 0.8, z: z + (rng() - 0.5) * 0.18,
      ry: (rng() - 0.5) * 0.5,
    });
    parts.push({
      geo: B(1.12, 0.24, 0.72), color: CRAYON_COLS[(ci + i) % CRAYON_COLS.length],
      x: x + (rng() - 0.5) * 0.18, y: g + 0.66 + i * 0.8, z: z + (rng() - 0.5) * 0.18,
      ry: (rng() - 0.5) * 0.5,
    });
  }
}

// =============================================================================
// THE CRAYON-BOX HALL — a giant open box of crayons. Returns the ground height
// and the world-space tips of the three smokestacks (for the colored smoke).
// =============================================================================
function buildBoxHall(scene) {
  const g = heightAt(HX, HZ);
  const W = 22, H = 11, D = 13;       // box body
  const parts = [
    // yellow box body + green base/top bands
    { geo: B(W, H, D), color: BRAND_YELLOW, y: H / 2 },
    { geo: B(W + 0.3, 1.3, D + 0.3), color: BRAND_GREEN, y: 0.65 },
    { geo: B(W + 0.3, 2.4, D + 0.3), color: BRAND_GREEN, y: H - 1.2 },
    // a green wave band across the front (two tilted slabs suggest the swoosh)
    { geo: B(13, 1.0, 0.18), color: BRAND_GREEN, x: -3.4, y: 5.6, z: D / 2 + 0.02, rz: 0.16 },
    { geo: B(13, 1.0, 0.18), color: BRAND_GREEN, x: 3.4, y: 6.2, z: D / 2 + 0.02, rz: -0.16 },
    // front door + steps
    { geo: B(3.2, 3.6, 0.22), color: 0x2c2c30, y: 1.8, z: D / 2 + 0.04 },
    { geo: B(4.2, 0.3, 1.4), color: 0xcfd3da, y: 0.15, z: D / 2 + 0.9 },
    // a side windows band (east + west walls)
    { geo: B(0.18, 1.6, 8), color: 0x9fd8f0, x: W / 2 + 0.02, y: 7.4 },
    { geo: B(0.18, 1.6, 8), color: 0x9fd8f0, x: -W / 2 - 0.02, y: 7.4 },
    // dark opening on the front where the conveyor exits
    { geo: B(0.25, 2.6, 2.8), color: 0x202024, x: 0, y: 2.2, z: D / 2 + 0.03, sx: 12 },
  ];
  // the "Crayola" wordmark band is painted via a textured panel added after
  // eight oversized crayons poking up out of the open top (4 across, 2 deep)
  let ci = 0;
  for (const lz of [-2.4, 2.4]) {
    for (const lx of [-7.2, -2.4, 2.4, 7.2]) {
      const col = CRAYON_COLS[ci % CRAYON_COLS.length];
      pushCrayon(parts, lx, H - 2.2, lz, col, 1.05, 2.4 + (ci % 3) * 0.4, 1.3);
      ci++;
    }
  }
  // three crayon-shaped SMOKESTACKS along the back roof edge
  const stackLocals = [
    { x: -7, z: -4.6, color: 0xed0a3f },
    { x: 0, z: -4.6, color: 0x0066ff },
    { x: 7, z: -4.6, color: 0xfbe251 },
  ];
  const stackBodyH = 4.2, stackTipH = 1.4, stackBaseY = H - 0.8;
  for (const s of stackLocals) {
    pushCrayon(parts, s.x, stackBaseY, s.z, s.color, 0.78, stackBodyH, stackTipH);
  }

  const hall = staticMesh(parts);
  hall.position.set(HX, g, HZ);
  scene.add(hall);
  addBlocker(HX, HZ, 0, W / 2 + 0.2, D / 2 + 0.2, g + H);

  // the "Crayola" wordmark on the front face (its own textured mesh)
  const word = new THREE.Mesh(B(11, 2.2, 0.12), [
    new THREE.MeshLambertMaterial({ color: 0xe8c80f }),
    new THREE.MeshLambertMaterial({ color: 0xe8c80f }),
    new THREE.MeshLambertMaterial({ color: 0xe8c80f }),
    new THREE.MeshLambertMaterial({ color: 0xe8c80f }),
    crayolaWordmarkMat(),
    crayolaWordmarkMat(),
  ]);
  word.position.set(HX, g + 8.4, HZ + D / 2 + 0.1);
  word.castShadow = true;
  scene.add(word);

  // world-space stack tips for the smoke emitters
  const stackTips = stackLocals.map(s => ({
    x: HX + s.x, y: g + stackBaseY + stackBodyH + stackTipH, z: HZ + s.z, color: s.color,
  }));
  return { g, stackTips };
}

// =============================================================================
// RAINBOW CONVEYOR — slopes out of the front wall down toward the siding, with
// finished crayons riding the belt (static) and a glass arch roof.
// =============================================================================
function buildConveyor(scene, rng) {
  const sx = HX, sz = HZ + 7.0;       // just outside the front (south) wall
  const yaw = 0;                       // local +Z aims south, toward the siding
  const L = 15;
  const gS = heightAt(sx, sz);
  const gE = heightAt(sx, sz + L);
  const yS = 3.2;                      // belt height at the wall (local)
  const yE = (gE - gS) + 1.1;          // drops to a low loading end by the train
  const pitch = Math.atan2(yS - yE, L);
  const slant = Math.hypot(L, yS - yE);
  const midY = (yS + yE) / 2;

  const parts = [
    // belt + green side rails
    { geo: B(2.4, 0.32, slant + 0.5), color: 0x9a9a96, y: midY, z: L / 2, rx: pitch },
    { geo: B(0.16, 0.36, slant + 0.5), color: BRAND_GREEN, x: -1.28, y: midY + 0.2, z: L / 2, rx: pitch },
    { geo: B(0.16, 0.36, slant + 0.5), color: BRAND_GREEN, x: 1.28, y: midY + 0.2, z: L / 2, rx: pitch },
    // yellow catch bin at the low end (by the boxcar)
    { geo: B(2.9, 1.5, 2.3), color: BRAND_YELLOW, y: (gE - gS) + 0.75, z: L + 1.3 },
    { geo: B(2.5, 0.25, 1.9), color: BRAND_GREEN, y: (gE - gS) + 1.42, z: L + 1.3 },
  ];
  // legs + glass-roof posts, each sampling the ground beneath it
  for (const lz of [2.5, 7, 11.5, 14.5]) {
    const gl = heightAt(sx, sz + lz) - gS;
    const beltY = yS + (yE - yS) * (lz / L);
    const h = Math.max(0.5, beltY - gl - 0.12);
    parts.push({ geo: B(0.22, h, 0.22), color: CREAM, x: -1.0, y: gl + h / 2, z: lz });
    parts.push({ geo: B(0.22, h, 0.22), color: CREAM, x: 1.0, y: gl + h / 2, z: lz });
    parts.push({ geo: B(0.12, 1.6, 0.12), color: CREAM, x: -1.34, y: beltY + 0.85, z: lz });
    parts.push({ geo: B(0.12, 1.6, 0.12), color: CREAM, x: 1.34, y: beltY + 0.85, z: lz });
  }
  // rainbow crayons riding the belt (static), lying flat across the belt
  for (let i = 0; i < 6; i++) {
    const lz = 1.4 + i * 2.3;
    const beltY = yS + (yE - yS) * (lz / L);
    parts.push({
      geo: C(0.26, 1.7, 10), color: CRAYON_COLS[i % CRAYON_COLS.length],
      x: (rng() - 0.5) * 0.7, y: beltY + 0.4, z: lz, rx: pitch, rz: Math.PI / 2,
    });
  }

  const group = new THREE.Group();
  group.add(staticMesh(parts));
  const glass = new THREE.Mesh(roofGeo(3.1, 0.85, slant + 1, 10), GLASS_MAT);
  glass.position.set(0, midY + 1.6, L / 2);
  glass.rotation.x = pitch;
  group.add(glass);
  group.position.set(sx, gS, sz);
  group.rotation.y = yaw;
  scene.add(group);
}

// =============================================================================
// "TIP" CRAYON MASCOT — a tall crayon body with a conical hat-tip, big cartoon
// eyes, stick arms with white gloves and shoes. The waving one's right arm is a
// separate pivot mesh. Returns the waving-arm pivot (or null).
// =============================================================================
function crayonCharacter(scene, x, z, yaw, color, waving) {
  const g = heightAt(x, z);
  const DK = 0x2c2c30, WHITE = 0xf5f2ea;
  const bodyR = 0.95, bodyH = 2.6;
  const parts = [
    // crayon body + wrapper bands + conical tip "hat"
    { geo: C(bodyR, bodyH, 14), color, y: 1.6 },
    { geo: C(bodyR * 1.04, 0.14, 14), color: WRAP, y: 2.5 },
    { geo: C(bodyR * 1.04, 0.14, 14), color: WRAP, y: 2.2 },
    { geo: CONE(bodyR, 1.3, 14), color, y: 3.55 },
    // big cartoon eyes + pupils on the front
    { geo: new THREE.SphereGeometry(0.32, 8, 6), color: WHITE, x: -0.42, y: 2.55, z: 0.72 },
    { geo: new THREE.SphereGeometry(0.32, 8, 6), color: WHITE, x: 0.42, y: 2.55, z: 0.72 },
    { geo: new THREE.SphereGeometry(0.13, 6, 5), color: DK, x: -0.4, y: 2.55, z: 0.96 },
    { geo: new THREE.SphereGeometry(0.13, 6, 5), color: DK, x: 0.4, y: 2.55, z: 0.96 },
    // grin
    { geo: B(0.5, 0.1, 0.08), color: DK, y: 2.05, z: 0.92 },
    { geo: B(0.28, 0.1, 0.08), color: DK, x: -0.34, y: 2.14, z: 0.88, rz: -0.55 },
    { geo: B(0.28, 0.1, 0.08), color: DK, x: 0.34, y: 2.14, z: 0.88, rz: 0.55 },
    // stick legs + shoes
    { geo: C(0.11, 0.9, 8), color: DK, x: -0.4, y: 0.55 },
    { geo: C(0.11, 0.9, 8), color: DK, x: 0.4, y: 0.55 },
    { geo: B(0.5, 0.3, 0.85), color: WHITE, x: -0.4, y: 0.16, z: 0.16 },
    { geo: B(0.5, 0.3, 0.85), color: WHITE, x: 0.4, y: 0.16, z: 0.16 },
    // left arm resting at the side, white glove
    { geo: C(0.09, 1.0, 8), color: DK, x: -1.12, y: 1.7, rz: -0.5 },
    { geo: new THREE.SphereGeometry(0.27, 8, 6), color: WHITE, x: -1.34, y: 1.22 },
  ];
  if (!waving) {
    parts.push({ geo: C(0.09, 1.0, 8), color: DK, x: 1.12, y: 1.7, rz: 0.5 });
    parts.push({ geo: new THREE.SphereGeometry(0.27, 8, 6), color: WHITE, x: 1.34, y: 1.22 });
  }
  const group = new THREE.Group();
  group.add(staticMesh(parts));
  let arm = null;
  if (waving) {
    arm = new THREE.Mesh(mergeParts([
      { geo: C(0.09, 1.0, 8), color: DK, y: 0.5 },
      { geo: new THREE.SphereGeometry(0.27, 8, 6), color: WHITE, y: 1.06 },
    ]), PART_MAT);
    arm.castShadow = true;
    arm.position.set(0.95, 2.1, 0);
    arm.rotation.z = -0.6;
    group.add(arm);
  }
  group.position.set(x, g, z);
  group.rotation.y = yaw;
  scene.add(group);
  addBlocker(x, z, yaw, 1.0, 1.0, g + 4.6);
  return arm;
}

// =============================================================================
// THE SIDING — a short dead-end spur off the main line, with rails + ties, plus
// a concrete loading dock you can walk on. Returns the OpenTrack.
// =============================================================================
function buildSiding(scene) {
  const g = heightAt(HX, HZ);
  const y = g + 0.1;                  // railhead a touch proud of the flat pad
  const pts = [
    [1096, y, -214],   // turnout off the main line
    [1060, y, -236],
    [1028, y, -266],
    [1006, y, -292],
    [995, y, -302],
    [968, y, -303],    // straight in front of the hall
    [942, y, -303],    // bumper
  ];
  const table = new OpenTrack(pts);
  const meshes = buildTrackMeshes(table, { closed: false });
  scene.add(meshes);
  // a yellow bumper block at the dead end
  const stop = staticMesh([
    { geo: B(2.4, 0.9, 0.7), color: BRAND_YELLOW, y: 0.55 },
    { geo: B(2.4, 0.3, 0.72), color: WRAP, y: 1.0 },
  ]);
  stop.position.set(940, g, -303);
  scene.add(stop);

  // concrete loading dock along the straight (between conveyor and train)
  const dock = staticMesh([{ geo: B(26, 1.0, 4.4), color: 0xc6c2b6, y: 0.5 }]);
  dock.position.set(978, g, -308);
  scene.add(dock);
  addWalkable(978, -308, 0, 13, 2.2, g + 1.0);
  return table;
}

// =============================================================================
// THE PARKED TRAIN — green Crayola diesel, five crayon-colored boxcars with
// "CRAYOLA" decals, and a caboose, spotted on the siding (never moves).
// =============================================================================
function addBoxcarDecal(car) {
  const mat = crayolaWordmarkMat();
  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 1.1), mat);
    panel.position.set(s * 1.31, 2.55, 0);
    panel.rotation.y = s * Math.PI / 2;
    car.group.add(panel);
  }
}

function buildCrayolaTrain(scene, table) {
  const boxColors = [0xed0a3f, 0xff8c19, 0xfbe251, 0x3aa655, 0x0066ff];
  const cars = [];
  cars.push(buildCaboose());                       // front (at the bumper)
  for (const c of boxColors) {
    const car = buildBoxcar(c);
    addBoxcarDecal(car);
    cars.push(car);
  }
  cars.push(buildDiesel({ color: BRAND_GREEN }));  // rear (by the turnout, facing out)

  // spot the consist near the bumper end of the siding
  const train = new Train('Crayola Boxcar Train', table, cars, table.L - 4, {});
  train.addToScene(scene);
  return train;
}

// =============================================================================
// THE FRONT YARD — roadside sign on posts + crayon-box crate stacks
// =============================================================================
function buildYard(scene, rng) {
  const parts = [];
  // sign posts (the textured board mounts between them), facing the main line
  const gSign = heightAt(HX, HZ + 38);
  parts.push({ geo: B(0.2, 3.0, 0.2), color: 0x6e5340, x: HX - 3.2, y: gSign + 1.5, z: HZ + 38 });
  parts.push({ geo: B(0.2, 3.0, 0.2), color: 0x6e5340, x: HX + 3.2, y: gSign + 1.5, z: HZ + 38 });
  // crayon-box crate stacks by the dock
  crateStack(parts, HX + 13, HZ + 18, 3, rng, 0);
  crateStack(parts, HX + 14.2, HZ + 17, 2, rng, 2);
  crateStack(parts, HX + 12, HZ + 20, 4, rng, 4);
  crateStack(parts, HX - 13, HZ + 16, 3, rng, 1);
  crateStack(parts, HX - 14, HZ + 18, 2, rng, 3);
  scene.add(staticMesh(parts));

  const sign = factorySignMesh();
  sign.position.set(HX, gSign + 2.4, HZ + 38);
  scene.add(sign);
}

// =============================================================================
export function buildCrayolaFactory(scene) {
  const rng = mulberry32(19030331); // Crayola's founding year, stable layout

  const { stackTips } = buildBoxHall(scene);
  buildConveyor(scene, rng);
  buildYard(scene, rng);
  const sidingTable = buildSiding(scene);
  buildCrayolaTrain(scene, sidingTable);

  // the two big "Tip" crayon greeters out front — red waves, blue grins. Set
  // in the front yard (south of the siding) flanking the sign, clear of the
  // parked train, facing the visitor approach from the main line.
  const wavingArm = crayonCharacter(scene, HX - 12, HZ + 40, 0, 0xed0a3f, true);
  crayonCharacter(scene, HX + 12, HZ + 40, 0, 0x0066ff, false);

  // colored smoke from the crayon stacks — a small per-stack pool of puffs,
  // each puff its own translucent material so it can fade independently.
  const smokers = stackTips.map(s => {
    const puffs = [];
    for (let i = 0; i < 7; i++) {
      const mat = new THREE.MeshLambertMaterial({
        color: s.color, transparent: true, opacity: 0.0, flatShading: true,
      });
      const m = new THREE.Mesh(PUFF_GEO, mat);
      m.position.set(s.x, s.y, s.z);
      m.userData = { t: i / 7, max: 1.8 + (i % 3) * 0.4, vx: (i - 3) * 0.06 };
      scene.add(m);
      puffs.push(m);
    }
    return { tip: s, puffs };
  });

  let time = 0;
  function update(dt) {
    time += dt;
    // the red greeter's friendly wave — zero allocations
    wavingArm.rotation.z = -0.6 + Math.sin(time * 2.6) * 0.36;
    // colored smoke rising from the crayon stacks
    for (const em of smokers) {
      for (const p of em.puffs) {
        const u = p.userData;
        u.t += dt / u.max;
        if (u.t >= 1) {
          u.t = 0;
          u.vx = (Math.random() - 0.5) * 0.5;
          p.position.set(em.tip.x + (Math.random() - 0.5) * 0.3, em.tip.y, em.tip.z + (Math.random() - 0.5) * 0.3);
        }
        p.position.y += 1.6 * dt;
        p.position.x += u.vx * dt;
        const sc = 0.45 + u.t * 1.9;
        p.scale.set(sc, sc, sc);
        p.material.opacity = 0.65 * (1 - u.t);
      }
    }
  }

  return {
    places: [
      { name: 'Crayola Factory', x: HX, z: HZ + 22, kind: 'secret' },
    ],
    update,
  };
}
