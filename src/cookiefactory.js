// cookiefactory.js — COOKIE FACTORY, on dry ground between the Bandera
// fairgrounds and the bay. Center [1720,-400]. The harbor spur is ~140m east,
// the bay water starts at z=-470, the fairgrounds pad is ~190m south.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addBlocker, addWalkable, addRoomWalls } from './world.js';
import { taperBoxGeo } from './shapes.js';
import { treatChime } from './audio.js';

export const COOKIE_AT = { x: 1720, z: -400 };

const CREAM = 0xf4e7c8;
const BROWN = 0x6b3a22;
const CHOC = 0x3a2416;
const COOKIE = 0xd9a45a;
const CHIP = 0x4a2c18;
const WHITE = 0xf7f2e8;
const RED = 0xc4452d;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n);

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function signMesh() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6b3a22';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f2c56b';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#fff8ea';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillText('COOKIE', 256, 52);
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText('FACTORY', 256, 112);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: BROWN });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(B(6.4, 2.0, 0.16), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

function buildHall(scene, g) {
  const { x: hx, z: hz } = COOKIE_AT;
  const W = 20, D = 12, H = 6.2, T = 0.38, DOOR = 3.2;
  const parts = [
    { geo: B(W - 0.4, 0.18, D - 0.4), color: 0xe7d3ae, y: 0.1 },
    { geo: B(W, H, T), color: CREAM, y: H / 2, z: -D / 2 },
    { geo: B(T, H, D), color: CREAM, x: -W / 2, y: H / 2 },
    { geo: B(T, H, D), color: CREAM, x: W / 2, y: H / 2 },
    { geo: B((W - DOOR) / 2, H, T), color: CREAM, x: -(DOOR + W) / 4, y: H / 2, z: D / 2 },
    { geo: B((W - DOOR) / 2, H, T), color: CREAM, x: (DOOR + W) / 4, y: H / 2, z: D / 2 },
    { geo: B(DOOR, 1.1, T), color: CREAM, y: H - 0.55, z: D / 2 },
    { geo: B(DOOR - 0.3, 3.2, 0.12), color: CHOC, y: 1.7, z: D / 2 + 0.02 },
    { geo: B(14, 1.5, 0.16), color: 0x9fd0e4, y: 4.3, z: D / 2 + 0.04 },
    { geo: B(14, 1.5, 0.16), color: 0x9fd0e4, y: 4.3, z: -D / 2 - 0.04 },
    { geo: B(0.16, 1.5, 8), color: 0x9fd0e4, x: W / 2 + 0.04, y: 4.3 },
    { geo: B(0.16, 1.5, 8), color: 0x9fd0e4, x: -W / 2 - 0.04, y: 4.3 },
    { geo: taperBoxGeo(21.2, 13.4, 11, 5.2, 2.3), color: BROWN, y: 7.35 },
    { geo: B(4.4, 0.28, 1.6), color: 0xd8c4a2, y: 0.16, z: D / 2 + 0.9 },
    // big oven against the back wall, mouth glowing
    { geo: B(4.4, 3.2, 2.2), color: 0x2c2c30, x: -2, y: 1.7, z: -2.2 },
    { geo: B(4.6, 0.35, 2.4), color: BROWN, x: -2, y: 3.4, z: -2.2 },
    { geo: B(2.2, 1.3, 0.16), color: 0x1a1a1c, x: -2, y: 1.5, z: -1.05 },
    // mixing bowls
    { geo: CYL(1.15, 1.5, 12), color: 0xc0c4cc, x: 3.2, y: 0.85, z: -2 },
    { geo: CYL(0.85, 0.35, 12), color: COOKIE, x: 3.2, y: 1.7, z: -2 },
    { geo: CYL(0.9, 1.3, 12), color: 0xc0c4cc, x: 5.6, y: 0.75, z: -1.2 },
    { geo: CYL(0.6, 0.3, 12), color: 0x8a4b28, x: 5.6, y: 1.5, z: -1.2 },
    // packing table with cookie boxes
    { geo: B(4.2, 0.9, 1.5), color: 0x8a6244, x: 3.4, y: 0.55, z: 2.2 },
    { geo: B(4.3, 0.1, 1.6), color: WHITE, x: 3.4, y: 1.05, z: 2.2 },
    { geo: B(0.7, 0.45, 0.7), color: RED, x: 2.4, y: 1.32, z: 2.2 },
    { geo: B(0.7, 0.45, 0.7), color: 0xe7b84a, x: 3.4, y: 1.32, z: 2.1 },
    { geo: B(0.7, 0.45, 0.7), color: BROWN, x: 4.4, y: 1.32, z: 2.3 },
  ];
  // candy-stripe awning over the door
  for (let i = 0; i < 6; i++) {
    parts.push({
      geo: B(0.62, 0.12, 1.5),
      color: i % 2 ? WHITE : RED,
      x: -1.55 + i * 0.62, y: 3.7, z: D / 2 + 0.7, rx: 0.22,
    });
  }
  // chimney, striped, back-west corner
  for (let i = 0; i < 7; i++) {
    parts.push({
      geo: CYL(0.85, 1.7, 10),
      color: i % 2 ? WHITE : BROWN,
      x: -7.2, y: 0.85 + i * 1.7, z: -3.4,
    });
  }
  parts.push({ geo: CYL(1.05, 0.4, 10), color: CHOC, x: -7.2, y: 12.1, z: -3.4 });

  const hall = staticMesh(parts);
  hall.position.set(hx, g, hz);
  scene.add(hall);
  addRoomWalls(hx, hz, 0, W / 2 - 0.05, D / 2 - 0.05, g + H + 0.3, DOOR / 2);
  addWalkable(hx, hz, 0, W / 2 - 0.6, D / 2 - 0.6, g + 0.2);
  addBlocker(hx - 7.2, hz - 3.4, 0, 1.05, 1.05, g + 6);
  addBlocker(hx - 2, hz - 2.2, 0, 2.2, 1.1, g + 3.4);

  // orange oven mouth, pulses in update
  const glowMat = new THREE.MeshLambertMaterial({
    color: 0xffb15a, emissive: 0xff6a1a, emissiveIntensity: 0.7,
  });
  const glow = new THREE.Mesh(B(1.7, 0.9, 0.08), glowMat);
  glow.position.set(hx - 2, g + 1.5, hz - 0.95);
  scene.add(glow);
  return glow;
}

function cookieDisc(r, h) {
  return { geo: CYL(r, h, 16), color: COOKIE, y: h / 2 };
}

function chips(r, y, n, spin) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = spin + (i / n) * Math.PI * 2;
    const rad = r * (0.35 + (i % 3) * 0.18);
    out.push({
      geo: new THREE.SphereGeometry(0.22 + (i % 2) * 0.06, 6, 5),
      color: CHIP,
      x: Math.cos(a) * rad,
      y,
      z: Math.sin(a) * rad,
    });
  }
  return out;
}

