// gfx/smoke.js — soft, lit, billowing smoke & steam (replaces the box puffs).
// One instanced mesh of camera-facing quads. Each puff fades in, swells,
// drifts, rotates slowly and dissolves. Bright steam is lit by the sun on one
// side; dark diesel exhaust stays sooty. Same API as the old SmokePool:
// new SmokePool(scene); spawn(pos, vel, size, life, gray); update(dt).
import * as THREE from 'three';
import { GFX_LIGHT } from './settings.js';
import { mulberry32 } from '../util.js';

const MAX_PUFFS = 420;

function puffTexture() {
  const N = 128;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const rng = mulberry32(4242);
  for (let i = 0; i < 34; i++) {
    const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * N * 0.22;
    const x = N / 2 + Math.cos(a) * rr, y = N / 2 + Math.sin(a) * rr;
    const r = N * (0.12 + rng() * 0.18);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const al = 0.12 + rng() * 0.12;
    grd.addColorStop(0, `rgba(255,255,255,${al})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}

const VERT = /* glsl */`
  attribute float aAlpha;
  attribute float aGray;
  attribute float aRot;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vGray;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vAlpha = aAlpha;
    vGray = aGray;
    vec3 center = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    float sc = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
    float c = cos(aRot), s = sin(aRot);
    vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * sc;
    vec4 mvPosition = modelViewMatrix * vec4(center, 1.0);
    mvPosition.xy += q;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const FRAG = /* glsl */`
  uniform sampler2D tPuff;
  uniform vec3 uSun;
  uniform vec3 uAmb;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vGray;
  #include <fog_pars_fragment>
  void main() {
    float a = texture2D(tPuff, vUv).a * vAlpha;
    if (a < 0.004) discard;
    // fake self-shadowing: brighter on the top of each puff
    float lit = clamp(0.55 + (vUv.y - 0.5) * 0.9, 0.0, 1.0);
    vec3 base = vec3(vGray);
    vec3 col = base * (uAmb * 1.15 + uSun * lit * 0.75);
    gl_FragColor = vec4(col, a);
    #include <fog_fragment>
  }`;

export class SmokePool {
  constructor(scene) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.alpha = new Float32Array(MAX_PUFFS);
    this.gray = new Float32Array(MAX_PUFFS);
    this.rot = new Float32Array(MAX_PUFFS);
    geo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aGray', new THREE.InstancedBufferAttribute(this.gray, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aRot', new THREE.InstancedBufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tPuff: { value: null } }]),
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, fog: true,
    });
    this.mat.uniforms.tPuff.value = puffTexture();
    this.mat.uniforms.uSun = GFX_LIGHT.sun;
    this.mat.uniforms.uAmb = GFX_LIGHT.amb;
    this.mesh = new THREE.InstancedMesh(geo, this.mat, MAX_PUFFS);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.userData.noAO = true;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
    this.puffs = [];
    for (let i = 0; i < MAX_PUFFS; i++) {
      this.puffs.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 1, size: 1, gray: 1, spin: 0, rot: 0 });
    }
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3();
    this._cursor = 0;
  }

  // gray: 1 = white steam … lower = darker exhaust (old callers pass 1)
  spawn(pos, vel, size, life, gray) {
    const p = this.puffs[this._cursor];
    this._cursor = (this._cursor + 1) % MAX_PUFFS;
    p.alive = true;
    p.pos.copy(pos); p.vel.copy(vel);
    p.life = 0;
    p.maxLife = life * 1.6;            // lingers longer than the old blocks did
    p.size = size * 1.7;
    p.gray = gray;
    p.rot = Math.random() * Math.PI * 2;
    p.spin = (Math.random() - 0.5) * 0.8;
  }

  update(dt) {
    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = this.puffs[i];
      if (p.alive) {
        p.life += dt;
        if (p.life >= p.maxLife) p.alive = false;
        p.pos.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(1 - Math.min(0.9, dt * 0.9));   // drag: puffs slow and hang
        p.vel.y += 0.75 * dt;                                // buoyancy
        p.vel.x += 0.45 * dt;                                // light wind
        p.rot += p.spin * dt;
      }
      const t = p.alive ? p.life / p.maxLife : 1;
      const s = p.alive ? p.size * (0.45 + 2.6 * Math.sqrt(t)) : 0.0001;
      this._s.set(s, s, s);
      this._m.compose(p.pos, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
      // fade in quickly, dissolve slowly
      this.alpha[i] = p.alive ? Math.min(1, t * 10) * Math.pow(1 - t, 1.6) * 0.75 : 0;
      this.gray[i] = p.gray >= 0.99 ? 0.96 : p.gray;
      this.rot[i] = p.rot;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    const g = this.mesh.geometry.attributes;
    g.aAlpha.needsUpdate = true; g.aGray.needsUpdate = true; g.aRot.needsUpdate = true;
  }
}
