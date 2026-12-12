// legofactory.js — the Brick Blocks FACTORY on the Texas plains south of the main line
// near [480, -380]. A multi-color studded brick hall, brick smokestacks, a
// conveyor of tumbling studs, two waving minifig greeters, a short siding with
// a parked Brick Blocks train, and a discoverable unlock for the driveable Brick Blocks Train.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { roofGeo } from './shapes.js';
import { OpenTrack, buildTrackMeshes } from './track.js';
import { Train } from './train.js';
import {
  buildLegoLoco, buildLegoBrickCar, buildLegoCoach, buildLegoCaboose, LEGO_COLS,
} from './legostock.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

// (5 Dec 2026: moved 14 m east from x 480. The 'woods' main line runs past here from (512, -312) to (465, -430); at 480 the
//  hall's west end stood on it and the factory siding crossed it on the level to a bumper at x 412, with no diamond.
//  Now the hall, pad, siding and yard are all east of the main line.)
const HX = 494, HZ = -380;             // factory pad center
const RED = 0xc8102e, YELLOW = 0xf2c12e, BLUE = 0x0055bf, GREEN = 0x00852b;
const WHITE = 0xf4f4f6, DARK = 0x2a2a2e, LGRAY = 0x9aa0a8;

const PUFF_GEO = new THREE.BoxGeometry(1, 1, 1);

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function pushStuds(parts, color, x, y, z, nx, nz, pitch = 0.9, r = 0.22, h = 0.18) {
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const px = x + (ix - (nx - 1) / 2) * pitch;
      const pz = z + (iz - (nz - 1) / 2) * pitch;
      parts.push({ geo: C(r, h, 8), color, x: px, y: y + h / 2, z: pz });
    }
  }
}

// roadside "Brick Blocks FACTORY" board
function factorySignMesh() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 168;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2c12e';
  ctx.fillRect(0, 0, 512, 168);
  ctx.strokeStyle = '#1a1a1e'; ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 148);
  ctx.fillStyle = '#c8102e';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 64px Arial Black, Arial, sans-serif';
  ctx.fillText('Brick Blocks', 256, 58);
  ctx.fillStyle = '#1a1a1e';
  ctx.font = 'bold 42px Arial, sans-serif';
  ctx.fillText('FACTORY', 256, 118);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0xd4a010 });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.35, 0.18),
    [side, side, side, side, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// =============================================================================
// THE HALL — giant multi-color Brick Blocks brick warehouse
// =============================================================================
function buildHall(scene) {
  const g = heightAt(HX, HZ);
  const parts = [];
  // flat pad under the works
  parts.push({ geo: B(40, 0.5, 34), color: 0xb8b0a0, x: HX + 4, y: g + 0.2, z: HZ + 1 });   // (kept 5 m off the main line on the west)

  // main hall: red walls, yellow belt, blue end blocks
  parts.push({ geo: B(28, 9, 18), color: RED, x: HX, y: g + 4.7, z: HZ });
  parts.push({ geo: B(28.4, 1.2, 18.4), color: YELLOW, x: HX, y: g + 9.5, z: HZ }); // top plate
  // blue "2x" corner towers
  for (const [dx, dz] of [[-12, -7], [12, -7], [-12, 7], [12, 7]]) {
    parts.push({ geo: B(4.2, 11, 4.2), color: BLUE, x: HX + dx, y: g + 5.7, z: HZ + dz });
    pushStuds(parts, BLUE, HX + dx, g + 11.2, HZ + dz, 3, 3, 1.0, 0.28, 0.22);
  }
  // green side wing (shipping bay)
  parts.push({ geo: B(12, 6.5, 10), color: GREEN, x: HX + 18, y: g + 3.5, z: HZ + 2 });
  parts.push({ geo: B(12.3, 0.9, 10.3), color: YELLOW, x: HX + 18, y: g + 6.9, z: HZ + 2 });
  pushStuds(parts, GREEN, HX + 18, g + 7.35, HZ + 2, 6, 5, 1.1, 0.26, 0.2);

  // big factory door (open mouth) facing south toward the visitor approach
  parts.push({ geo: B(8, 5.5, 0.4), color: DARK, x: HX, y: g + 2.9, z: HZ + 9.1 });
  parts.push({ geo: B(7.2, 4.8, 0.2), color: 0x1a1a22, x: HX, y: g + 2.7, z: HZ + 9.25 });
  // window strip of translucent-looking blue bricks
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) < 2) continue;
    parts.push({ geo: B(2.0, 1.6, 0.35), color: 0x4a90c8, x: HX + i * 2.6, y: g + 6.5, z: HZ + 9.05 });
  }

  // studs across the main roof plate
  pushStuds(parts, YELLOW, HX, g + 10.1, HZ, 12, 8, 1.15, 0.3, 0.22);

  // brick-course lines on the long red walls
  for (let i = 0; i < 6; i++) {
    const y = g + 1.4 + i * 1.35;
    parts.push({ geo: B(28.2, 0.12, 18.2), color: 0xa00e24, x: HX, y, z: HZ });
  }

  // twin brick smokestacks
  const stackTips = [];
  for (const dx of [-6, 6]) {
    const sx = HX + dx, sz = HZ - 4;
    parts.push({ geo: B(2.4, 2.4, 2.4), color: RED, x: sx, y: g + 11.0, z: sz });
    parts.push({ geo: B(2.0, 2.0, 2.0), color: YELLOW, x: sx, y: g + 13.0, z: sz });
    parts.push({ geo: B(1.6, 1.6, 1.6), color: BLUE, x: sx, y: g + 14.8, z: sz });
    pushStuds(parts, BLUE, sx, g + 15.6, sz, 2, 2, 0.7, 0.2, 0.16);
    stackTips.push({ x: sx, y: g + 16.0, z: sz, color: LEGO_COLS[stackTips.length % LEGO_COLS.length] });
  }

  scene.add(staticMesh(parts));
  addBlocker(HX, HZ, 0, 15, 10, g + 10);
  addBlocker(HX + 18, HZ + 2, 0, 7, 6, g + 7);
  addWalkable(HX, HZ + 12, 0, 10, 4, g + 0.45);
  return { g, stackTips };
}