function buildRoofCookie(scene, g) {
  const { x, z } = COOKIE_AT;
  const group = new THREE.Group();
  group.add(staticMesh([
    cookieDisc(2.8, 0.55),
    ...chips(2.0, 0.62, 8, 0.4),
  ]));
  group.position.set(x + 1.2, g + 9.15, z - 0.4);
  scene.add(group);
  return group;
}

function buildMascot(scene, g) {
  const x = COOKIE_AT.x - 6.2;
  const z = COOKIE_AT.z + 8.2;
  const parts = [
    { geo: CYL(1.25, 0.42, 16), color: COOKIE, y: 2.15, rx: Math.PI / 2 },
    ...chips(0.85, 2.15, 5, 0.2).map((p) => ({ ...p, z: (p.z || 0) + 0.24 })),
    { geo: new THREE.SphereGeometry(0.22, 7, 6), color: WHITE, x: -0.38, y: 2.35, z: 0.42 },
    { geo: new THREE.SphereGeometry(0.22, 7, 6), color: WHITE, x: 0.38, y: 2.35, z: 0.42 },
    { geo: new THREE.SphereGeometry(0.09, 6, 5), color: CHOC, x: -0.36, y: 2.35, z: 0.6 },
    { geo: new THREE.SphereGeometry(0.09, 6, 5), color: CHOC, x: 0.36, y: 2.35, z: 0.6 },
    { geo: B(0.55, 0.08, 0.06), color: CHOC, y: 1.85, z: 0.5 },
    { geo: CYL(0.09, 0.85, 6), color: BROWN, x: -0.4, y: 0.7 },
    { geo: CYL(0.09, 0.85, 6), color: BROWN, x: 0.4, y: 0.7 },
    { geo: B(0.4, 0.18, 0.6), color: CHOC, x: -0.4, y: 0.16, z: 0.1 },
    { geo: B(0.4, 0.18, 0.6), color: CHOC, x: 0.4, y: 0.16, z: 0.1 },
    { geo: CYL(0.08, 0.7, 6), color: BROWN, x: -1.35, y: 2.05, rz: 0.7 },
    { geo: new THREE.SphereGeometry(0.16, 6, 5), color: CREAM, x: -1.62, y: 1.78 },
  ];
  const group = new THREE.Group();
  group.add(staticMesh(parts));
  const arm = new THREE.Mesh(mergeParts([
    { geo: CYL(0.08, 0.7, 6), color: BROWN, y: 0.35 },
    { geo: new THREE.SphereGeometry(0.16, 6, 5), color: CREAM, y: 0.78 },
  ]), PART_MAT);
  arm.castShadow = true;
  arm.position.set(1.05, 2.15, 0.1);
  arm.rotation.z = -0.8;
  group.add(arm);
  group.position.set(x, g, z);
  scene.add(group);
  addBlocker(x, z, 0, 0.9, 0.7, g + 2.8);
  return arm;
}

