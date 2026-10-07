// monsterarena.js — the HOUSTON MONSTER ARENA: a floodlit dirt stadium on the
// coastal plain northeast of downtown Houston where monster trucks run a
// never-ending stunt show. A bowl of packed grandstands (a cheering crowd) rings
// an oval dirt floor with two big dirt take-off ramps, a center jump-pile of junk
// cars + a school bus the trucks fly over, and a crush-lane of cars a crusher
// truck flattens. Big landings kick up dust and set off flame jets + fireworks; a
// giant jumbotron calls the action and four light towers blaze overhead. The
// standalone Monster Truck Arena ring railway circles the whole bowl, so you can
// ride the Monster Truck Express right up to it and watch from an open car.
//
// Style matches the rest of the game: chunky flat-shaded meshes merged onto the
// shared PART_MAT, a few animated groups, and an update(dt) run by main's frame
// loop. Returns { places, update }. Built synchronously like houston.js/aspen.js.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp, lerp } from './util.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { wedgeGeo } from './shapes.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const CONE = (r, h, seg = 10) => new THREE.ConeGeometry(r, h, seg);

// palette
const DIRT = 0x8a5a30, DIRT_D = 0x6f4724, DIRT_DD = 0x5a3a1e;
const CONCRETE = 0x9a958c, CONCRETE_D = 0x6f6a62;
const STEEL = 0x9aa0a8, DARK = 0x222428, GOLD = 0xf2c12e;

// arena center — must match SITES.arena.center & ARENA_POINTS in route.js
const CX = 2900, CZ = 1050;

// ramp / jump profile (distance from center along the X show-axis)
const RAMP_OUT = 30, RAMP_LIP = 18, LIP_Y = 5.0, APEX = 4.2;