// =============================================================================
// CONVEYOR — angled belt dumping colorful 2x bricks toward the siding
// =============================================================================
function buildConveyor(scene, rng) {
  const gS = heightAt(HX + 8, HZ + 12);
  const sx = HX + 6, sz = HZ + 11;
  const L = 22, pitch = -0.28;
  const midY = 3.2;
  const parts = [
    { geo: B(2.6, 0.35, L), color: LGRAY, y: midY, z: L / 2, rx: pitch },
    { geo: B(0.18, 0.4, L), color: RED, x: -1.4, y: midY + 0.25, z: L / 2, rx: pitch },
    { geo: B(0.18, 0.4, L), color: RED, x: 1.4, y: midY + 0.25, z: L / 2, rx: pitch },
    { geo: B(3.2, 1.6, 2.6), color: YELLOW, y: 1.0, z: L + 1.2 },         // catch bin
  ];
  for (const lz of [3, 8, 13, 18]) {
    const gl = heightAt(sx, sz + lz) - gS;
    const beltY = midY + Math.sin(pitch) * (lz - L / 2) * 0.2;
    const h = Math.max(0.6, beltY - gl);
    parts.push({ geo: B(0.25, h, 0.25), color: WHITE, x: -1.0, y: gl + h / 2, z: lz });
    parts.push({ geo: B(0.25, h, 0.25), color: WHITE, x: 1.0, y: gl + h / 2, z: lz });
  }
  // static brick loads on the belt
  for (let i = 0; i < 8; i++) {
    const lz = 2 + i * 2.4;
    const col = LEGO_COLS[i % LEGO_COLS.length];
    parts.push({
      geo: B(0.7, 0.35, 0.7), color: col,
      x: (rng() - 0.5) * 1.2, y: midY + 0.45 + (lz / L) * -1.2, z: lz, ry: rng() * 0.5,
    });
  }
  const group = new THREE.Group();
  group.add(staticMesh(parts));
  group.position.set(sx, gS, sz);
  scene.add(group);
}

