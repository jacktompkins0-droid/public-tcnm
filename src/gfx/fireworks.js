// gfx/fireworks.js — a fireworks show from one launcher: shells that climb on a sparkling trail and burst into a
// sphere, a ring or a willow of glowing sparks that drift down and fade. One THREE.Points (additive glow, one draw
// call) holds every shell and spark. Used by the New Year Sky House's roof launcher (homedepot.js); any launcher can
// use it.
//
//   const fw = createFireworks(scene, { seed, palette })
//   fw.launch(x, y, z, { lean: [dx, dz], apex, kind, palette })   fire one shell from a tube mouth at (x, y, z)
//   fw.update(dt)                                                 move everything (call every frame)
//   fw.alive()                                                    how many particles are lit
// Real sizes: a garden shell bursts 35 to 60 m up and its stars spread 12 to 20 m across.
import * as THREE from 'three';
import { mulberry32 } from '../util.js';

let GLOW_TEX = null;
function glowTexture() {
  if (GLOW_TEX) return GLOW_TEX;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  GLOW_TEX = new THREE.CanvasTexture(c);
  return GLOW_TEX;
}
// red, silver and gold (the New Year colours), with white
export const NY_PALETTE = [0xff2a3c, 0xffc23a, 0xe8eef8, 0xffd97a, 0xff5a6a];

export function createFireworks(scene, { seed = 2027, palette = NY_PALETTE, max = 900 } = {}) {
  const rnd = mulberry32(seed);
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
  const P = [];
  for (let i = 0; i < max; i++) P.push({ on: false, kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, r: 1, g: 1, b: 1, burst: null, trail: 0 });
  let cursor = 0;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ map: glowTexture(), size: 2.6, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, fog: false, toneMapped: false });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.visible = false; points.renderOrder = 5; points.__noCull = true;
  scene.add(points);
  const _c = new THREE.Color();
  const take = () => { const p = P[cursor]; cursor = (cursor + 1) % max; return p; };
  const spawn = (kind, x, y, z, vx, vy, vz, life, hex, extra = {}) => {
    const p = take(); _c.setHex(hex);
    Object.assign(p, { on: true, kind, x, y, z, vx, vy, vz, life: 0, max: life, r: _c.r, g: _c.g, b: _c.b, burst: null, trail: 0 }, extra);
    return p;
  };
  const pick = (pal) => pal[Math.floor(rnd() * pal.length) % pal.length];

  function launch(x, y, z, o = {}) {
    const pal = o.palette || palette, apex = o.apex ?? 38 + rnd() * 20, lean = o.lean || [0, 0];
    const vy = Math.sqrt(2 * 9.8 * apex), t = vy / 9.8;                      // up to the apex in t seconds
    const kind = o.kind || ['sphere', 'sphere', 'ring', 'willow', 'double'][Math.floor(rnd() * 5)];
    spawn(0, x, y, z, lean[0] / t, vy, lean[1] / t, t * 0.97, 0xfff0c8, { burst: { kind, c1: pick(pal), c2: pick(pal) } });
  }
  function burst(p) {
    const { kind, c1, c2 } = p.burst;
    const n = kind === 'willow' ? 90 : kind === 'ring' ? 60 : 80, speed = kind === 'willow' ? 9 : 13 + rnd() * 4;
    // a ring lies in a tilted plane: two axes across it
    const tx = rnd() - 0.5, tz = rnd() - 0.5;
    for (let i = 0; i < n; i++) {
      let dx, dy, dz;
      if (kind === 'ring') { const a = i / n * Math.PI * 2; dx = Math.cos(a); dy = Math.sin(a) * 0.35 + tx * Math.cos(a); dz = Math.sin(a) + tz * Math.cos(a); }
      else { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u); dx = s * Math.cos(a); dy = u; dz = s * Math.sin(a); }
      const L = Math.hypot(dx, dy, dz) || 1, v = speed * (kind === 'ring' ? 1 : 0.75 + rnd() * 0.3);
      const hex = kind === 'double' && i % 2 ? c2 : c1;
      spawn(kind === 'willow' ? 2 : 1, p.x, p.y, p.z, dx / L * v, dy / L * v, dz / L * v, kind === 'willow' ? 3.2 + rnd() : 1.7 + rnd() * 0.8, hex);
    }
    // a white flash at the middle
    spawn(1, p.x, p.y, p.z, 0, 0, 0, 0.25, 0xffffff);
  }

  let lit = 0;
  function update(dt) {
    if (!dt) return;
    lit = 0;
    for (let i = 0; i < max; i++) {
      const p = P[i], j = i * 3;
      if (p.on) {
        p.life += dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.kind === 0) {                                  // a shell climbing: gravity, and sparks falling off its tail
          p.vy -= 9.8 * dt;
          p.trail += dt;
          while (p.trail > 0.04) { p.trail -= 0.04; spawn(3, p.x, p.y, p.z, (rnd() - 0.5) * 1.2, -1 - rnd(), (rnd() - 0.5) * 1.2, 0.5 + rnd() * 0.3, 0xffd27a); }
          if (p.life >= p.max) { p.on = false; burst(p); }
        } else {
          const drag = p.kind === 2 ? 2.2 : 1.4;               // willow stars hang and droop
          p.vy -= (p.kind === 2 ? 3.2 : 5.5) * dt;
          const k = Math.max(0, 1 - drag * dt); p.vx *= k; p.vy *= k; p.vz *= k;
          if (p.life >= p.max) p.on = false;
        }
      }
      if (p.on) {
        lit++;
        const t = p.life / p.max, fade = p.kind === 0 ? 1 : p.kind === 3 ? (1 - t) * 0.7 : (1 - t * t) * (0.75 + 0.25 * Math.sin(p.life * 40 + i));
        pos[j] = p.x; pos[j + 1] = p.y; pos[j + 2] = p.z;
        col[j] = p.r * fade; col[j + 1] = p.g * fade; col[j + 2] = p.b * fade;
      } else if (col[j] || col[j + 1] || col[j + 2]) { col[j] = col[j + 1] = col[j + 2] = 0; }
    }
    points.visible = lit > 0;
    if (lit) { geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; }
  }
  return { launch, update, points, alive: () => lit, dispose() { scene.remove(points); geo.dispose(); mat.dispose(); } };
}
