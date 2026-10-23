// sidefun.js — three small things to do:
// loaf hunt at the Bandera fairgrounds, feed a bison in Wyoming, snow cones at the beach.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt } from './world.js';
import { treatChime } from './audio.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, seg = 8) => new THREE.CylinderGeometry(r, r, h, seg);
const SAVE_KEY = 'tcnm_sidefun';

const LOAVES = [
  [1772, -214],
  [1776, -228],
  [1794, -208],
  [1758, -218],
  [1804, -244],
];
const HAY = [6092, 4364];
const BISON = [6108, 4374];
const CONE = [2624, -90];
const BELL = [1588, -95];
const PHOTO = [820, 560];
const FLAVORS = [
  { name: 'cherry', color: 0xe24b6a },
  { name: 'blue raspberry', color: 0x3a6ad4 },
  { name: 'lime', color: 0x7dce4a },
];

function mesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

function sign(scene, x, z, yaw, text) {
  const y = heightAt(x, z);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2a160c';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f3e2c4';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshBasicMaterial({ map: tex });
  const side = new THREE.MeshLambertMaterial({ color: 0x4e3420 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 0.12), [side, side, side, side, face, face]);
  board.position.set(x, y + 2.4, z);
  board.rotation.y = yaw;
  scene.add(board);
  scene.add(mesh([
    { geo: B(0.14, 2.5, 0.14), color: 0x4e3420, x: x - 1.7, y: y + 1.25, z },
    { geo: B(0.14, 2.5, 0.14), color: 0x4e3420, x: x + 1.7, y: y + 1.25, z },
  ]));
}

function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      loaves: new Set(s.loaves || []),
      bison: !!s.bison,
      cones: new Set(s.cones || []),
      bell: !!s.bell,
      photo: !!s.photo,
    };
  } catch (e) {
    return { loaves: new Set(), bison: false, cones: new Set(), bell: false, photo: false };
  }
}

function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      loaves: [...save.loaves],
      bison: save.bison,
      cones: [...save.cones],
      bell: !!save.bell,
      photo: !!save.photo,
    }));
  } catch (e) {}
}