// =============================================================================
// MINIFIG greeters — yellow heads, colored torsos, waving arm
// =============================================================================
function minifig(scene, x, z, yaw, torsoColor, waving) {
  const g = heightAt(x, z);
  const parts = [
    // legs
    { geo: B(0.7, 1.1, 0.55), color: BLUE, x: -0.22, y: 0.55 },
    { geo: B(0.7, 1.1, 0.55), color: BLUE, x: 0.22, y: 0.55 },
    // hips
    { geo: B(1.35, 0.35, 0.7), color: BLUE, y: 1.2 },
    // torso
    { geo: B(1.4, 1.35, 0.75), color: torsoColor, y: 2.05 },
    // head
    { geo: C(0.55, 0.85, 10), color: YELLOW, y: 3.05 },
    // stud hair / cap
    { geo: C(0.58, 0.22, 10), color: DARK, y: 3.55 },
    // smile / eyes (simple boxes)
    { geo: B(0.14, 0.14, 0.08), color: DARK, x: -0.2, y: 3.15, z: 0.5 },
    { geo: B(0.14, 0.14, 0.08), color: DARK, x: 0.2, y: 3.15, z: 0.5 },
    { geo: B(0.35, 0.08, 0.08), color: DARK, y: 2.85, z: 0.5 },
    // left arm static
    { geo: B(0.4, 1.1, 0.4), color: torsoColor, x: -0.95, y: 2.0, rz: 0.15 },
    { geo: C(0.28, 0.35, 8), color: YELLOW, x: -1.05, y: 1.4 },
  ];
  if (!waving) {
    parts.push({ geo: B(0.4, 1.1, 0.4), color: torsoColor, x: 0.95, y: 2.0, rz: -0.15 });
    parts.push({ geo: C(0.28, 0.35, 8), color: YELLOW, x: 1.05, y: 1.4 });
  }
  const group = new THREE.Group();
  group.add(staticMesh(parts));
  let arm = null;
  if (waving) {
    arm = new THREE.Mesh(mergeParts([
      { geo: B(0.4, 1.1, 0.4), color: torsoColor, y: 0.45 },
      { geo: C(0.28, 0.35, 8), color: YELLOW, y: 1.1 },
    ]), PART_MAT);
    arm.castShadow = true;
    arm.position.set(0.9, 2.5, 0);
    arm.rotation.z = -0.7;
    group.add(arm);
  }
  group.position.set(x, g, z);
  group.rotation.y = yaw;
  scene.add(group);
  addBlocker(x, z, yaw, 0.9, 0.7, g + 3.6);
  return arm;
}

// =============================================================================
// YARD — sign, crate stacks of loose bricks
// =============================================================================
function buildYard(scene, rng) {
  const parts = [];
  const gSign = heightAt(HX, HZ + 28);
  parts.push({ geo: B(0.22, 3.2, 0.22), color: 0x6e5340, x: HX - 3.5, y: gSign + 1.6, z: HZ + 28 });
  parts.push({ geo: B(0.22, 3.2, 0.22), color: 0x6e5340, x: HX + 3.5, y: gSign + 1.6, z: HZ + 28 });
  // loose brick crates
  for (let i = 0; i < 10; i++) {
    const x = HX - 12 + (i % 5) * 2.2 + (rng() - 0.5);           // (behind the hall: in front of it they stood on the siding)
    const z = HZ - 13 - Math.floor(i / 5) * 2.4 + (rng() - 0.5);
    const gg = heightAt(x, z);
    const col = LEGO_COLS[i % LEGO_COLS.length];
    const n = 1 + (i % 3);
    for (let k = 0; k < n; k++) {
      parts.push({
        geo: B(1.0, 0.5, 1.0), color: col,
        x: x + (rng() - 0.5) * 0.1, y: gg + 0.3 + k * 0.52, z: z + (rng() - 0.5) * 0.1,
        ry: (rng() - 0.5) * 0.4,
      });
    }
  }
  scene.add(staticMesh(parts));
  const sign = factorySignMesh();
  sign.position.set(HX, gSign + 2.6, HZ + 28);
  scene.add(sign);
}

