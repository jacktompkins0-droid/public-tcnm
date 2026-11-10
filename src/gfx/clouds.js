// gfx/clouds.js — soft cumulus clouds built from billboard puffs.
// Replaces the old box clouds. Each cloud is a Group of sprites (bright tops,
// shaded bases) so world.js's updateClouds() can keep drifting them by moving
// each group along +x. tintClouds() follows the sun colour and the night.
import * as THREE from 'three';
import { mulberry32 } from '../util.js';
import { WORLD } from '../route.js';

function puffTexture(seed) {
  const rng = mulberry32(seed);
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  g.clearRect(0, 0, N, N);
  // many overlapping soft blobs → a cauliflower-like puff
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2;
    const rr = Math.sqrt(rng()) * N * 0.26;
    const x = N / 2 + Math.cos(a) * rr;
    const y = N / 2 + Math.sin(a) * rr * 0.8;
    const r = N * (0.1 + rng() * 0.16);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const al = 0.16 + rng() * 0.14;
    grd.addColorStop(0, `rgba(255,255,255,${al})`);
    grd.addColorStop(0.6, `rgba(255,255,255,${al * 0.45})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // fade the square edges completely
  const img = g.getImageData(0, 0, N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (x - N / 2) / (N / 2), dy = (y - N / 2) / (N / 2);
      const d = Math.sqrt(dx * dx + dy * dy);
      const k = d > 0.75 ? Math.max(0, 1 - (d - 0.75) / 0.25) : 1;
      img.data[(y * N + x) * 4 + 3] *= k;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const RANGE = 3400;
let cloudGroup = null;
const topMats = [];
const baseMats = [];

export function buildSoftClouds() {
  const group = new THREE.Group();
  const rng = mulberry32(777);
  const texes = [puffTexture(11), puffTexture(29), puffTexture(53)];
  for (const t of texes) {
    topMats.push(new THREE.SpriteMaterial({ map: t, color: 0xffffff, transparent: true, depthWrite: false, fog: true, opacity: 0.92 }));
    baseMats.push(new THREE.SpriteMaterial({ map: t, color: 0xb9c3cf, transparent: true, depthWrite: false, fog: true, opacity: 0.85 }));
  }
  const COUNT = 46;
  for (let i = 0; i < COUNT; i++) {
    const cloud = new THREE.Group();
    const w = 90 + rng() * 140;            // footprint of the whole cloud
    const puffs = 9 + Math.floor(rng() * 9);
    for (let p = 0; p < puffs; p++) {
      const u = rng() * 2 - 1, v = rng() * 2 - 1;
      const x = u * w * 0.5;
      const z = v * w * 0.32;
      const edge = 1 - Math.min(1, Math.hypot(u, v));
      const y = rng() * 14 + edge * 22;
      const s = (38 + rng() * 46) * (0.6 + edge * 0.7);
      const low = y < 10;
      const mats = low ? baseMats : topMats;
      const sp = new THREE.Sprite(mats[Math.floor(rng() * mats.length)]);
      sp.position.set(x, y, z);
      sp.scale.set(s * 1.25, s, 1);
      sp.userData.noAO = true;
      cloud.add(sp);
    }
    // scattered in a box around the origin; followClouds() wraps them around the camera
    cloud.position.set((rng() * 2 - 1) * RANGE, 230 + rng() * 120, (rng() * 2 - 1) * RANGE);
    cloud.userData.speed = 3 + rng() * 3;
    cloud.userData.noAO = true;
    group.add(cloud);
  }
  cloudGroup = group;
  return group;
}

// keep the cloud field centred on the camera (the world is far bigger than the field)
export function followClouds(cam) {
  if (!cloudGroup) return;
  for (const c of cloudGroup.children) {
    const p = c.position;
    if (p.x - cam.x > RANGE) p.x -= 2 * RANGE; else if (cam.x - p.x > RANGE) p.x += 2 * RANGE;
    if (p.z - cam.z > RANGE) p.z -= 2 * RANGE; else if (cam.z - p.z > RANGE) p.z += 2 * RANGE;
  }
}

// sunColor: the directional light's colour; day: 1 = noon … 0 = night
const _c = new THREE.Color();
export function tintClouds(sunColor, day, raining) {
  _c.copy(sunColor).lerp(new THREE.Color(0xffffff), 0.35);
  const lit = 0.25 + 0.75 * day;
  for (const m of topMats) {
    m.color.copy(_c).multiplyScalar(lit * (1 - raining * 0.35));
    m.opacity = 0.92;
  }
  for (const m of baseMats) {
    m.color.setRGB(0.62, 0.66, 0.72).multiply(_c).multiplyScalar(lit * (1 - raining * 0.45));
  }
}