// the BOTH-styles roster: fun made-up Texas trucks AND classic monster trucks
const TRUCK_STYLES = [
  { name: 'Lone Star Crusher', body: 0x1b3a6b, accent: 0xd23b2a, emblem: GOLD },     // navy + red, Texas
  { name: 'Gulf Monster',      body: 0x12a39a, accent: 0xff7a1a, emblem: 0xffe08a }, // teal + orange, Gulf
  { name: 'Bone Crusher',      body: 0x26262a, accent: 0xe6e8ec, emblem: 0xf2f3f5 }, // black + bone (classic)
  { name: 'Inferno',           body: 0xd23b2a, accent: 0xf2a01a, emblem: 0xffcf3a }, // red + flames (classic)
  { name: 'Maximum Overkill',  body: 0x5b2a86, accent: 0x9be23b, emblem: 0x9be23b }, // purple + green (classic)
];

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// the 'HOUSTON MONSTER ARENA' marquee board (canvas texture, like the spaceport)
function marqueeBoard() {
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 200;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#11203a'; ctx.fillRect(0, 0, 768, 200);
  ctx.strokeStyle = '#f2c12e'; ctx.lineWidth = 9; ctx.strokeRect(10, 10, 748, 180);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c12e'; ctx.font = 'bold 52px Arial Black, Arial, sans-serif';
  ctx.fillText('HOUSTON MONSTER ARENA', 384, 68);
  ctx.fillStyle = '#e23b2a'; ctx.font = 'bold 40px Arial Black, Arial, sans-serif';
  ctx.fillText('🔥 MONSTER TRUCK SHOW 🔥', 384, 140);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x11203a });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(B(24, 6.25, 0.4), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

// one merged grandstand bank built in LOCAL space (+Z faces the arena center,
// rows climb toward -Z and up), then placed at (wx,wz) and turned to face center.
function buildStand(scene, wx, wz, yaw, length, rows, gy, rng) {
  const parts = [];
  const step = 2.3, riseStep = 1.35;
  const depth = rows * step, height = rows * riseStep;
  const benchCols = [0x2c6fb0, 0xd23b2a, 0xf2c12e, 0xe6e8ec, 0x2e9e4f];
  const crowdCols = [0xe23b4e, 0x2c8fc4, 0xffd23b, 0x7bc950, 0xff9f3b, 0xe6e8ec, 0x9b59b6, 0xff6f91];
  const skin = [0xe8b48a, 0xc98a5a, 0xf0c8a0, 0x8a5a3a];
  // front kerb wall between the floor and the first row
  parts.push({ geo: B(length + 2, 1.6, 1.0), color: CONCRETE_D, x: 0, y: gy + 0.8, z: 1.2 });
  for (let r = 0; r < rows; r++) {
    const lz = -r * step;
    const ly = gy + 0.7 + r * riseStep;
    parts.push({ geo: B(length, riseStep + 0.2, step * 0.98), color: r % 2 ? CONCRETE : CONCRETE_D, x: 0, y: ly, z: lz }); // step
    parts.push({ geo: B(length * 0.99, 0.28, 0.55), color: benchCols[r % benchCols.length], x: 0, y: ly + riseStep / 2 + 0.16, z: lz + 0.25 }); // bench
    const n = Math.floor(length / 1.5);
    const baseY = ly + riseStep / 2 + 0.3;
    for (let i = 0; i < n; i++) {
      if (rng() > 0.62) continue; // sparse fill — reads as a crowd, far fewer tris
      const px = -length / 2 + 0.9 + i * 1.5 + (rng() - 0.5) * 0.4;
      parts.push({ geo: B(0.6, 0.95, 0.5), color: crowdCols[(i * 5 + r * 3) % crowdCols.length], x: px, y: baseY + 0.48, z: lz + 0.05 }); // body
      parts.push({ geo: B(0.44, 0.42, 0.42), color: skin[(i + r) % skin.length], x: px, y: baseY + 1.15, z: lz + 0.05 }); // head
    }
  }
  parts.push({ geo: B(length + 2, height + 2.4, 0.8), color: CONCRETE_D, x: 0, y: gy + height / 2, z: -depth + 0.4 }); // back wall
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.set(wx, 0, wz);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  // oriented blocker, centered at the bank's middle (offset back along local -Z)
  const bx = wx - Math.sin(yaw) * (depth / 2), bz = wz - Math.cos(yaw) * (depth / 2);
  addBlocker(bx, bz, yaw, length / 2 + 1, depth / 2, gy + height);
}

// a crushable junk car — ONE merged mesh, origin at ground so scale.y flattens it
function junkCar(color) {
  const w = 1.9, len = 4.4;
  const parts = [
    { geo: B(w, 0.95, len), color, y: 0.95 },
    { geo: B(w * 0.92, 0.8, len * 0.5), color: 0x3a3f46, y: 1.7, z: -0.2 },
    { geo: B(w * 0.86, 0.5, len * 0.46), color: 0x6f7886, y: 1.72, z: -0.2 },
    { geo: B(w, 0.2, 0.5), color: 0x5a4030, y: 1.45, z: len * 0.42 },
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    parts.push({ geo: CYL(0.5, 0.5, 0.42, 8), color: DARK, x: sx * (w / 2), y: 0.5, z: sz * (len / 2 - 0.7), rz: Math.PI / 2 });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

// a monster truck: a Group (body mesh + 4 spinnable wheel meshes), origin at the
// ground contact so it sits on the floor and pitches about its wheels.
function buildTruck(style) {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const bw = 3.0, bl = 4.8, bh = 1.6, WR = 1.5;
  const bodyParts = [
    { geo: B(bw, bh, bl), color: style.body, y: 2.6 },                         // body
    { geo: B(bw * 0.96, 1.0, bl * 0.5), color: style.body, y: 3.6, z: -0.3 },  // cab hump
    { geo: B(bw * 0.9, 0.7, bl * 0.46), color: 0x0e1014, y: 3.66, z: -0.3 },   // dark cab glass
    { geo: B(bw + 0.04, 0.5, bl * 0.7), color: style.accent, y: 2.95 },        // accent stripe
    { geo: B(bw * 1.04, 0.5, 0.4), color: 0xb0b6bd, y: 2.3, z: bl / 2 + 0.1 }, // push bar
    { geo: CYL(0.16, 0.16, 1.2, 6), color: 0xc9ccd2, x: -0.55, y: 4.35, z: -0.3 }, // stacks
    { geo: CYL(0.16, 0.16, 1.2, 6), color: 0xc9ccd2, x: 0.55, y: 4.35, z: -0.3 },
    // roll cage
    { geo: B(0.16, 1.3, 0.16), color: STEEL, x: -bw * 0.42, y: 3.7, z: 0.9 },
    { geo: B(0.16, 1.3, 0.16), color: STEEL, x: bw * 0.42, y: 3.7, z: 0.9 },
    { geo: B(bw * 0.84, 0.16, 0.16), color: STEEL, y: 4.3, z: 0.9 },
    // a little door emblem so each truck has character
    { geo: B(0.06, 0.85, 0.85), color: style.emblem, x: -(bw / 2 + 0.02), y: 2.75, z: 0.25, ry: 0.785 },
    { geo: B(0.06, 0.85, 0.85), color: style.emblem, x: (bw / 2 + 0.02), y: 2.75, z: 0.25, ry: 0.785 },
  ];
  const body = new THREE.Mesh(mergeParts(bodyParts), PART_MAT);
  body.castShadow = true;
  g.add(body);
  // one shared huge-tire geometry (chunky tread lugs), axle along X
  const wheelGeo = mergeParts([
    { geo: CYL(WR, WR, 1.0, 12), color: 0x17181b, rz: Math.PI / 2 },
    { geo: CYL(WR * 0.45, WR * 0.45, 1.06, 8), color: 0xb7bcc2, rz: Math.PI / 2 },
    ...Array.from({ length: 8 }, (_, k) => {
      const a = (k / 8) * Math.PI * 2;
      return { geo: B(0.34, 0.5, 1.08), color: 0x0d0e10, y: Math.cos(a) * WR, z: Math.sin(a) * WR, rx: a };
    }),
  ]);
  const wheels = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const wm = new THREE.Mesh(wheelGeo, PART_MAT);
    wm.castShadow = true;
    wm.position.set(sx * (bw / 2 + 0.35), WR, sz * (bl / 2 - 0.4));
    g.add(wm);
    wheels.push(wm);
  }
  return { group: g, wheels };
}

// height above the floor at distance dx from center along the X show-axis
function profileY(dx) {
  const a = Math.abs(dx);
  if (a >= RAMP_OUT) return 0;
  if (a >= RAMP_LIP) return ((RAMP_OUT - a) / (RAMP_OUT - RAMP_LIP)) * LIP_Y;
  const t = a / RAMP_LIP; // 1 at lip, 0 at center
  return LIP_Y + (1 - t * t) * APEX;
}

export function buildMonsterArena(scene) {
  const gy = heightAt(CX, CZ);      // ~3.0 — the level arena pad (SITES.arena)
  const rng = mulberry32(0x4A1207C5); // stable crowd layout

  // ---- the dirt floor (oval slab + churned ruts) ----
  {
    const parts = [{ geo: B(178, 0.5, 134), color: DIRT, x: CX, y: gy + 0.05, z: CZ }];
    const r2 = mulberry32(0x3A12C0E1);
    for (let i = 0; i < 30; i++) {
      const px = CX + (r2() - 0.5) * 152, pz = CZ + (r2() - 0.5) * 112;
      parts.push({ geo: B(4 + r2() * 9, 0.14, 2 + r2() * 5), color: r2() > 0.5 ? DIRT_D : DIRT_DD, x: px, y: gy + 0.32, z: pz, ry: r2() * Math.PI });
    }
    scene.add(staticMesh(parts));
    addWalkable(CX, CZ, 0, 86, 64, gy + 0.3);
  }

  // ---- grandstands ringing the bowl (N long, E & W medium, S split for the gate) ----
  const yawTo = (x, z) => Math.atan2(CX - x, CZ - z); // local +Z → toward center
  buildStand(scene, CX, CZ - 64, yawTo(CX, CZ - 64), 116, 12, gy, rng);          // North
  buildStand(scene, CX + 84, CZ, yawTo(CX + 84, CZ), 100, 11, gy, rng);          // East
  buildStand(scene, CX - 84, CZ, yawTo(CX - 84, CZ), 100, 11, gy, rng);          // West
  buildStand(scene, CX - 34, CZ + 63, yawTo(CX - 34, CZ + 63), 48, 10, gy, rng); // South-west half
  buildStand(scene, CX + 34, CZ + 63, yawTo(CX + 34, CZ + 63), 48, 10, gy, rng); // South-east half

  // ---- the show props: two dirt ramps, the center jump-pile, the crush lane ----
  const showStatics = [];
  // West ramp (high ridge → +X, toward center) and East ramp (high ridge → -X)
  showStatics.push({ geo: wedgeGeo(16, LIP_Y, 12), color: DIRT_D, x: CX - 24, y: gy + LIP_Y / 2, z: CZ, ry: -Math.PI / 2 });
  showStatics.push({ geo: wedgeGeo(16, LIP_Y, 12), color: DIRT_D, x: CX + 24, y: gy + LIP_Y / 2, z: CZ, ry: Math.PI / 2 });
  // a couple of "whoops" (small dirt humps) out toward the rollout ends
  for (const wx of [CX - 48, CX + 48]) showStatics.push({ geo: CYL(2.4, 2.4, 12, 8), color: DIRT_D, x: wx, y: gy + 0.2, z: CZ, rz: Math.PI / 2 });
  scene.add(staticMesh(showStatics));
  addBlocker(CX - 24, CZ, 0, 6, 8, gy + LIP_Y);
  addBlocker(CX + 24, CZ, 0, 6, 8, gy + LIP_Y);

  // center jump-pile: a junk-car stack + a school bus the trucks soar over
  {
    const parts = [
      // school bus
      { geo: B(3.0, 2.4, 9.0), color: 0xf2b800, x: CX, y: gy + 1.2, z: CZ - 1 },
      { geo: B(3.04, 0.7, 9.04), color: 0x2a2a2e, x: CX, y: gy + 2.2, z: CZ - 1 },
      { geo: B(3.06, 1.0, 7.2), color: 0x8fd0e6, x: CX, y: gy + 1.5, z: CZ - 1 }, // windows
      // stacked wrecks on top
      { geo: B(2.0, 1.2, 4.4), color: 0x9e3b2e, x: CX - 0.5, y: gy + 3.0, z: CZ + 2.0, ry: 0.3 },
      { geo: B(2.0, 1.1, 4.2), color: 0x356a8a, x: CX + 0.6, y: gy + 4.0, z: CZ + 1.4, ry: -0.4 },
    ];
    // bus wheels
    for (const sx of [-1, 1]) for (const bz of [-3, 3]) parts.push({ geo: CYL(0.6, 0.6, 0.45, 8), color: DARK, x: CX + sx * 1.5, y: gy + 0.6, z: CZ - 1 + bz, rz: Math.PI / 2 });
    scene.add(staticMesh(parts));
    addBlocker(CX, CZ, 0, 2.4, 5.0, gy + 4.5);
  }

  // crush lane: a row of cars (south of the jump lane) the crusher truck flattens
  const crushLane = [];
  for (let i = 0; i < 5; i++) {
    const c = junkCar([0x9e3b2e, 0x3f6f8f, 0xb5a23a, 0x6f7f5a, 0x8a4f6f][i]);
    c.position.set(CX - 30 + i * 15, gy, CZ + 38);
    c.rotation.y = Math.PI / 2;
    scene.add(c);
    crushLane.push(c);
  }

  // ---- four light towers at the corners ----
  {
    const parts = [];
    const lampParts = []; // bright lamp faces on their own non-fog material
    for (const [lx, lz] of [[CX - 104, CZ - 80], [CX + 104, CZ - 80], [CX - 104, CZ + 80], [CX + 104, CZ + 80]]) {
      const lg = heightAt(lx, lz);
      const dx = Math.sign(CX - lx), dz = Math.sign(CZ - lz);
      parts.push({ geo: B(1.5, 30, 1.5), color: 0x4a4d52, x: lx, y: lg + 15, z: lz });
      parts.push({ geo: B(7, 3.4, 1.2), color: 0x35383d, x: lx + dx * 1.8, y: lg + 28, z: lz + dz * 1.8 }); // housing
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        lampParts.push({ geo: B(1.7, 1.3, 0.3), color: 0xfff6cf, x: lx + dx * 2.4 + (c - 1) * 1.9, y: lg + 27.3 + r * 1.4, z: lz + dz * 2.4 });
      }
      addBlocker(lx, lz, 0, 1.1, 1.1, lg + 12);
    }
    scene.add(staticMesh(parts));
    const lampMesh = new THREE.Mesh(mergeParts(lampParts), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    scene.add(lampMesh);
  }

  // ---- facade: flagpoles + pennants ringing the outside (gate gap on the south) ----
  {
    const parts = [];
    const cols = [0xd23b2a, 0xf2c12e, 0x2c6fb0, 0x2e9e4f, 0xe6e8ec];
    const N = 22;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const x = CX + Math.cos(a) * 112, z = CZ + Math.sin(a) * 92;
      if (z > CZ + 72 && Math.abs(x - CX) < 18) continue; // leave the south gate clear
      parts.push({ geo: B(0.5, 9, 0.5), color: 0x4d5056, x, y: gy + 4.5, z });
      parts.push({ geo: B(0.06, 1.3, 1.8), color: cols[i % cols.length], x, y: gy + 8.1, z: z + 0.95, ry: a });
      parts.push({ geo: new THREE.SphereGeometry(0.3, 6, 5), color: GOLD, x, y: gy + 9.2, z });
    }
    scene.add(staticMesh(parts));
  }

  // ---- the south gate arch + the big marquee, facing the station ----
  {
    const ex = CX, ez = CZ + 72;
    scene.add(staticMesh([
      { geo: B(5, 16, 5), color: 0x7a3b2a, x: ex - 13, y: gy + 8, z: ez },
      { geo: B(5, 16, 5), color: 0x7a3b2a, x: ex + 13, y: gy + 8, z: ez },
      { geo: B(31, 4, 5), color: 0x8a4634, x: ex, y: gy + 17, z: ez },
      { geo: B(31, 2, 5), color: GOLD, x: ex, y: gy + 19.2, z: ez },
    ]));
    addBlocker(ex - 13, ez, 0, 2.5, 2.5, gy + 16);
    addBlocker(ex + 13, ez, 0, 2.5, 2.5, gy + 16);
    const board = marqueeBoard();
    board.position.set(ex, gy + 22.6, ez);
    scene.add(board);
  }

  // ---- Pit Row: a few parked trucks + a sign, just north of the bowl (2nd stop) ----
  {
    const parked = [];
    for (let i = 0; i < 3; i++) {
      const t = buildTruck(TRUCK_STYLES[i + 2]);
      t.group.position.set(CX - 22 + i * 22, gy, CZ - 98);
      t.group.rotation.y = Math.PI;
      scene.add(t.group);
      parked.push(t);
    }
    scene.add((() => {
      const m = staticMesh([
        { geo: B(0.5, 5, 0.5), color: 0x4d5056, x: CX - 30, y: gy + 2.5, z: CZ - 92 },
        { geo: B(0.5, 5, 0.5), color: 0x4d5056, x: CX + 30, y: gy + 2.5, z: CZ - 92 },
        { geo: B(62, 3, 0.4), color: 0x11203a, x: CX, y: gy + 6, z: CZ - 92 },
        { geo: B(58, 0.4, 0.5), color: GOLD, x: CX, y: gy + 7.3, z: CZ - 92 },
      ]);
      return m;
    })());
  }

  // ---- jumbotron at the north end (canvas screen on a steel frame) ----
  const jbx = CX, jbz = CZ - 72;
  scene.add(staticMesh([
    { geo: B(2, 26, 2), color: STEEL, x: jbx - 11, y: gy + 13, z: jbz },
    { geo: B(2, 26, 2), color: STEEL, x: jbx + 11, y: gy + 13, z: jbz },
    { geo: B(26, 2, 2), color: STEEL, x: jbx, y: gy + 25, z: jbz },
    { geo: B(23, 13, 1.2), color: 0x111317, x: jbx, y: gy + 18, z: jbz + 0.8 },
  ]));
  addBlocker(jbx, jbz, 0, 12, 1.6, gy + 24);
  const jbCanvas = document.createElement('canvas');
  jbCanvas.width = 512; jbCanvas.height = 288;
  const jbCtx = jbCanvas.getContext('2d');
  const jbTex = new THREE.CanvasTexture(jbCanvas);
  jbTex.colorSpace = THREE.SRGBColorSpace;
  const jbScreen = new THREE.Mesh(new THREE.PlaneGeometry(21, 11.8), new THREE.MeshBasicMaterial({ map: jbTex }));
  jbScreen.position.set(jbx, gy + 18, jbz + 1.5); // plane normal +Z → faces the arena
  scene.add(jbScreen);
  const JB_MSGS = ['BIG AIR!!!', 'FREESTYLE!', 'CRUSH IT!', 'GO BIG!', 'CROWD GOES WILD', 'MONSTER MAYHEM'];
  let jbI = 0, jbScore = 1370;
  const drawJumbo = () => {
    jbCtx.fillStyle = '#0a0c12'; jbCtx.fillRect(0, 0, 512, 288);
    jbCtx.textAlign = 'center'; jbCtx.textBaseline = 'middle';
    jbCtx.fillStyle = '#f2c12e'; jbCtx.font = 'bold 34px Arial Black, Arial, sans-serif';
    jbCtx.fillText('HOUSTON MONSTER ARENA', 256, 44);
    jbCtx.fillStyle = '#e23b2a'; jbCtx.font = 'bold 58px Arial Black, Arial, sans-serif';
    jbCtx.fillText(JB_MSGS[jbI % JB_MSGS.length], 256, 150);
    jbCtx.fillStyle = '#7bff5a'; jbCtx.font = 'bold 30px monospace';
    jbCtx.fillText('AIR TIME ' + String(jbScore % 100000).padStart(5, '0'), 256, 226);
    for (let i = 0; i < 16; i++) { jbCtx.fillStyle = i % 2 ? '#f2c12e' : '#11203a'; jbCtx.fillRect(i * 32, 268, 32, 20); }
    jbTex.needsUpdate = true;
  };
  drawJumbo();

  // ---- effects pools: dust, fireworks, flame jets ----
  const dust = [];
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xbcaa86, transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 6), mat);
    m.visible = false; scene.add(m);
    dust.push({ m, mat, t: 1 });
  }
  let dustIdx = 0;
  const spawnDust = (x, y, z) => {
    const d = dust[dustIdx]; dustIdx = (dustIdx + 1) % dust.length;
    d.m.position.set(x, y + 0.7, z); d.m.visible = true; d.t = 0;
  };

  const FW_COLS = [0xff3b6b, 0x3bc8ff, 0xffd23b, 0x7bff5a, 0xff8a1a, 0xb46bff];
  const fireworks = [];
  for (let i = 0; i < 6; i++) {
    const burst = [];
    for (let k = 0; k < 16; k++) {
      const ph = (k / 16) * Math.PI * 2, el = ((k % 4) - 1.5) * 0.5;
      burst.push({ geo: B(0.5, 0.5, 0.5), color: 0xffffff, x: Math.cos(ph) * Math.cos(el), y: Math.sin(el), z: Math.sin(ph) * Math.cos(el) });
    }
    const mat = new THREE.MeshBasicMaterial({ color: FW_COLS[i], transparent: true, opacity: 0, fog: false, depthWrite: false });
    const m = new THREE.Mesh(mergeParts(burst), mat);
    m.visible = false; scene.add(m);
    fireworks.push({ m, mat, t: 1 });
  }
  let fwIdx = 0;
  const spawnFirework = (x, z, y) => {
    const f = fireworks[fwIdx]; fwIdx = (fwIdx + 1) % fireworks.length;
    f.m.position.set(x, y, z); f.m.scale.setScalar(1); f.m.visible = true; f.t = 0;
  };

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const flames = [];
  for (const [fx, fz] of [[CX - 20, CZ - 3], [CX + 20, CZ - 3], [CX - 20, CZ + 3], [CX + 20, CZ + 3]]) {
    const m = new THREE.Mesh(CONE(1.6, 7, 10), flameMat);
    m.position.set(fx, gy + 3.5, fz); m.visible = false; scene.add(m);
    flames.push(m);
  }
  let flameT = 1;
  const fireFlames = () => { flameT = 0; for (const f of flames) f.visible = true; };

  // ---- the trucks: 3 ramp-jumpers, 2 freestylers, 1 crusher ----
  const jumpers = [];
  const jLanes = [-7, 0, 7], jSpeed = [0.085, 0.07, 0.095], jPhase = [0, 0.37, 0.72];
  for (let i = 0; i < 3; i++) {
    const fx = buildTruck(TRUCK_STYLES[i]);
    scene.add(fx.group);
    jumpers.push({ fx, lane: jLanes[i], speed: jSpeed[i], phase: jPhase[i], prevA: 99 });
  }
  const freestyle = [];
  const fDefs = [
    { cx: CX - 52, cz: CZ - 34, r: 12, spin: 1.1, style: 3 },
    { cx: CX + 52, cz: CZ + 30, r: 11, spin: -1.3, style: 4 },
  ];
  for (const d of fDefs) {
    const fx = buildTruck(TRUCK_STYLES[d.style]);
    scene.add(fx.group);
    freestyle.push({ fx, ...d, ang: d.spin > 0 ? 0 : 2.0, dustT: 0.6 });
  }
  const crusherFx = buildTruck(TRUCK_STYLES[2]);
  scene.add(crusherFx.group);
  const crusher = { fx: crusherFx, t: 0, dir: 1 };

  // ---- the show clock & finale ----
  let jbTimer = 0;
  let showT = 0, finaleT = -1, finaleSpawn = 0;

  function update(dt) {
    // jumbotron text cycles a few times a second
    jbTimer += dt;
    if (jbTimer > 0.6) { jbTimer = 0; jbI++; jbScore += 137; drawJumbo(); }

    // ramp jumpers: charge the ramp, fly over the pile, land, turn, repeat
    for (const j of jumpers) {
      j.phase = (j.phase + dt * j.speed) % 1;
      const fwd = j.phase < 0.5;                                 // moving +X this half?
      const u = fwd ? j.phase / 0.5 : 1 - (j.phase - 0.5) / 0.5; // triangle 0→1→0
      const x = lerp(CX - 56, CX + 56, u);
      const dir = fwd ? 1 : -1;
      const dx = x - CX, a = Math.abs(dx);
      const yy = profileY(dx);
      const slope = (profileY(dx + dir * 1.5) - profileY(dx - dir * 1.5)) / 3; // along-travel
      const airborne = a < RAMP_LIP;
      const g = j.fx.group;
      g.position.set(x, gy + yy, CZ + j.lane);
      g.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;       // nose along travel
      g.rotation.x = clamp(-Math.atan(slope), -0.5, 0.6) + (airborne ? Math.sin(j.phase * 60) * 0.03 : 0);
      g.rotation.z = airborne ? Math.sin(j.phase * 9 + j.lane) * 0.12 : 0;
      const ws = (airborne ? 6 : 13) * dir;
      for (const w of j.fx.wheels) w.rotation.x += ws * dt;
      // landing: was over the pile, now crossing the far lip back outward
      if (j.prevA < RAMP_LIP && a >= RAMP_LIP) {
        spawnDust(x, gy, CZ + j.lane);
        spawnFirework(CX + (j.lane * 2), CZ, gy + 22 + Math.abs(j.lane));
        if (Math.abs(j.lane) < 3) fireFlames();                 // the big center jumps fire the flames
      }
      j.prevA = a;
    }

    // freestylers: rip donuts in the corners, throwing dust
    for (const f of freestyle) {
      f.ang += dt * f.spin;
      const x = f.cx + Math.cos(f.ang) * f.r, z = f.cz + Math.sin(f.ang) * f.r;
      const g = f.fx.group;
      g.position.set(x, gy, z);
      g.rotation.y = Math.atan2(-Math.sin(f.ang) * f.spin, Math.cos(f.ang) * f.spin);
      g.rotation.x = 0;
      g.rotation.z = Math.sin(f.ang) * 0.16 * Math.sign(f.spin);
      for (const w of f.fx.wheels) w.rotation.x += 16 * dt;
      f.dustT -= dt;
      if (f.dustT <= 0) { spawnDust(x, gy, z); f.dustT = 0.45; }
    }

    // crusher: grind slowly along the crush lane, flattening each car it passes
    crusher.t += dt * crusher.dir * 0.055;
    if (crusher.t >= 1) { crusher.t = 1; crusher.dir = -1; for (const c of crushLane) c.scale.y = 1; }
    else if (crusher.t <= 0) { crusher.t = 0; crusher.dir = 1; for (const c of crushLane) c.scale.y = 1; }
    const cxp = lerp(CX - 34, CX + 34, crusher.t);
    const cg = crusher.fx.group;
    cg.position.set(cxp, gy, CZ + 38);
    cg.rotation.y = crusher.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    cg.rotation.x = Math.sin(showT * 8) * 0.04;
    for (const w of crusher.fx.wheels) w.rotation.x += 5 * crusher.dir * dt;
    for (const c of crushLane) {
      if (Math.abs(c.position.x - cxp) < 2.2 && c.scale.y > 0.3) {
        c.scale.y = Math.max(0.28, c.scale.y - dt * 1.6);
        if (c.scale.y < 0.6 && c.scale.y > 0.5) spawnDust(c.position.x, gy, c.position.z);
      }
    }

    // periodic GRAND FINALE — a flurry of fireworks + flame jets
    showT += dt;
    if (showT > 26) { showT = 0; finaleT = 0; finaleSpawn = 0; fireFlames(); }
    if (finaleT >= 0) {
      finaleT += dt; finaleSpawn += dt;
      if (finaleSpawn > 0.28) {
        finaleSpawn = 0;
        spawnFirework(CX + Math.sin(finaleT * 5) * 70, CZ + Math.cos(finaleT * 7) * 50, gy + 20 + ((finaleT * 9) % 8));
      }
      if (finaleT > 4) finaleT = -1;
    }

    // advance the effect pools
    for (const d of dust) {
      if (d.t >= 1) continue;
      d.t += dt * 1.6;
      const s = 0.6 + d.t * 3.4;
      d.m.scale.set(s, s * 0.7, s);
      d.m.position.y += dt * 1.4;
      d.mat.opacity = 0.6 * (1 - d.t);
      if (d.t >= 1) d.m.visible = false;
    }
    for (const f of fireworks) {
      if (f.t >= 1) continue;
      f.t += dt * 0.9;
      f.m.scale.setScalar(1 + f.t * 16);
      f.m.position.y += dt * 2.2;
      f.mat.opacity = Math.max(0, 0.95 * (1 - f.t));
      if (f.t >= 1) f.m.visible = false;
    }
    if (flameT < 1) {
      flameT += dt * 1.1;
      const op = Math.sin(Math.min(flameT, 1) * Math.PI);
      flameMat.opacity = op * 0.9;
      for (const f of flames) { f.scale.y = 0.5 + op * 1.3; f.scale.x = f.scale.z = 0.7 + op * 0.5; }
      if (flameT >= 1) for (const f of flames) f.visible = false;
    }
  }

  return {
    places: [
      { name: 'Monster Truck Arena', x: CX, z: CZ, kind: 'town' },
      { name: 'Pit Row', x: CX, z: CZ - 98, kind: 'secret' },
      { name: 'The Crush Pile', x: CX, z: CZ, kind: 'secret' },
    ],
    update,
  };
}