export function buildSideFun(scene) {
  const save = loadSave();
  const loaves = [];
  LOAVES.forEach(([x, z], i) => {
    const y = heightAt(x, z) + 0.85;
    const g = new THREE.Group();
    g.add(mesh([
      { geo: new THREE.SphereGeometry(0.28, 8, 6), color: 0xe8c07a, sx: 1.7, sy: 0.72, sz: 0.95 },
      { geo: B(0.55, 0.04, 0.03), color: 0xc45a32, y: 0.16 },
    ]));
    g.position.set(x, y, z);
    g.rotation.y = i * 0.7;
    g.visible = !save.loaves.has(i);
    scene.add(g);
    loaves.push({ i, x, z, y, g });
  });
  sign(scene, 1762, -196, 0.4, 'LOAF HUNT');

  const hayY = heightAt(HAY[0], HAY[1]);
  const hay = new THREE.Group();
  hay.add(mesh([
    { geo: CYL(0.55, 0.28, 8), color: 0xc6a24a, y: 0.16 },
    { geo: CYL(0.4, 0.24, 8), color: 0xe2c56a, y: 0.36 },
    { geo: CYL(0.22, 0.2, 8), color: 0xf0d48a, y: 0.54 },
  ]));
  hay.position.set(HAY[0], hayY, HAY[1]);
  scene.add(hay);
  sign(scene, HAY[0] + 4, HAY[1] - 3, -0.5, 'FEED THE BISON');

  const bison = new THREE.Group();
  bison.add(mesh([
    { geo: B(1.25, 1.0, 2.2), color: 0x6a4a32, y: 1.15 },
    { geo: B(0.55, 0.55, 0.22), color: 0x4a3424, y: 1.7, z: -1.05 },
    { geo: B(0.2, 0.65, 0.2), color: 0x4a3424, x: 0.38, y: 0.5, z: 0.7 },
    { geo: B(0.2, 0.65, 0.2), color: 0x4a3424, x: -0.38, y: 0.5, z: 0.7 },
    { geo: B(0.2, 0.65, 0.2), color: 0x4a3424, x: 0.38, y: 0.5, z: -0.7 },
    { geo: B(0.2, 0.65, 0.2), color: 0x4a3424, x: -0.38, y: 0.5, z: -0.7 },
  ]));
  const head = mesh([
    { geo: B(0.7, 0.62, 0.72), color: 0x5a3e2a, z: 0.35 },
    { geo: B(0.16, 0.22, 0.1), color: 0x2a1c14, x: 0.18, y: 0.12, z: 0.7 },
    { geo: B(0.16, 0.22, 0.1), color: 0x2a1c14, x: -0.18, y: 0.12, z: 0.7 },
  ]);
  head.position.set(0, 1.55, 1.15);
  bison.add(head);
  bison.position.set(BISON[0], heightAt(BISON[0], BISON[1]), BISON[1]);
  bison.rotation.y = -0.8;
  scene.add(bison);

  const scoops = FLAVORS.map((f) => mesh([
    { geo: new THREE.SphereGeometry(0.28, 8, 6), color: f.color, y: 1.55 },
  ]));
  const cart = new THREE.Group();
  cart.add(mesh([
    { geo: B(1.5, 0.9, 0.9), color: 0xf7f1e4, y: 0.85 },
    { geo: B(1.7, 0.12, 1.15), color: 0xc45a32, y: 1.32 },
    { geo: B(1.55, 0.08, 0.9), color: 0xffffff, y: 1.72, z: -0.15 },
    { geo: B(1.55, 0.08, 0.9), color: 0xe24b6a, y: 1.8, z: -0.15 },
    { geo: new THREE.ConeGeometry(0.16, 0.42, 7), color: 0xf3e2c4, y: 1.22 },
    { geo: CYL(0.16, 0.12, 8), color: 0x222226, x: 0.5, y: 0.22, z: 0.32, rz: Math.PI / 2 },
    { geo: CYL(0.16, 0.12, 8), color: 0x222226, x: -0.5, y: 0.22, z: 0.32, rz: Math.PI / 2 },
    { geo: CYL(0.16, 0.12, 8), color: 0x222226, x: 0.5, y: 0.22, z: -0.32, rz: Math.PI / 2 },
    { geo: CYL(0.16, 0.12, 8), color: 0x222226, x: -0.5, y: 0.22, z: -0.32, rz: Math.PI / 2 },
  ]));
  for (const s of scoops) cart.add(s);
  cart.position.set(CONE[0], heightAt(CONE[0], CONE[1]), CONE[1]);
  scene.add(cart);
  sign(scene, CONE[0], CONE[1] - 3.2, 0, 'SNOW CONES');

  const bellY = heightAt(BELL[0], BELL[1]);
  const bell = new THREE.Group();
  bell.add(mesh([
    { geo: B(0.16, 2.4, 0.16), color: 0x4e3420, y: 1.2 },
    { geo: new THREE.SphereGeometry(0.34, 8, 6), color: 0xd4a017, y: 2.55, sy: 0.8 },
    { geo: CYL(0.05, 0.35, 6), color: 0x3a3a3e, y: 2.15 },
  ]));
  bell.position.set(BELL[0], bellY, BELL[1]);
  scene.add(bell);
  sign(scene, BELL[0] + 3.2, BELL[1] + 1.5, 0.6, 'RING THE BELL');

  const photoY = heightAt(PHOTO[0], PHOTO[1]);
  const photo = mesh([
    { geo: B(0.12, 1.6, 0.12), color: 0x222226, x: -0.7, y: 0.8 },
    { geo: B(0.12, 1.6, 0.12), color: 0x222226, x: 0.7, y: 0.8 },
    { geo: B(1.8, 1.05, 0.08), color: 0x111114, y: 1.7 },
  ]);
  photo.position.set(PHOTO[0], photoY, PHOTO[1]);
  scene.add(photo);
  sign(scene, PHOTO[0], PHOTO[1] - 3, 0.2, 'F1 PHOTO');
  let flash = 0;

  let flavor = 0;
  let nod = 0;
  let t = 0;
  function showScoop() {
    scoops.forEach((s, i) => { s.visible = i === flavor; });
  }
  showScoop();

  function scan(x, z, bestD) {
    let best = null;
    const take = (px, pz, reach, label, go) => {
      const d = Math.hypot(px - x, pz - z);
      if (d < reach && d < bestD && (!best || d < best.d)) {
        best = { d, label, go };
        bestD = d;
      }
    };
    for (const loaf of loaves) {
      if (!loaf.g.visible) continue;
      take(loaf.x, loaf.z, 2.6, '🍞 Press E — pick up a loaf', () => {
        loaf.g.visible = false;
        save.loaves.add(loaf.i);
        writeSave(save);
        treatChime();
        const left = LOAVES.length - save.loaves.size;
        if (left === 0) {
          return { coins: 15, toast: '🍞 Last loaf! Bonus coins. You found them all.', ms: 5000 };
        }
        return { coins: 5, toast: `🍞 Got a loaf! ${left} left around the fairgrounds.`, ms: 4000 };
      });
    }
    take(HAY[0], HAY[1], 3.6, '🦬 Press E — feed the bison', () => {
      nod = 1.4;
      treatChime();
      if (!save.bison) {
        save.bison = true;
        writeSave(save);
        return { coins: 8, toast: '🦬 He munches the hay. 8 coins.', ms: 4000 };
      }
      return { toast: '🦬 He already ate. He still nods hello.', ms: 3500 };
    });
    take(CONE[0], CONE[1], 4, '🍧 Press E — get a snow cone', () => {
      const f = FLAVORS[flavor];
      const nice = f.name[0].toUpperCase() + f.name.slice(1);
      const first = !save.cones.has(flavor);
      if (first) {
        save.cones.add(flavor);
        writeSave(save);
      }
      flavor = (flavor + 1) % FLAVORS.length;
      showScoop();
      treatChime();
      if (first) return { coins: 4, toast: `🍧 ${nice} snow cone!`, ms: 3500 };
      return { toast: `🍧 ${nice}. Cold and sweet.`, ms: 3000 };
    });
    take(BELL[0], BELL[1], 3.4, '🔔 Press E — ring the station bell', () => {
      treatChime();
      bell.rotation.z = 0.35;
      if (!save.bell) {
        save.bell = true;
        writeSave(save);
        return { coins: 6, toast: '🔔 The bell rings over Bandera. 6 coins.', ms: 4000 };
      }
      return { toast: '🔔 It rings again.', ms: 2500 };
    });
    take(PHOTO[0], PHOTO[1], 3.6, '🏎 Press E — stand for an F1 photo', () => {
      flash = 0.35;
      treatChime();
      if (!save.photo) {
        save.photo = true;
        writeSave(save);
        return { coins: 5, toast: '🏎 Click. You are on the F1 photo board. 5 coins.', ms: 4000 };
      }
      return { toast: '🏎 Another photo. The board keeps the first one.', ms: 3000 };
    });
    return best;
  }

  function update(dt) {
    t += dt;
    for (const loaf of loaves) {
      if (!loaf.g.visible) continue;
      loaf.g.position.y = loaf.y + Math.sin(t * 2 + loaf.i) * 0.08;
      loaf.g.rotation.y += dt * 0.6;
    }
    if (nod > 0) {
      nod = Math.max(0, nod - dt);
      bison.rotation.x = Math.sin((1.4 - nod) * 9) * 0.18 * Math.min(1, nod * 3);
    } else {
      bison.rotation.x = 0;
    }
    hay.rotation.y = Math.sin(t * 0.4) * 0.05;
    if (bell.rotation.z > 0.01) bell.rotation.z *= Math.max(0, 1 - dt * 3);
    else bell.rotation.z = Math.sin(t * 2.2) * 0.02;
    if (flash > 0) flash = Math.max(0, flash - dt);
  }

  return { scan, update };
}