function buildYard(scene, g) {
  const { x: hx, z: hz } = COOKIE_AT;
  const parts = [];
  // cookie crates by the west wall
  const crates = [[-11.8, -2.5, 3], [-10.4, -1.2, 2], [-12.6, -3.8, 1]];
  crates.forEach(([lx, lz, n], ci) => {
    const gy = heightAt(hx + lx, hz + lz);
    for (let i = 0; i < n; i++) {
      parts.push({
        geo: B(0.9, 0.7, 0.9),
        color: i % 2 ? RED : 0xe7b84a,
        x: lx, y: gy - g + 0.35 + i * 0.72, z: lz,
        ry: (ci - 1) * 0.2,
      });
    }
  });
  // sample window just east of the door — a cookie on a plate
  parts.push(
    { geo: B(2.2, 1.05, 0.7), color: BROWN, x: 5.6, y: 0.55, z: 6.7 },
    { geo: B(2.3, 0.1, 0.8), color: WHITE, x: 5.6, y: 1.1, z: 6.7 },
    { geo: CYL(0.38, 0.12, 12), color: COOKIE, x: 5.6, y: 1.22, z: 6.7 },
    { geo: new THREE.SphereGeometry(0.1, 5, 4), color: CHIP, x: 5.45, y: 1.32, z: 6.8 },
    { geo: new THREE.SphereGeometry(0.08, 5, 4), color: CHIP, x: 5.75, y: 1.32, z: 6.62 },
  );
  // short belt of cookies out the west wall, away from the harbor spur
  parts.push(
    { geo: B(2.2, 0.28, 8), color: 0x8d8d88, x: -12.2, y: 1.15, z: -1 },
    { geo: B(0.12, 0.28, 8), color: RED, x: -13.2, y: 1.35, z: -1 },
    { geo: B(0.12, 0.28, 8), color: RED, x: -11.2, y: 1.35, z: -1 },
  );
  for (let i = 0; i < 4; i++) {
    parts.push({ geo: CYL(0.32, 0.14, 10), color: COOKIE, x: -12.2, y: 1.4, z: -3.4 + i * 1.6 });
    parts.push({ geo: new THREE.SphereGeometry(0.08, 5, 4), color: CHIP, x: -12.05, y: 1.52, z: -3.3 + i * 1.6 });
  }
  // delivery truck, parked east of the hall
  const tx = 14.5, tz = 8;
  parts.push(
    { geo: B(1.8, 0.35, 4.6), color: 0x26262a, x: tx, y: 0.55, z: tz },
    { geo: B(1.8, 1.3, 1.5), color: RED, x: tx, y: 1.35, z: tz + 1.5 },
    { geo: B(1.55, 0.55, 0.1), color: 0x9fd0e4, x: tx, y: 1.55, z: tz + 2.2 },
    { geo: B(2.0, 1.8, 2.6), color: WHITE, x: tx, y: 1.6, z: tz - 0.8 },
    { geo: B(2.05, 0.28, 2.65), color: BROWN, x: tx, y: 2.15, z: tz - 0.8 },
    { geo: CYL(0.7, 0.18, 12), color: COOKIE, x: tx, y: 2.65, z: tz - 0.8 },
    { geo: new THREE.SphereGeometry(0.12, 5, 4), color: CHIP, x: tx + 0.2, y: 2.78, z: tz - 0.7 },
  );
  for (const [wx, wz] of [[-0.8, 1.4], [0.8, 1.4], [-0.8, -1.5], [0.8, -1.5]]) {
    parts.push({ geo: CYL(0.32, 0.28, 8), color: 0x222226, x: tx + wx, y: 0.28, z: tz + wz, rz: Math.PI / 2 });
  }
  // sign posts
  const sz = 14;
  const sg = heightAt(hx, hz + sz);
  parts.push(
    { geo: B(0.18, 2.5, 0.18), color: BROWN, x: -3.4, y: sg - g + 1.25, z: sz },
    { geo: B(0.18, 2.5, 0.18), color: BROWN, x: 3.4, y: sg - g + 1.25, z: sz },
  );

  const yard = staticMesh(parts);
  yard.position.set(hx, g, hz);
  scene.add(yard);
  addBlocker(hx + tx, hz + tz, 0, 1.15, 2.5, g + 2.8);

  const sign = signMesh();
  sign.position.set(hx, sg + 2.15, hz + sz);
  scene.add(sign);
}

