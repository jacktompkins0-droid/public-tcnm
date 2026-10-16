// montana.js — Billings, a real railroad town in its own pocket east of Wyoming.
// The loop runs south of the street. Shops sit on the north side, clear of the rails.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker, addRoomWalls } from './world.js';
import { addBuildingLights } from './nightlife.js';
import { treatChime } from './audio.js';

const BRICK = 0x8d4034;
const BRICK_D = 0x6e3228;
const STONE = 0xb7aa96;
const CREAM = 0xf3ead4;
const WOOD = 0x7a5430;
const WOOD_D = 0x4a301c;
const GREEN = 0x2f6a3a;
const RED = 0x8e2e2a;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n);

function mesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function board(text, bg, fg) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fg;
  ctx.font = 'bold 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshBasicMaterial({ map: tex });
  const side = new THREE.MeshLambertMaterial({ color: WOOD_D });
  return new THREE.Mesh(B(5.4, 1.35, 0.12), [side, side, side, side, face, face]);
}

// Western false-front block. Door faces local +Z. yaw PI turns the door south.
function shop(scene, x, z, yaw, opt) {
  const g = heightAt(x, z);
  const w = opt.w, d = opt.d, h = opt.h, door = opt.door;
  const T = 0.32;
  const parts = [
    { geo: B(w - 0.2, 0.16, d - 0.2), color: 0xd9c7a4, y: 0.08 },
    { geo: B(w, 0.4, d), color: STONE, y: 0.2 },
    { geo: B(w, h, T), color: opt.wall, y: h / 2 + 0.3, z: -d / 2 },
    { geo: B(T, h, d), color: opt.wall, x: -w / 2, y: h / 2 + 0.3 },
    { geo: B(T, h, d), color: opt.wall, x: w / 2, y: h / 2 + 0.3 },
    { geo: B((w - door) / 2, h, T), color: opt.wall, x: -(door + w) / 4, y: h / 2 + 0.3, z: d / 2 },
    { geo: B((w - door) / 2, h, T), color: opt.wall, x: (door + w) / 4, y: h / 2 + 0.3, z: d / 2 },
    { geo: B(door, 0.7, T), color: opt.wall, y: h - 0.15, z: d / 2 },
    { geo: B(door - 0.2, 2.15, 0.08), color: WOOD_D, y: 1.25, z: d / 2 + 0.04 },
    { geo: B(w + 0.4, 0.45, d + 0.3), color: opt.trim, y: h + 0.45 },
    { geo: B(w + 0.15, opt.frontH, 0.28), color: opt.wall, y: h + opt.frontH / 2, z: d / 2 + 0.1 },
  ];
  for (const wx of opt.windows) {
    parts.push({ geo: B(1.15, 1.35, 0.1), color: 0x9fd0e4, x: wx, y: opt.winY, z: d / 2 + 0.08 });
    if (opt.twoFloor) {
      parts.push({ geo: B(1.15, 1.15, 0.1), color: 0xf2e2b0, x: wx, y: opt.winY + 2.5, z: d / 2 + 0.08 });
    }
  }
  for (const p of opt.inside) parts.push(p);
  const group = new THREE.Group();
  group.add(mesh(parts));
  const sign = board(opt.sign, opt.signBg, opt.signFg);
  sign.position.set(0, h + 0.2, d / 2 + 0.32);
  group.add(sign);
  group.position.set(x, g, z);
  group.rotation.y = yaw;
  scene.add(group);
  addRoomWalls(x, z, yaw, w / 2 - 0.05, d / 2 - 0.05, g + h + 0.6, door / 2);
  addWalkable(x, z, yaw, w / 2 - 0.45, d / 2 - 0.45, g + 0.2);
  addBuildingLights(x, z, g, yaw, { w, d, h: h * 0.85, color: 0xffd29a });
}

