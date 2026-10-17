// usgp.js — the USGP Special. A race-weekend train on the main line.
// It runs through October 26, then it leaves. At night the bulbs glow
// the same way the Liberty Bullet's running lights do.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { buildHudson, buildHudsonTender, buildHudsonCoach } from './stock5.js';

const RED = 0xdc0000, WHITE = 0xf4f4f6, BLACK = 0x141416, GOLD = 0xffd100;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  return mesh;
}

function addRunLight(group, lights, x, y, z, color, r = 0.09) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(r, 6, 5),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }),
  );
  m.position.set(x, y, z);
  group.add(m);
  lights.push(m);
}

function addLightString(group, lights, xOff, y, z0, z1, step = 0.75) {
  const cols = [0xff2a2a, 0xfff4c8, 0xffd100];
  const n = Math.max(1, Math.round((z1 - z0) / step));
  for (const side of [-1, 1]) {
    for (let i = 0; i <= n; i++) addRunLight(group, lights, side * xOff, y, z0 + i * step, cols[i % 3]);
  }
}

let _board = null;
function headboardTexture() {
  if (_board) return _board;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#111114'; ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#e10600'; ctx.fillRect(0, 0, 512, 28); ctx.fillRect(0, 228, 512, 28);
  ctx.fillStyle = '#f4f4f6';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px Arial Black, Arial, sans-serif';
  ctx.fillText('USGP', 256, 118);
  ctx.fillStyle = '#ffd100';
  ctx.font = 'bold 36px Arial, sans-serif';
  ctx.fillText('LEAVES OCT 26', 256, 188);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  _board = tex;
  return tex;
}

let _check = null;
function checkeredTexture() {
  if (_check) return _check;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  const s = 16;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#111114' : '#f4f4f6';
      ctx.fillRect(x * s, y * s, s, s);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  _check = tex;
  return tex;
}

function addFlank(group, tex, y, z, w, h, xOff) {
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    p.position.set(s * xOff, y, z);
    p.rotation.y = s * Math.PI / 2;
    group.add(p);
  }
}

function dress(car, lights, z0, z1, y) {
  addLightString(car.group, lights, 1.22, y, z0, z1);
  car.group.userData.runLights = lights;
  return car;
}

export function buildUsgpConsist() {
  const loco = buildHudson({ body: RED, trim: BLACK, stripe: WHITE });
  const lg = loco.group;
  lg.add(bodyMesh([
    { geo: B(2.18, 0.06, 8.6), color: GOLD, y: 2.05, z: 0.6 },
    { geo: B(2.18, 0.06, 8.6), color: BLACK, y: 1.68, z: 0.6 },
  ]));
  const hb = new THREE.Mesh(B(1.55, 0.85, 0.1), new THREE.MeshBasicMaterial({ map: headboardTexture() }));
  hb.position.set(0, 2.55, 5.98);
  lg.add(hb);
  const locoLights = [];
  addLightString(lg, locoLights, 1.18, 1.55, -3.4, 4.2, 0.7);
  addRunLight(lg, locoLights, 0, 2.55, 6.08, 0xfff2c0, 0.16);
  lg.userData.runLights = locoLights;

  const tender = buildHudsonTender({ body: RED, trim: BLACK, stripe: WHITE });
  addFlank(tender.group, checkeredTexture(), 1.55, 0, 4.4, 0.55, 1.32);
  const tenderLights = [];
  dress(tender, tenderLights, -2.6, 2.6, 1.6);

  const coaches = [0, 1].map(() => {
    const c = buildHudsonCoach({ body: RED, trim: BLACK, stripe: WHITE, band: 0x1a1c22 });
    addFlank(c.group, headboardTexture(), 2.35, 0, 3.2, 1.15, 1.36);
    addFlank(c.group, checkeredTexture(), 1.55, 0, 6.2, 0.42, 1.34);
    const lights = [];
    dress(c, lights, -5.0, 5.0, 3.35);
    return c;
  });

  return [loco, tender, ...coaches];
}

// On the rails now. Last day is October 26 — after that it has left.
export function isUsgpSeason(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  return m === 10 && day >= 16 && day <= 26;
}

export function updateUsgpLights(trains, dayness) {
  const night = 1 - (dayness == null ? 1 : dayness);
  const lightLevel = 0.12 + 0.88 * Math.max(0, (night - 0.22) / 0.78);
  if (!trains) return;
  for (const e of trains) {
    if (!e.def || !e.def.isUsgp) continue;
    for (const car of e.train.cars) {
      const lights = car.group.userData.runLights;
      if (lights) for (const L of lights) L.material.opacity = lightLevel;
    }
  }
}