function steamPuff(scene, g) {
  const mat = new THREE.MeshLambertMaterial({
    color: 0xf7f7f8, transparent: true, opacity: 0.55,
  });
  const puff = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), mat);
  puff.position.set(COOKIE_AT.x - 7.2, g + 13.1, COOKIE_AT.z - 3.4);
  scene.add(puff);
  return puff;
}

export function buildCookieFactory(scene) {
  const g = heightAt(COOKIE_AT.x, COOKIE_AT.z);
  const glow = buildHall(scene, g);
  const cookie = buildRoofCookie(scene, g);
  const arm = buildMascot(scene, g);
  buildYard(scene, g);
  const puff = steamPuff(scene, g);
  const counter = { x: COOKIE_AT.x + 5.6, z: COOKIE_AT.z + 6.7 };
  let t = 0;
  let paid = false;

  return {
    places: [
      { name: 'Cookie Factory', x: COOKIE_AT.x, z: COOKIE_AT.z + 10, kind: 'secret' },
    ],
    scan(x, z, bestD) {
      const d = Math.hypot(counter.x - x, counter.z - z);
      if (d > 3.2 || d >= bestD) return null;
      return {
        d,
        label: '🍪 Press E — take a warm cookie',
        go() {
          treatChime();
          if (!paid) {
            paid = true;
            return { coins: 6, toast: '🍪 Warm chocolate chip cookie! 6 coins.', ms: 4000 };
          }
          return { toast: '🍪 Still warm. The first cookie paid the coins.', ms: 3200 };
        },
      };
    },
    update(dt) {
      t += dt;
      cookie.rotation.y = t * 0.25;
      arm.rotation.z = -0.8 + Math.sin(t * 2.4) * 0.45;
      const s = 0.65 + Math.sin(t * 1.6) * 0.35;
      puff.scale.set(s, 0.5 + s * 0.4, s);
      puff.position.y = g + 12.8 + Math.sin(t * 1.6) * 0.35;
      glow.material.emissiveIntensity = 0.45 + Math.sin(t * 3) * 0.35;
    },
  };
}
