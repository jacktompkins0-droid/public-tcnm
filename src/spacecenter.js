// spacecenter.js — Cape Texas Spaceport: a giant rocket on a launch pad that
// actually lifts off every minute, a steel gantry, mission control with a big
// dish, a tall assembly building, fuel spheres, a rover, and astronauts. The
// Spaceport Line loops around it. Chunky merged vertex-color meshes sharing
// PART_MAT; the rocket flame/smoke get their own bright/translucent materials.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { taperBoxGeo, roofGeo } from './shapes.js';

const WHITE = 0xf6f7f9, OFF = 0xe6e8ec, DARK = 0x2a2a2e, RED = 0xd13b2a;
const STEEL = 0x9aa0a8, CONCRETE = 0x8e9095, GLASS = 0x9fd8f0, GOLD = 0xf2c12e;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const CONE = (r, h, seg = 12) => new THREE.ConeGeometry(r, h, seg);

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// 'CAPE TEXAS SPACEPORT' welcome board (canvas, like beachtown signs)
function boardMesh(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#11203a'; ctx.fillRect(0, 0, 640, 160);
  ctx.strokeStyle = '#f2c12e'; ctx.lineWidth = 7; ctx.strokeRect(8, 8, 624, 144);
  ctx.fillStyle = '#f2c12e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText('🚀 CAPE TEXAS', 320, 58);
  ctx.fillText('SPACEPORT', 320, 108);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x11203a });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(B(7, 1.75, 0.18), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

// a white-suited astronaut minifig (merged), front +Z
function astronaut(gold) {
  return staticMesh([
    { geo: B(0.2, 0.55, 0.22), color: WHITE, x: -0.12, y: 0.28 },      // legs
    { geo: B(0.2, 0.55, 0.22), color: WHITE, x: 0.12, y: 0.28 },
    { geo: B(0.5, 0.6, 0.34), color: WHITE, y: 0.85 },                 // suit torso
    { geo: B(0.34, 0.4, 0.22), color: OFF, y: 0.78, z: -0.26 },        // backpack
    { geo: B(0.15, 0.5, 0.16), color: WHITE, x: -0.33, y: 0.86, rz: 0.2 }, // arms
    { geo: B(0.15, 0.5, 0.16), color: WHITE, x: 0.33, y: 0.86, rz: -0.2 },
    { geo: new THREE.SphereGeometry(0.26, 10, 8), color: gold ? GOLD : WHITE, y: 1.4 }, // helmet
    { geo: B(0.3, 0.18, 0.1), color: 0x14161a, y: 1.4, z: 0.2 },       // visor
  ]);
}

export function buildSpaceCenter(scene) {
  const CX = 650, CZ = 1820;
  const gy = heightAt(CX, CZ);          // ~14 (flat launch-plain pad)

  // ---- launch pad + flame trench ----
  scene.add((() => {
    const m = staticMesh([
      { geo: B(34, 1.2, 34), color: CONCRETE, y: 0.6 },                // big concrete apron
      { geo: B(16, 1.6, 16), color: 0x6f7176, y: 1.4 },                // raised pad
      { geo: B(3.2, 0.6, 12), color: DARK, y: 2.0 },                   // flame trench slot
      // four hold-down legs around the rocket base
      { geo: B(0.7, 3.2, 0.7), color: STEEL, x: 3.2, y: 3.6, z: 3.2 },
      { geo: B(0.7, 3.2, 0.7), color: STEEL, x: -3.2, y: 3.6, z: 3.2 },
      { geo: B(0.7, 3.2, 0.7), color: STEEL, x: 3.2, y: 3.6, z: -3.2 },
      { geo: B(0.7, 3.2, 0.7), color: STEEL, x: -3.2, y: 3.6, z: -3.2 },
    ]);
    m.position.set(CX, gy, CZ);
    return m;
  })());
  addWalkable(CX, CZ, 0, 17, 17, gy + 1.2);

  // ---- the gantry: steel lattice tower beside the pad with a crew arm ----
  scene.add((() => {
    const parts = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      parts.push({ geo: B(0.5, 64, 0.5), color: STEEL, x: sx * 2.4, y: 33, z: sz * 2.4 });
    }
    for (let y = 6; y < 64; y += 6) {                                  // cross braces
      parts.push({ geo: B(5.3, 0.4, 0.4), color: STEEL, y, z: 2.4 });
      parts.push({ geo: B(5.3, 0.4, 0.4), color: STEEL, y, z: -2.4 });
      parts.push({ geo: B(0.4, 0.4, 5.3), color: STEEL, x: 2.4, y });
      parts.push({ geo: B(0.4, 0.4, 5.3), color: STEEL, x: -2.4, y });
    }
    parts.push({ geo: B(9, 1.0, 1.6), color: 0xb04a32, x: -5.5, y: 52, z: 0 }); // crew access arm
    parts.push({ geo: B(0.4, 14, 0.4), color: 0xd1342a, y: 71 });              // lightning rod
    const m = staticMesh(parts);
    m.position.set(CX + 11, gy + 1.4, CZ);
    return m;
  })());
  addBlocker(CX + 11, CZ, 0, 3, 3, gy + 20);

  // ---- the rocket (its own group so update() can fly it) ----
  const rocketGroup = new THREE.Group();
  const body = staticMesh([
    { geo: C(4, 28, 16), color: WHITE, y: 14 },                        // first stage
    { geo: C(4.05, 1.6, 16), color: DARK, y: 28.6 },                   // interstage
    { geo: C(3, 16, 16), color: WHITE, y: 37.4 },                      // second stage
    { geo: taperBoxGeo(6, 6, 3.4, 3.4, 6), color: OFF, y: 48, rx: Math.PI / 2 }, // payload taper (round-ish)
    { geo: C(1.7, 5, 14), color: WHITE, y: 53.5 },                     // capsule
    { geo: CONE(1.7, 4.5, 14), color: RED, y: 58.2 },                  // nose cone
    // red accent bands + a blue cheat stripe
    { geo: C(4.06, 1.4, 16), color: RED, y: 5 },
    { geo: C(3.02, 1.2, 16), color: RED, y: 33 },
    { geo: C(4.06, 1.0, 16), color: 0x2b6fb0, y: 22 },
    // four fins at the base
    { geo: taperBoxGeo(0.5, 5.5, 0.5, 2.2, 5), color: RED, x: 4.2, y: 3.5, rz: -0.18 },
    { geo: taperBoxGeo(0.5, 5.5, 0.5, 2.2, 5), color: RED, x: -4.2, y: 3.5, rz: 0.18 },
    { geo: taperBoxGeo(0.5, 5.5, 0.5, 2.2, 5), color: RED, z: 4.2, y: 3.5, rx: 0.18 },
    { geo: taperBoxGeo(0.5, 5.5, 0.5, 2.2, 5), color: RED, z: -4.2, y: 3.5, rx: -0.18 },
    // engine nozzles
    { geo: CONE(1.0, 2.0, 10), color: DARK, x: 1.6, y: 0.4, rx: Math.PI },
    { geo: CONE(1.0, 2.0, 10), color: DARK, x: -1.6, y: 0.4, rx: Math.PI },
    { geo: CONE(1.0, 2.0, 10), color: DARK, z: 1.6, y: 0.4, rx: Math.PI },
    { geo: CONE(1.0, 2.0, 10), color: DARK, y: 0.4, rx: Math.PI },
  ]);
  rocketGroup.add(body);
  // engine flame (own bright material; hidden until launch)
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a1a, transparent: true, opacity: 0.92, fog: false });
  const flame = new THREE.Mesh(CONE(3.2, 14, 12), flameMat);
  flame.position.y = -7.5;
  flame.rotation.x = Math.PI;        // point the flame downward
  flame.visible = false;
  rocketGroup.add(flame);
  const PAD_Y = gy + 2.2;            // rocket base rests here
  rocketGroup.position.set(CX, PAD_Y, CZ);
  scene.add(rocketGroup);

  // ground smoke cloud at the pad during liftoff (own translucent material)
  const smokeMat = new THREE.MeshLambertMaterial({ color: 0xdadde2, transparent: true, opacity: 0.0, flatShading: true });
  const smoke = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 8), smokeMat);
  smoke.scale.set(1, 0.45, 1);
  smoke.position.set(CX, gy + 2.0, CZ);
  scene.add(smoke);

  // ---- mission control: low building + dome + giant dish + antenna ----
  scene.add((() => {
    const m = staticMesh([
      { geo: B(18, 6, 12), color: OFF, y: 3 },                         // building
      { geo: B(18.4, 1.6, 12.4), color: STEEL, y: 6.2 },              // roof cap
      { geo: B(16, 1.8, 0.3), color: GLASS, y: 4.2, z: 6.05 },        // window strip
      { geo: new THREE.SphereGeometry(3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), color: WHITE, y: 7, x: 5 }, // dome
      // satellite dish on a pylon
      { geo: C(0.5, 5, 8), color: STEEL, x: -7, y: 8, z: -3 },
      { geo: CONE(3.4, 1.6, 16), color: WHITE, x: -7, y: 11.2, z: -3, rx: -0.7 },
      { geo: B(0.18, 0.18, 2.2), color: DARK, x: -7, y: 12, z: -1.6, rx: -0.7 }, // feed horn
      { geo: B(0.3, 12, 0.3), color: 0xd1342a, x: 8, y: 12, z: -4 },  // antenna mast
    ]);
    m.position.set(CX + 80, gy, CZ - 50);
    return m;
  })());
  addBlocker(CX + 80, CZ - 50, 0, 9, 6, gy + 6);

  // ---- the VAB: a tall white assembly building ----
  scene.add((() => {
    const m = staticMesh([
      { geo: B(30, 46, 30), color: WHITE, y: 23 },
      { geo: roofGeo(30.4, 4, 30.4), color: STEEL, y: 46 },
      { geo: B(12, 30, 0.6), color: 0x3a4658, y: 15, z: 15.1 },       // big door
      { geo: B(31, 3, 31), color: 0x2b6fb0, y: 40 },                  // blue band near top
      { geo: B(31, 3, 31), color: 0x2b6fb0, y: 8 },                   // blue band near bottom
    ]);
    m.position.set(CX - 95, gy, CZ + 60);
    return m;
  })());
  addBlocker(CX - 95, CZ + 60, 0, 15, 15, gy + 44);

  // ---- two fuel spheres on stands ----
  for (const [ox, oz] of [[70, 60], [88, 60]]) {
    scene.add((() => {
      const m = staticMesh([
        { geo: C(3.4, 4, 12), color: STEEL, y: 2 },
        { geo: new THREE.SphereGeometry(5, 14, 12), color: WHITE, y: 9 },
        { geo: C(5.05, 1.2, 14), color: 0xd1342a, y: 9 },             // red equator band
      ]);
      m.position.set(CX + ox, gy, CZ + oz);
      return m;
    })());
    addBlocker(CX + ox, CZ + oz, 0, 5, 5, gy + 14);
  }

  // ---- a moon rover ----
  scene.add((() => {
    const m = staticMesh([
      { geo: B(3.2, 0.5, 2.0), color: GOLD, y: 1.1 },                 // chassis
      { geo: B(1.4, 0.8, 1.6), color: OFF, y: 1.8, z: -0.4 },         // body
      { geo: CONE(1.2, 0.4, 12), color: STEEL, y: 2.6, z: 0.6, rx: -0.8 }, // little dish
      ...[[-1.3, 0.85], [1.3, 0.85], [-1.3, -0.85], [1.3, -0.85]].map(([x, z]) =>
        ({ geo: C(0.5, 0.4, 10), color: DARK, x, z, y: 0.5, rz: Math.PI / 2 })),
    ]);
    m.position.set(CX + 22, gy, CZ - 6);
    m.rotation.y = 0.6;
    return m;
  })());

  // ---- astronauts standing around the pad ----
  for (const [ox, oz, g] of [[10, 8, true], [13, 4, false], [-9, 10, false], [24, -10, true]]) {
    const a = astronaut(g);
    a.position.set(CX + ox, gy + 1.2, CZ + oz);
    a.rotation.y = Math.atan2(CX - (CX + ox), CZ - (CZ + oz)); // face the rocket
    scene.add(a);
  }

  // ---- welcome board by the south station ----
  // (named welcomeBoard so it doesn't clash with function board() below)
  const welcomeBoard = boardMesh();
  welcomeBoard.position.set(CX, gy + 3.2, CZ - 150);
  scene.add(welcomeBoard);

  // ---- ORBITAL SPACE STATION (high above the launch plain) -------------------
  // A walkable station you can actually step onto after riding the rocket.
  const STX = CX + 160, STZ = CZ + 50;
  const STY = gy + 340;                     // deck height in the sky
  const stationGroup = new THREE.Group();
  stationGroup.position.set(STX, STY, STZ);
  // central hub + docking collar + solar wings + modules
  stationGroup.add(staticMesh([
    // core habitat ring
    { geo: C(9, 5, 18), color: WHITE, y: 2.5 },
    { geo: C(9.15, 0.8, 18), color: 0x2b6fb0, y: 4.2 },
    { geo: C(9.15, 0.8, 18), color: RED, y: 0.9 },
    // docking corridor (rocket parks at -X end)
    { geo: C(2.2, 14, 12), color: STEEL, x: -14, y: 2.5, rz: Math.PI / 2 },
    { geo: C(2.6, 1.2, 12), color: GOLD, x: -21, y: 2.5, rz: Math.PI / 2 }, // docking ring
    { geo: B(4, 0.4, 4), color: DARK, x: -22, y: 0.4 },
    // lab modules
    { geo: B(8, 4.2, 5), color: OFF, x: 12, y: 2.4 },
    { geo: B(8.2, 0.5, 5.2), color: 0x2b6fb0, x: 12, y: 4.6 },
    { geo: B(5, 4.2, 8), color: OFF, z: 12, y: 2.4 },
    { geo: B(5.2, 0.5, 8.2), color: RED, z: 12, y: 4.6 },
    // cupola / observation dome
    { geo: new THREE.SphereGeometry(3.2, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), color: GLASS, y: 5.2, x: 4 },
    // solar arrays
    { geo: B(22, 0.2, 8), color: 0x1a3a6e, x: 0, y: 6, z: -18 },
    { geo: B(22, 0.2, 8), color: 0x1a3a6e, x: 0, y: 6, z: 18 },
    { geo: B(0.4, 0.4, 12), color: STEEL, y: 6, z: -12 },
    { geo: B(0.4, 0.4, 12), color: STEEL, y: 6, z: 12 },
    // antenna / dish
    { geo: C(0.35, 6, 8), color: STEEL, x: 14, y: 7, z: -4 },
    { geo: CONE(2.8, 1.2, 14), color: WHITE, x: 14, y: 10.5, z: -4, rx: -0.6 },
    // deck lights
    { geo: B(0.4, 0.4, 0.4), color: GOLD, x: -6, y: 5.5, z: -6 },
    { geo: B(0.4, 0.4, 0.4), color: GOLD, x: 6, y: 5.5, z: -6 },
    { geo: B(0.4, 0.4, 0.4), color: GOLD, x: -6, y: 5.5, z: 6 },
    { geo: B(0.4, 0.4, 0.4), color: GOLD, x: 6, y: 5.5, z: 6 },
    // main walk deck slab (local y=0 is deck top under feet after group pos)
    { geo: B(28, 0.6, 28), color: 0x6a6e76, y: -0.2 },
    { geo: B(26, 0.08, 26), color: 0x8e929a, y: 0.12 },
  ]));
  // a couple of astronauts on the station
  for (const [ox, oz] of [[4, 3], [-3, -5], [8, -2]]) {
    const a = astronaut(ox > 0);
    a.position.set(ox, 0, oz);
    a.rotation.y = Math.random() * Math.PI * 2;
    stationGroup.add(a);
  }
  // floating "TCNM ORBITAL LAB" board
  {
    const canvas = document.createElement('canvas');
    canvas.width = 640; canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0a1830'; ctx.fillRect(0, 0, 640, 160);
    ctx.strokeStyle = '#3de0ff'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 624, 144);
    ctx.fillStyle = '#3de0ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText('🛰 TCNM ORBITAL LAB', 320, 80);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const side = new THREE.MeshLambertMaterial({ color: 0x0a1830 });
    const face = new THREE.MeshLambertMaterial({ map: tex });
    const sign = new THREE.Mesh(B(10, 2.5, 0.2), [side, side, side, side, face, face]);
    sign.position.set(0, 9, -10);
    stationGroup.add(sign);
  }
  scene.add(stationGroup);
  // player can walk the station deck (high walkable floor)
  addWalkable(STX, STZ, 0, 13, 13, STY);
  // soft walls so you don't stroll into the void too easily
  addBlocker(STX + 12, STZ, 0, 4.2, 2.8, STY + 5);
  addBlocker(STX, STZ + 12, 0, 2.8, 4.2, STY + 5);

  // ---- rocket mission state -------------------------------------------------
  // pad  → auto show launch, OR player boards
  // mission: countdown → climb → coast to station → dock → (player walks) →
  //          return climb-down → land at pad
  let phase = 'pad';   // pad | countdown | climb | coast | dock | return | land | autoClimb | gone
  let t = 0;
  let passenger = null; // { player, scene } while someone is riding
  let autoTimer = 0;

  const DOCK = {
    // rocket base position when docked at the station collar
    x: STX - 28, y: STY - 8, z: STZ,
  };
  const SEAT = { x: 0, y: 52.5, z: 0 }; // inside the capsule (local to rocket)

  function resetOnPad() {
    rocketGroup.position.set(CX, PAD_Y, CZ);
    rocketGroup.rotation.set(0, 0, 0);
    rocketGroup.visible = true;
    flame.visible = false;
    smokeMat.opacity = 0;
    smoke.scale.set(1, 0.45, 1);
    phase = 'pad';
    t = 0;
  }

  function startCountdown() {
    phase = 'countdown';
    t = 0;
    flame.visible = true;
  }

  function startAutoLaunch() {
    phase = 'autoClimb';
    t = 0;
    flame.visible = true;
  }

  // smooth ease for flight paths
  function smoothstep(a, b, x) {
    const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }

  function flyToward(tx, ty, tz, speed, dt) {
    const p = rocketGroup.position;
    const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const step = Math.min(dist, speed * dt);
    p.x += (dx / dist) * step;
    p.y += (dy / dist) * step;
    p.z += (dz / dist) * step;
    // gentle lean into the flight direction
    rocketGroup.rotation.z = (dx / dist) * 0.12;
    rocketGroup.rotation.x = (-dz / dist) * 0.08;
    return dist - step;
  }

  function update(dt) {
    t += dt;
    autoTimer += dt;
    flame.scale.y = 1 + Math.sin(t * 28) * 0.18;

    if (phase === 'pad') {
      // ambient auto-launch only when nobody is using the rocket
      if (!passenger && autoTimer > 55) {
        autoTimer = 0;
        startAutoLaunch();
      }
    } else if (phase === 'countdown') {
      // hold on pad with flame, then go
      smokeMat.opacity = Math.min(0.8, t * 0.4);
      smoke.scale.setScalar(1 + t * 0.35);
      if (t > 3.2) { phase = 'climb'; t = 0; }
    } else if (phase === 'climb') {
      // blast straight up first
      const v = 18 + t * 14;
      rocketGroup.position.y += v * dt;
      smokeMat.opacity = Math.max(0, 0.7 - t * 0.15);
      smoke.scale.setScalar(1 + t * 0.6);
      if (rocketGroup.position.y > PAD_Y + 120) {
        phase = 'coast'; t = 0;
        smokeMat.opacity = 0;
      }
    } else if (phase === 'coast') {
      // arc over to the station dock
      const left = flyToward(DOCK.x, DOCK.y, DOCK.z, 55 + t * 8, dt);
      if (left < 2) {
        rocketGroup.position.set(DOCK.x, DOCK.y, DOCK.z);
        rocketGroup.rotation.set(0, 0, 0);
        flame.visible = false;
        phase = 'dock';
        t = 0;
      }
    } else if (phase === 'dock') {
      // wait for player to hop off / back on. If empty too long, fly home alone.
      if (!passenger && t > 90) {
        phase = 'return'; t = 0; flame.visible = true;
      }
    } else if (phase === 'return') {
      // leave station, fly back above the pad, then land
      const midY = Math.max(rocketGroup.position.y, PAD_Y + 160);
      const targetY = t < 4 ? midY : PAD_Y + 40;
      const left = flyToward(CX, targetY, CZ, 50 + t * 6, dt);
      if (t > 4 && left < 8 && rocketGroup.position.y < PAD_Y + 50) {
        phase = 'land'; t = 0;
      }
    } else if (phase === 'land') {
      flame.visible = true;
      const left = flyToward(CX, PAD_Y, CZ, 22, dt);
      smokeMat.opacity = Math.min(0.55, (1 - left / 40) * 0.55);
      if (left < 0.4) {
        resetOnPad();
        // passenger stays aboard until they press E at the pad
        if (passenger) phase = 'pad';
      }
    } else if (phase === 'autoClimb') {
      // unmanned show: blast off and vanish, then roll out a fresh rocket
      const v = 5 + t * 11;
      rocketGroup.position.y += v * dt;
      smokeMat.opacity = Math.max(0, 0.75 - t * 0.12);
      smoke.scale.setScalar(1 + t * 0.5);
      if (rocketGroup.position.y - PAD_Y > 480) {
        phase = 'gone'; t = 0;
        flame.visible = false;
        smokeMat.opacity = 0;
        rocketGroup.visible = false;
      }
    } else if (phase === 'gone') {
      if (t > 14) {
        resetOnPad();
        autoTimer = 0;
      }
    }
  }

  function canBoardPad() {
    return !passenger && (phase === 'pad') && rocketGroup.visible;
  }
  function canBoardStation() {
    return !passenger && phase === 'dock';
  }
  function canExitRocket() {
    // hop off at the station, or after a full return to the pad
    return !!passenger && (phase === 'dock' || (phase === 'pad' && rocketGroup.position.y <= PAD_Y + 0.5));
  }

  function board(player, scn, from) {
    if (passenger) return false;
    if (from === 'station') {
      if (phase !== 'dock') return false;
    } else if (!canBoardPad()) return false;

    passenger = { player, scene: scn };
    rocketGroup.add(player.group);
    player.group.position.set(SEAT.x, SEAT.y, SEAT.z);
    player.group.rotation.set(0, 0, 0);
    player.group.visible = false;
    player.vel.set(0, 0, 0);
    if (from === 'station') {
      // return trip
      phase = 'return';
      t = 0;
      flame.visible = true;
    } else {
      startCountdown();
    }
    return true;
  }

  function tryExit(player, scn) {
    if (!canExitRocket()) return null;
    rocketGroup.remove(player.group);
    scn.add(player.group);
    player.group.visible = true;
    player.vel.set(0, 0, 0);
    const where = phase === 'dock' ? 'station' : 'pad';
    if (where === 'station') {
      player.group.position.set(STX - 6, STY, STZ);
    } else {
      player.spawn(CX + 12, CZ + 10);
    }
    passenger = null;
    return where;
  }

  function hasPassenger() { return !!passenger; }
  function getPhase() { return phase; }

  return {
    update,
    board,
    tryExit,
    canBoardPad,
    canBoardStation,
    canExitRocket,
    hasPassenger,
    getPhase,
    rocketGroup,
    pad: { x: CX, z: CZ, y: PAD_Y },
    station: { x: STX, y: STY, z: STZ },
    places: [
      { name: 'The Big Rocket', x: CX, z: CZ, kind: 'secret' },
      { name: 'Spaceport VAB', x: CX - 95, z: CZ + 60, kind: 'secret' },
      { name: 'Orbital Lab', x: STX, z: STZ, kind: 'secret' },
    ],
  };
}
