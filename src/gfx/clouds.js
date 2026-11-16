// gfx/clouds.js — soft cumulus clouds built from billboard puffs.
// Replaces the old box clouds. Each cloud is a Group of sprites (bright tops,
// shaded bases) so world.js's updateClouds() can keep drifting them by moving
// each group along +x. tintClouds() follows the sun colour and the night, and the weather: as a
// shower comes on (FX.overcast, kept by weather.js) every cloud swells, sinks a little and turns
// grey until they join into a lid, then they thin out again when it has passed.
import * as THREE from 'three';
import { FX } from './particles.js';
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
const cloudMats = [];
const PUFF = { value: 1 };     // how big every puff is drawn, against its fair-weather size

// One material per puff texture. The quads are turned to face the camera in the
// vertex shader, so a whole cloud is ONE mesh and one draw call (it used to be
// a dozen separate sprites — about six hundred draw calls for the sky).
function cloudMaterial(tex) {
  const m = new THREE.MeshBasicMaterial({
    map: tex, color: 0xffffff, transparent: true, depthWrite: false, fog: true, opacity: 0.9, vertexColors: true,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPuff = PUFF;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aOff;\nuniform float uPuff;')
      .replace('#include <project_vertex>', `
        vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
        mvPosition.xy += aOff * uPuff;
        gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'tcnm-cloud2';
  return m;
}

export function buildSoftClouds() {
  const group = new THREE.Group();
  const rng = mulberry32(777);
  for (const seed of [11, 29, 53]) cloudMats.push(cloudMaterial(puffTexture(seed)));
  const COUNT = 46;
  for (let i = 0; i < COUNT; i++) {
    const cloud = new THREE.Group();
    const w = 90 + rng() * 140;            // footprint of the whole cloud
    const n = 9 + Math.floor(rng() * 9);
    const puffs = [];
    for (let p = 0; p < n; p++) {
      const u = rng() * 2 - 1, v = rng() * 2 - 1;
      const x = u * w * 0.5;
      const z = v * w * 0.32;
      const edge = 1 - Math.min(1, Math.hypot(u, v));
      const y = rng() * 14 + edge * 22;
      const s = (38 + rng() * 46) * (0.6 + edge * 0.7);
      rng();                                // (keeps the cloud field the same as before)
      puffs.push({ x, y, z, sx: s * 1.25, sy: s, low: y < 10 });
    }
    puffs.sort((a, b) => a.y - b.y);        // shaded bases first, bright tops over them
    const pos = [], off = [], uv = [], col = [], idx = [];
    let reach = 0;
    puffs.forEach((q, k) => {
      const c = q.low ? [0.62, 0.66, 0.72] : [1, 1, 1];
      for (const [cx, cy] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
        pos.push(q.x, q.y, q.z);
        off.push(cx * q.sx, cy * q.sy);
        uv.push(cx + 0.5, cy + 0.5);
        col.push(c[0], c[1], c[2]);
      }
      idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
      reach = Math.max(reach, Math.hypot(q.x, q.y, q.z) + Math.hypot(q.sx, q.sy) / 2);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 2));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), reach);
    const mesh = new THREE.Mesh(geo, cloudMats[Math.floor(rng() * cloudMats.length)]);
    mesh.userData.noAO = true;
    mesh.userData.noCull = true;
    mesh.renderOrder = -30;                  // the farthest see-through thing: before smoke, rain and glass
    cloud.add(mesh);
    // scattered in a box around the origin; followClouds() wraps them around the camera
    cloud.position.set((rng() * 2 - 1) * RANGE, 230 + rng() * 120, (rng() * 2 - 1) * RANGE);
    cloud.userData.speed = 3 + rng() * 3;
    cloud.userData.y0 = cloud.position.y;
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
const _c = new THREE.Color(), _white = new THREE.Color(0xffffff), _grey = new THREE.Color(0x8d939c);
let lastLid = -1;
export function tintClouds(sunColor, day, raining) {
  const lid = Math.max(FX.overcast, raining * 0.6);      // 0 = fair-weather puffs … 1 = a closed grey sky
  _c.copy(sunColor).lerp(_white, 0.35).lerp(_grey, lid * 0.55);
  const lit = (0.25 + 0.75 * day) * (1 - lid * 0.42);
  for (const m of cloudMats) {
    m.color.copy(_c).multiplyScalar(lit);
    m.opacity = 0.9 + 0.08 * lid;
  }
  // swell and sink (only when it has changed enough to see)
  if (cloudGroup && Math.abs(lid - lastLid) > 0.004) {
    lastLid = lid;
    PUFF.value = 1 + 3.2 * lid;
    for (const c of cloudGroup.children) {
      const s = 1 + 1.2 * lid;
      c.scale.set(s, 1, s);
      c.position.y = c.userData.y0 - 45 * lid;
    }
  }
}