function grain(scene, x, z) {
  const g = heightAt(x, z);
  const parts = [
    { geo: B(8, 0.4, 6), color: STONE, y: 0.2 },
    { geo: CYL(1.7, 16, 12), color: 0xe6e0d2, x: -2.2, y: 8.2 },
    { geo: CYL(1.7, 16, 12), color: 0xddd6c6, x: 2.2, y: 8.2 },
    { geo: B(6.4, 5.5, 4.2), color: 0xd5cebc, y: 16.2 },
    { geo: B(2.2, 1.6, 0.15), color: 0x8fd0ea, y: 17.2, z: 2.12 },
    { geo: B(1.4, 3.2, 1.4), color: BRICK_D, y: 19.4 },
    { geo: CYL(0.35, 2.2, 8), color: 0x3a3a3e, y: 21.6 },
  ];
  const m = mesh(parts);
  m.position.set(x, g, z);
  scene.add(m);
  addBlocker(x, z, 0, 3.2, 2.4, g + 16);
  const sign = board('BILLINGS GRAIN', '#3a3228', '#f3ead4');
  sign.position.set(x, g + 4.2, z + 3.4);
  scene.add(sign);
}

function street(scene) {
  const z = 4124;
  const parts = [];
  for (let x = 7520; x <= 7740; x += 4) {
    const g = heightAt(x, z);
    parts.push({ geo: B(3.8, 0.12, 3.2), color: x % 8 === 0 ? 0xc2a57a : 0xb89568, x, y: g + 0.08, z });
  }
  // two lamp posts
  for (const x of [7564, 7656]) {
    const g = heightAt(x, z - 2.2);
    parts.push({ geo: CYL(0.08, 3.2, 6), color: 0x2c2c30, x, y: g + 1.6, z: z - 2.2 });
    parts.push({ geo: B(0.45, 0.16, 0.28), color: 0xffe7b0, x, y: g + 3.25, z: z - 2.2 });
  }
  scene.add(mesh(parts));
  const g = heightAt(7606, z);
  addWalkable(7630, z, 0, 110, 1.5, g + 0.16);
}

const SAVE_KEY = 'tcnm_montana';
const SHOES = [[7436, 4188], [7432, 4268], [7488, 4296], [7516, 4178]];
const RACE_START = [7460, 4124];
const RACE_END = [7680, 4320];
const HORSE_LOOP = [[7468, 4196], [7452, 4236], [7478, 4272], [7502, 4232]];

function horseLoop() {
  const seg = [];
  let total = 0;
  for (let i = 0; i < HORSE_LOOP.length; i++) {
    const a = HORSE_LOOP[i], b = HORSE_LOOP[(i + 1) % HORSE_LOOP.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    seg.push({ a, b, len, start: total });
    total += len;
  }
  return { seg, total };
}

function loadMontana() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return { shoes: new Set(s.shoes || []), race: !!s.race };
  } catch (e) {
    return { shoes: new Set(), race: false };
  }
}

function saveMontana(s) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ shoes: [...s.shoes], race: s.race })); } catch (e) {}
}