// =============================================================================
// SIDING + parked train
// =============================================================================
function buildSiding(scene) {
  const g = heightAt(HX, HZ);
  const y = g + 0.12;
  // curves in from the main line (~[530,-260]) south-west to the factory face, ending at a bumper east of the woods line
  const pts = [
    [560, y, -255],
    [540, y, -290],
    [522, y, -328],
    [510, y, -352],
    [500, y, -364],
    [490, y, -368],
    [482, y, -368],   // bumper
  ];
  const table = new OpenTrack(pts);
  scene.add(buildTrackMeshes(table, { closed: false }));
  const stop = staticMesh([
    { geo: B(2.4, 0.9, 0.7), color: YELLOW, y: 0.55 },
    { geo: B(2.4, 0.25, 0.72), color: RED, y: 1.0 },
  ]);
  stop.position.set(480, g, -368);
  scene.add(stop);
  // loading dock
  // loading dock, on the north side of the straight end of the siding (it stood half inside the hall's west wall)
  const dock = staticMesh([{ geo: B(10, 1.0, 4.2), color: 0xc6c2b6, y: 0.5 }]);
  dock.position.set(487, g, -364.1);
  scene.add(dock);
  addWalkable(487, -364.1, 0, 5, 2.1, g + 1.0);
  return table;
}

function buildParkedTrain(scene, table) {
  const cars = [
    buildLegoCaboose(),
    buildLegoBrickCar(3),
    buildLegoBrickCar(4),
    buildLegoCoach(0),
    buildLegoLoco(),
  ];
  const train = new Train('Brick Blocks Factory Train', table, cars, table.L - 5, {});
  train.addToScene(scene);
  return train;
}

// =============================================================================
export function buildLegoFactory(scene) {
  const rng = mulberry32(19580128); // Brick Blocks founding year-ish seed

  const { stackTips } = buildHall(scene);
  buildConveyor(scene, rng);
  buildYard(scene, rng);
  const siding = buildSiding(scene);
  buildParkedTrain(scene, siding);

  // greeters out front by the sign
  const waveArm = minifig(scene, HX - 7, HZ + 30, 0, RED, true);
  minifig(scene, HX + 8, HZ + 30, 0, BLUE, false);

  // colorful puffs from the brick stacks
  const smokers = stackTips.map((s) => {
    const puffs = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshLambertMaterial({
        color: s.color, transparent: true, opacity: 0, flatShading: true,
      });
      const m = new THREE.Mesh(PUFF_GEO, mat);
      m.position.set(s.x, s.y, s.z);
      m.userData = { t: i / 6, max: 1.6 + (i % 3) * 0.35, vx: (i - 2.5) * 0.05 };
      scene.add(m);
      puffs.push(m);
    }
    return { tip: s, puffs };
  });

  let time = 0;
  function update(dt) {
    time += dt;
    if (waveArm) waveArm.rotation.z = -0.7 + Math.sin(time * 2.8) * 0.4;
    for (const em of smokers) {
      for (const p of em.puffs) {
        const u = p.userData;
        u.t += dt / u.max;
        if (u.t >= 1) {
          u.t = 0;
          u.vx = (Math.random() - 0.5) * 0.5;
          p.position.set(em.tip.x, em.tip.y, em.tip.z);
        }
        p.position.y += 1.5 * dt;
        p.position.x += u.vx * dt;
        const sc = 0.4 + u.t * 1.8;
        p.scale.set(sc, sc, sc);
        p.material.opacity = 0.6 * (1 - u.t);
      }
    }
  }

  return {
    places: [
      { name: 'Brick Blocks Factory', x: HX, z: HZ + 18, kind: 'secret' },
    ],
    unlockZones: [
      {
        id: 'lego', x: HX, z: HZ + 18, r: 55, defId: 'lego',
        toast: '🧱 You found the Brick Blocks Factory — Brick Blocks Train unlocked in the spawn menu!',
      },
    ],
    update,
  };
}