export function buildMontana(scene) {
  // doors face south, toward the depot, not toward the rails
  shop(scene, 7580, 4152, Math.PI, {
    w: 11, d: 8, h: 6.4, door: 2.4, wall: BRICK, trim: CREAM, frontH: 1.6,
    windows: [-3.2, 3.2], winY: 2.3, twoFloor: true,
    sign: 'REX HOTEL', signBg: '#6e3228', signFg: '#f3ead4',
    inside: [
      { geo: B(3.2, 1.05, 0.8), color: WOOD_D, y: 0.7, z: -1.6 },
      { geo: B(3.3, 0.1, 0.9), color: CREAM, y: 1.25, z: -1.6 },
      { geo: B(1.6, 0.5, 0.7), color: RED, x: -3.2, y: 0.45, z: 0.4 },
      { geo: B(1.4, 0.9, 0.7), color: WOOD, x: 3.4, y: 0.65, z: -2.2 },
    ],
  });
  shop(scene, 7598, 4184, Math.PI, {
    w: 9, d: 7.2, h: 4.4, door: 2.2, wall: CREAM, trim: GREEN, frontH: 2.4,
    windows: [-2.4, 2.4], winY: 2.5, twoFloor: false,
    sign: 'MERCANTILE', signBg: '#2f6a3a', signFg: '#f6f1e4',
    inside: [
      { geo: B(3.4, 1.05, 0.7), color: WOOD, y: 0.7, z: -1.2 },
      { geo: B(0.5, 1.8, 2.4), color: WOOD_D, x: -3.3, y: 1.1, z: -0.4 },
      { geo: B(0.5, 1.8, 2.4), color: WOOD_D, x: 3.3, y: 1.1, z: -0.4 },
      { geo: B(0.7, 0.55, 0.7), color: 0xc4a46a, x: -1.2, y: 1.15, z: -1.1 },
      { geo: B(0.7, 0.55, 0.7), color: 0x8d4034, x: 0.2, y: 1.15, z: -1.2 },
    ],
  });
  street(scene);
  grain(scene, 7688, 4204);
  const sign = board('BILLINGS  ·  MONTANA', '#1e2a24', '#f2c56b');
  const sg = heightAt(7608, 4100);
  sign.position.set(7608, sg + 3.5, 4100);
  scene.add(sign);
  scene.add(mesh([
    { geo: B(0.18, 3.4, 0.18), color: WOOD_D, x: 7582, y: sg + 1.7, z: 4100 },
    { geo: B(0.18, 3.4, 0.18), color: WOOD_D, x: 7634, y: sg + 1.7, z: 4100 },
  ]));

  const save = loadMontana();
  const loop = horseLoop();
  const horse = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  horse.add(mesh([
    { geo: B(0.62, 0.7, 1.55), color: 0x8a5a32, y: 1.25 },
    { geo: B(0.28, 0.55, 0.42), color: 0x6e4528, y: 1.7, z: 0.85 },
    { geo: B(0.32, 0.38, 0.55), color: 0x6e4528, y: 1.95, z: 1.15 },
    { geo: B(0.08, 0.22, 0.08), color: 0x2a2118, x: 0.1, y: 2.15, z: 1.38 },
    { geo: B(0.08, 0.22, 0.08), color: 0x2a2118, x: -0.1, y: 2.15, z: 1.38 },
    { geo: B(0.5, 0.12, 0.7), color: 0x6b2e24, y: 1.62 },
    { geo: B(0.12, 0.35, 0.12), color: 0x3a2a1c, y: 1.35, z: -0.85 },
  ]));
  legL.add(mesh([
    { geo: B(0.14, 0.7, 0.16), color: 0x6e4528, y: -0.35, z: 0.45 },
    { geo: B(0.14, 0.7, 0.16), color: 0x6e4528, y: -0.35, z: -0.45 },
  ]));
  legR.add(mesh([
    { geo: B(0.14, 0.7, 0.16), color: 0x5c3a22, y: -0.35, z: 0.45 },
    { geo: B(0.14, 0.7, 0.16), color: 0x5c3a22, y: -0.35, z: -0.45 },
  ]));
  legL.position.y = 1.05;
  legR.position.y = 1.05;
  horse.add(legL, legR);
  const seat = new THREE.Group();
  seat.position.set(0, 1.15, -0.05);
  horse.add(seat);
  horse.scale.setScalar(1.8);
  scene.add(horse);
  const ride = {
    name: 'prairie horse',
    emoji: '🐴',
    mounts: [seat],
    seat: { x: 0, y: 0.05, z: 0 },
    board: { x: 7488, z: 4210 },
    pose: 'sit',
  };

  const shoes = SHOES.map(([x, z], i) => {
    const y = heightAt(x, z);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 6, 12), new THREE.MeshLambertMaterial({ color: 0xe2c56a })));
    g.position.set(x, y + 0.45, z);
    g.rotation.x = Math.PI / 2;
    g.visible = !save.shoes.has(i);
    scene.add(g);
    return { i, x, z, y: y + 0.45, g };
  });
  const shoeSign = board('FIND 4 SHOES', '#3a2a14', '#f2c56b');
  const sy = heightAt(7448, 4208);
  shoeSign.position.set(7448, sy + 2.2, 4208);
  scene.add(shoeSign);

  function flag(x, z, color, text) {
    const y = heightAt(x, z);
    scene.add(mesh([
      { geo: B(0.12, 3.2, 0.12), color: WOOD_D, x, y: y + 1.6, z },
      { geo: B(1.1, 0.7, 0.08), color, x: x + 0.6, y: y + 2.8, z },
    ]));
    const s = board(text, '#1e2a24', '#f2c56b');
    s.position.set(x, y + 2.1, z + 1.4);
    scene.add(s);
  }
  flag(RACE_START[0], RACE_START[1], 0x2f6a3a, 'RACE START');
  flag(RACE_END[0], RACE_END[1], 0x8e2e2a, 'FINISH');

  let along = 0;
  let raceT = 0;
  let racing = false;

  function scan(px, pz, bestD) {
    let best = null;
    const take = (x, z, r, label, go, rideOnly) => {
      const d = Math.hypot(px - x, pz - z);
      if (d < r && d < bestD && (!best || d < best.d)) best = { d, label, go, ride: rideOnly || null };
    };
    take(horse.position.x, horse.position.z, 3.4, '🐴 Press E — ride the horse', null, ride);
    for (const shoe of shoes) {
      if (!shoe.g.visible) continue;
      take(shoe.x, shoe.z, 2.4, '🥾 Press E — pick up the horseshoe', () => {
        shoe.g.visible = false;
        save.shoes.add(shoe.i);
        saveMontana(save);
        treatChime();
        const left = SHOES.length - save.shoes.size;
        if (left === 0) return { coins: 30, toast: 'Last horseshoe. 30 coins.', ms: 4500 };
        return { toast: `Horseshoe. ${left} left in the pasture.`, ms: 3500 };
      });
    }
    take(RACE_START[0], RACE_START[1], 3.2, racing ? '🏁 Race is on — run to the red flag' : '🏁 Press E — start the prairie race', () => {
      if (racing) return { toast: 'You already started. Run north to the red flag.', ms: 3000 };
      racing = true;
      raceT = 0;
      treatChime();
      return { toast: 'Go! Sprint to the red finish flag.', ms: 3000 };
    });
    if (racing) {
      take(RACE_END[0], RACE_END[1], 4, '🏁 Press E — finish', () => {
        const sec = raceT;
        racing = false;
        const fast = sec <= 16;
        treatChime();
        if (fast && !save.race) {
          save.race = true;
          saveMontana(save);
          return { coins: 30, toast: `${sec.toFixed(1)} seconds. Under 16. 30 coins.`, ms: 5000 };
        }
        if (fast) return { toast: `${sec.toFixed(1)} seconds. You already won the coins.`, ms: 4000 };
        return { toast: `${sec.toFixed(1)} seconds. Beat 16 to win the coins.`, ms: 4500 };
      });
    }
    return best;
  }

  function update(dt) {
    along = (along + dt * 3.2) % loop.total;
    let seg = loop.seg[0];
    for (const s of loop.seg) if (along >= s.start) seg = s;
    const u = (along - seg.start) / (seg.len || 1);
    const x = seg.a[0] + (seg.b[0] - seg.a[0]) * u;
    const z = seg.a[1] + (seg.b[1] - seg.a[1]) * u;
    horse.position.set(x, heightAt(x, z), z);
    horse.rotation.y = Math.atan2(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]);
    const swing = Math.sin(along * 1.4) * 0.45;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    for (const shoe of shoes) {
      if (!shoe.g.visible) continue;
      shoe.g.position.y = shoe.y + Math.sin(along * 0.5 + shoe.i) * 0.06;
    }
    if (racing) raceT += dt;
  }

  return {
    places: [
      { name: 'Billings', x: 7608, z: 4124, kind: 'town' },
    ],
    scan,
    update,
  };
}
