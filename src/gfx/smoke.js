// gfx/smoke.js — engine smoke, steam and dust: one pool of lit, camera-facing puffs, one draw call.
//
//   new SmokePool(scene)
//   pool.emitTrain(train, dt, working)   called for every train each frame (train.js emitSmoke does it)
//   pool.whistle(loco)                   a jet of white steam for a second or so
//   pool.emitDust(x, y, z, vx, vz, amount, snow)   dust (or powder snow) kicked up at a spot
//   pool.spawn(pos, vel, size, life, gray)         the old call, still works
//   pool.update(dt)
//
// A working steam engine throws a dense dark plume in beats (four to a turn of the wheels) that rolls,
// swells, thins to wisps and whitens as it drifts back over the train. Each puff carries a small bump
// map, so the sun lights one side, the underside is in shade and the thin edges glow when you look
// towards the sun. Starting away, white steam blows from the cylinders. Diesels give a thin haze that
// turns to a sooty burst when they are opened up. In a tunnel the smoke spreads under the roof.
//
// The pool is a fixed set of typed arrays (FX_BUDGET.smoke puffs for the quality level); the oldest
// puff is reused when it is full. Nothing is allocated after start-up. Only the live puffs are sent
// to the graphics card each frame.
import * as THREE from 'three';
import { GFX_LIGHT } from './settings.js';
import { FX, FX_BUDGET, desertAt, sendRange } from './particles.js';
import { meshHeightAt } from '../world.js';
import { mulberry32 } from '../util.js';

const N = FX_BUDGET.smoke;
const TUNNEL_ROOF = 6.3;       // metres from the rail to where smoke flattens under a tunnel roof

// One puff picture: alpha = how thick the smoke is, red/green = which way its surface faces
// (a bump map worked out from the thickness), so the shader can light it like a solid, lumpy cloud.
function puffTexture() {
  const S = 128;
  const rng = mulberry32(4242);
  const d = new Float32Array(S * S);
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * S * 0.21;
    const cx = S / 2 + Math.cos(a) * rr, cy = S / 2 + Math.sin(a) * rr;
    const r = S * (0.1 + rng() * 0.15), amp = 0.35 + rng() * 0.5;
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(S - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(S - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const q = Math.hypot(x - cx, y - cy) / r;
      if (q < 1) { const f = 1 - q * q; d[y * S + x] += amp * f * f; }
    }
  }
  const px = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    const edge = Math.min(1, Math.max(0, (1 - Math.hypot(x - S / 2, y - S / 2) / (S / 2)) * 4));   // never touch the square's edge
    const v = (1 - Math.exp(-d[i] * 1.15)) * edge;       // soft shoulders, no flat hard-edged core
    const gx = (d[y * S + Math.min(S - 1, x + 1)] - d[y * S + Math.max(0, x - 1)]) * 2.2;
    const gy = (d[Math.min(S - 1, y + 1) * S + x] - d[Math.max(0, y - 1) * S + x]) * 2.2;
    const l = Math.hypot(gx, gy, 1);
    px[i * 4] = Math.round((-gx / l * 0.5 + 0.5) * 255);
    px[i * 4 + 1] = Math.round((-gy / l * 0.5 + 0.5) * 255);
    px[i * 4 + 2] = 255;
    px[i * 4 + 3] = Math.round(v * 255);
  }
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const VERT = /* glsl */`
  attribute vec4 aPos;    // xyz = middle of the puff in the world, w = its size in metres
  attribute vec4 aCol;    // rgb = colour, a = how solid
  attribute vec4 aMisc;   // x = turn, y = firebox glow, z = how far it has broken up, w = ground height under it
  varying vec2 vUv;
  varying vec4 vCol;
  varying vec4 vMisc;     // x = glow, y = break-up, z = fade near the camera, w = height above the ground
  varying vec2 vRot;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vCol = aCol;
    float c = cos(aMisc.x), s = sin(aMisc.x);
    vRot = vec2(c, s);
    vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * aPos.w;
    vec4 mvPosition = viewMatrix * vec4(aPos.xyz, 1.0);
    // very close puffs fade out, so you never look through a wall of smoke from inside it
    float nearFade = smoothstep(0.5, 1.6 + aPos.w * 0.7, -mvPosition.z);
    mvPosition.xy += q;
    gl_Position = projectionMatrix * mvPosition;
    // how high this corner is above the ground the puff was made on: it fades into the ground
    // instead of being cut off in a hard line
    float wy = aPos.y + viewMatrix[1][0] * q.x + viewMatrix[1][1] * q.y;
    vMisc = vec4(aMisc.y, aMisc.z, nearFade, (wy - aMisc.w) / max(0.3, aPos.w * 0.4));
    #include <fog_vertex>
  }`;

const FRAG = /* glsl */`
  uniform sampler2D tPuff;
  uniform vec3 uSun;      // colour of the sun or moon light
  uniform vec3 uAmb;      // colour of the light from the sky
  uniform vec3 uSunV;     // towards the sun, as the camera sees it
  uniform vec3 uUpV;      // straight up, as the camera sees it
  varying vec2 vUv;
  varying vec4 vCol;
  varying vec4 vMisc;
  varying vec2 vRot;
  #include <fog_pars_fragment>
  void main() {
    vec4 t = texture2D(tPuff, vUv);
    // as a puff ages its thin parts vanish first, so it breaks into wisps
    float a = clamp((t.a - vMisc.y) / 0.8, 0.0, 1.0);
    a *= vCol.a * vMisc.z * clamp(vMisc.w, 0.0, 1.0);
    if (a < 0.004) discard;
    vec2 nt = t.rg * 2.0 - 1.0;
    vec2 sp = (vUv - 0.5) * 1.5;
    vec2 n2 = nt * 0.8 + sp;
    n2 = vec2(vRot.x * n2.x - vRot.y * n2.y, vRot.y * n2.x + vRot.x * n2.y);
    vec3 N = normalize(vec3(n2, 0.62));
    float ndl = dot(N, uSunV);
    float lit = clamp(ndl * 0.6 + 0.4, 0.0, 1.0);
    float sky = 0.56 + 0.44 * dot(N, uUpV);              // shade underneath
    float thin = 1.0 - t.a;
    float rim = thin * thin * max(0.0, -uSunV.z) * 1.5;  // looking towards the sun: the edges shine
    float white = dot(vCol.rgb, vec3(0.3333));           // steam scatters light, soot swallows it
    vec3 col = vCol.rgb * (uAmb * sky * 1.15 + uSun * (lit * lit * 1.05 + rim * white));
    col += vec3(1.0, 0.4, 0.1) * vMisc.x * t.a;          // fire-lit at the stack by night
    gl_FragColor = vec4(col, a);
    #include <fog_fragment>
    gl_FragColor.rgb *= gl_FragColor.a;
  }`;

const _p = new THREE.Vector3(), _v = new THREE.Vector3();
const rnd = Math.random;

export class SmokePool {
  constructor(scene) {
    const f = () => new Float32Array(N);
    // one record per puff, kept as plain arrays
    this.px = f(); this.py = f(); this.pz = f(); this.vx = f(); this.vy = f(); this.vz = f();
    this.age = f(); this.life = f();            // life 0 = free
    this.size = f(); this.grow = f();
    this.r = f(); this.g = f(); this.b = f(); this.wh = f(); this.a0 = f();
    this.rot = f(); this.spin = f(); this.buoy = f(); this.drag = f();
    this.ceil = f(); this.floor = f(); this.heat = f(); this.seed = f();
    this.cursor = 0;
    this.live = 0;

    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aMisc = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPos', this.aPos);
    geo.setAttribute('aCol', this.aCol);
    geo.setAttribute('aMisc', this.aMisc);
    geo.instanceCount = 0;
    this.geo = geo;
    this._attrs = [this.aPos, this.aCol, this.aMisc];
    this._ranges = [{ start: 0, count: 0 }, { start: 0, count: 0 }, { start: 0, count: 0 }];

    const sunV = new THREE.Vector3(0, 1, 0), upV = new THREE.Vector3(0, 1, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tPuff: { value: null } }]),
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, fog: true, premultipliedAlpha: true,
    });
    this.mat.uniforms.tPuff.value = puffTexture();
    this.mat.uniforms.uSun = GFX_LIGHT.sun;
    this.mat.uniforms.uAmb = GFX_LIGHT.amb;
    this.mat.uniforms.uSunV = { value: sunV };
    this.mat.uniforms.uUpV = { value: upV };
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.userData.noAO = true;
    this.mesh.userData.noCull = true;
    this.mesh.renderOrder = 5;
    this.mesh.onBeforeRender = (renderer, sc, camera) => {
      sunV.copy(FX.sunDir).transformDirection(camera.matrixWorldInverse);
      upV.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    };
    scene.add(this.mesh);
    FX.pool = this;
  }

  // the one place a puff is made. Returns its slot so the caller can set the rarer fields.
  _add(x, y, z, vx, vy, vz, size, grow, life, r, g, b, wh, a0, buoy, drag) {
    const i = this.cursor;
    this.cursor = (i + 1) % N;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.age[i] = 0; this.life[i] = life;
    this.size[i] = size; this.grow[i] = grow;
    this.r[i] = r; this.g[i] = g; this.b[i] = b; this.wh[i] = wh; this.a0[i] = a0;
    this.rot[i] = rnd() * 6.283; this.spin[i] = (rnd() - 0.5) * 0.9;
    this.buoy[i] = buoy; this.drag[i] = drag;
    this.ceil[i] = 1e9; this.floor[i] = -1e9; this.heat[i] = 0; this.seed[i] = rnd() * 40;
    return i;
  }

  // gray: 1 = white steam … lower = darker exhaust
  spawn(pos, vel, size, life, gray) {
    const g = gray >= 0.99 ? 0.94 : gray;
    this._add(pos.x, pos.y, pos.z, vel.x, vel.y, vel.z, size * 0.8, size * 1.6, life * 1.6, g, g, g, 0.4, 0.7, 0.9, 0.9);
  }

  whistle(loco) {
    if (loco && loco.stack) (loco._fx || (loco._fx = newState())).whistle = 1.3;
  }

  // dust (or powder snow) thrown up at a spot on the ground. amount 0 … 1.
  emitDust(x, y, z, vx, vz, amount, snow) {
    const k = 0.9 + rnd() * 0.2;
    const i = snow
      ? this._add(x, y + 0.2, z, vx, 0.7 + rnd() * 0.6, vz, 0.5, 1.5, (1.6 + rnd()) * FX_BUDGET.life, 0.95, 0.97, 1.0, 0, 0.3 * amount, 0.1, 1.6)
      : this._add(x, y + 0.3, z, vx, 0.9 + rnd() * 1.3, vz, 1.2, 2.6, (3.2 + rnd() * 2.2) * FX_BUDGET.life,
        0.86 * k, 0.76 * k, 0.6 * k, 0.1, 0.42 * amount, 0.35, 1.1);   // sunlit dust is paler than the ground it came from
    this.floor[i] = y - 0.25;
  }

  emitTrain(train, dt, working) {
    const loco = train.loco;
    if (!loco || !(dt > 0)) return;
    const st = loco._fx || (loco._fx = newState());
    const g = loco.group, gp = g.position;
    const speed = Math.abs(train.v);
    // how fast the engine really moves over the ground (so smoke trails the right way, backing up too)
    let lvx = (gp.x - st.x) / dt, lvz = (gp.z - st.z) / dt;
    if (st.x === null || lvx * lvx + lvz * lvz > 8100) { lvx = 0; lvz = 0; }   // first frame, or it was moved by hand
    st.x = gp.x; st.z = gp.z;
    const accel = (speed - st.v) / dt;
    st.v = speed;
    const dx = gp.x - FX.camPos.x, dz = gp.z - FX.camPos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > FX_BUDGET.reach) return;
    const near = Math.min(1, Math.max(0.2, 1.3 - dist / FX_BUDGET.reach));
    const lod = near * FX_BUDGET.rate;
    const sc = loco.mini ? 0.2 : 1;
    st.acc += (Math.min(1, Math.max(0, accel / 0.35)) - st.acc) * Math.min(1, dt * 1.5);

    // dust in the desert, powder snow in the mountains, off the wheels of a train at speed
    if (speed > 5 && sc === 1 && dist < 600) {
      const snow = FX.snow > 0.3;
      const dry = snow ? FX.snow : desertAt(gp.x, gp.z) * (1 - FX.wet);
      if (dry > 0.05) {
        st.dust += Math.min(22, (speed - 5) * 0.9) * dry * lod * dt * (snow ? 0.7 : 1);
        while (st.dust >= 1) {
          st.dust -= 1;
          // half of it rolls up in the wake behind the last car, the rest along the sides
          const tail = rnd() < 0.5;
          const car = train.cars[tail ? train.cars.length - 1 : (rnd() * train.cars.length) | 0];
          const cp = car.group.position, yaw = car.group.rotation.y;
          const fwd = train.v >= 0 ? 1 : -1;
          const side = tail ? (rnd() - 0.5) * 1.4 : (rnd() < 0.5 ? -1 : 1);
          const along = tail ? -fwd * ((car.length || 12) / 2 + rnd() * 2) : (rnd() - 0.5) * (car.length || 12);
          const sx = Math.sin(yaw), cz = Math.cos(yaw);
          this.emitDust(cp.x + cz * side * 1.5 + sx * along, cp.y - 0.3, cp.z - sx * side * 1.5 + cz * along,
            lvx * 0.25 + cz * side * 1.3, lvz * 0.25 - sx * side * 1.3, Math.min(1, dry * (0.5 + speed * 0.03)), snow);
        }
      }
    }

    const type = loco.smokeType;
    if (!loco.stack || type === 'none') return;
    if (speed < 0.1 && !working && st.whistle <= 0) return;      // cold and standing: nothing
    const effort = Math.min(1, Math.max((train.throttleNotch || 0) / 8, st.acc, working ? (speed < 0.3 ? 0.14 : 0.4) : 0));
    _p.copy(loco.stack); g.localToWorld(_p);
    // under a tunnel roof? (the mountain is drawn whole above a tunnel, and nowhere else is the ground
    // higher than the rails it carries; looked up a few times a second for each engine)
    st.roofT -= dt;
    if (st.roofT <= 0) { st.roofT = 0.25; st.roofed = meshHeightAt(gp.x, gp.z) > gp.y + 5.5 * sc; }
    const roof = st.roofed ? gp.y + TUNNEL_ROOF * sc : 1e9;
    const inTunnel = roof < 1e8;

    if (type === 'steam') {
      // the exhaust beats: four to a turn of the drivers, merging into a steady roar at speed
      let n = 0, beat = 0;
      st.chuff += speed * dt / (1.15 * sc);
      let steady = (6 + 22 * effort) * lod;
      if (speed > 0.2 && speed < 9) {
        steady *= 0.6;
        if (st.chuff >= 1) { st.chuff -= Math.floor(st.chuff); beat = Math.round((2 + 4 * effort) * Math.min(1, lod * 1.4)); }
      } else if (st.chuff >= 1) st.chuff -= Math.floor(st.chuff);
      st.emit += steady * dt;
      while (st.emit >= 1) { st.emit -= 1; n++; }
      n += beat;
      const rs = Math.sqrt(sc);
      for (let k = 0; k < n; k++) {
        const white = rnd() < 0.3 - 0.2 * effort;
        // (under a tunnel roof there is no sky to light it: it is dark murk)
        const gray = (white ? 0.92 : (0.5 - 0.39 * effort) * (0.85 + rnd() * 0.3)) * (inTunnel ? 0.4 : 1);
        const up = (3 + 7 * effort + (beat ? 2.5 : 0)) * (0.75 + rnd() * 0.5) * rs;
        const sub = rnd() * dt;                     // made part-way through the frame: no bunching, no gap at the stack
        const i = this._add(
          _p.x + (rnd() - 0.5) * 0.25 * sc - lvx * 0.7 * sub, _p.y + up * sub, _p.z + (rnd() - 0.5) * 0.25 * sc - lvz * 0.7 * sub,
          lvx * 0.3 + (rnd() - 0.5) * 0.9, up, lvz * 0.3 + (rnd() - 0.5) * 0.9,
          (0.75 + 0.4 * effort) * sc * (0.8 + rnd() * 0.4), (1.45 + 0.8 * effort + speed * 0.035) * rs,
          (3.2 + 3.6 * effort) * FX_BUDGET.life * (0.8 + rnd() * 0.4) * (inTunnel ? 1.3 : 1),
          gray, gray, gray * 1.02, inTunnel ? 0.12 : white ? 0.3 : 0.78 - 0.3 * effort, white ? 0.4 : 0.44 + 0.26 * effort,
          (0.55 + 0.6 * effort) * rs, 1.1);
        this.ceil[i] = roof;
        if (!white) this.heat[i] = FX.night * effort * 0.06;   // a dull red underlight from the fire, just at the stack
      }
      // starting away: white steam blown out sideways from the cylinders
      if (sc === 1 && speed > 0.15 && speed < 3.5 && effort > 0.3 && near > 0.5) {
        st.cyl += 26 * lod * dt;
        const sy = Math.sin(g.rotation.y), cy = Math.cos(g.rotation.y);
        while (st.cyl >= 1) {
          st.cyl -= 1;
          const side = rnd() < 0.5 ? -1 : 1;
          _v.set(side * 1.35, 0.75, loco.stack.z - 0.3); g.localToWorld(_v);
          const out = 3 + rnd() * 2.5;
          const i = this._add(_v.x, _v.y, _v.z, cy * side * out + sy * 1.2 + lvx, 0.2 + rnd() * 0.5, -sy * side * out + cy * 1.2 + lvz,
            0.3, 1.5, (1.1 + rnd() * 0.7) * FX_BUDGET.life, 0.95, 0.96, 0.98, 0, 0.5, 0.7, 2.4);
          this.floor[i] = gp.y - 0.35;
          this.ceil[i] = roof;
        }
      }
    } else {
      // diesel: a thin haze when idling, a sooty burst when it is opened up
      st.emit += (4 + 16 * effort + st.acc * 14) * lod * dt;
      const dark = Math.max(effort * 0.7, st.acc);
      while (st.emit >= 1) {
        st.emit -= 1;
        const gray = (0.42 - 0.26 * dark) * (0.85 + rnd() * 0.3) * (inTunnel ? 0.45 : 1);
        const i = this._add(_p.x, _p.y, _p.z, lvx * 0.3 + (rnd() - 0.5) * 0.6, (4 + 5 * effort) * (0.8 + rnd() * 0.4) * Math.sqrt(sc), lvz * 0.3 + (rnd() - 0.5) * 0.6,
          (0.36 + 0.14 * effort) * sc * (0.8 + rnd() * 0.4), 1.0 + 0.6 * effort, (1.3 + 1.5 * effort) * FX_BUDGET.life * (0.8 + rnd() * 0.4),
          gray, gray, gray * 1.04, 0.25, 0.08 + 0.42 * effort * effort + 0.35 * st.acc, 1.0, 1.4);
        this.ceil[i] = roof;
      }
    }

    // the whistle: a hard white jet from beside the steam dome
    if (st.whistle > 0) {
      st.whistle -= dt;
      st.wh += 55 * Math.max(0.5, lod) * dt;
      while (st.wh >= 1) {
        st.wh -= 1;
        _v.set(0.28 * sc, loco.stack.y - 0.45 * sc, loco.stack.z - 2.5 * sc); g.localToWorld(_v);
        const i = this._add(_v.x, _v.y, _v.z, lvx * 0.5 + (rnd() - 0.5) * 0.8, 6 + rnd() * 3, lvz * 0.5 + (rnd() - 0.5) * 0.8,
          0.24 * sc, 1.4, 0.8 + rnd() * 0.5, 0.97, 0.97, 0.99, 0, 0.5, 0.6, 2.2);
        this.ceil[i] = roof;
      }
    }
  }

  update(dt) {
    const wx = FX.wind.x, wz = FX.wind.z, time = FX.time;
    const P = this.aPos.array, C = this.aCol.array, M = this.aMisc.array;
    const { px, py, pz, vx, vy, vz, age, life } = this;
    let k = 0;
    for (let j = 0; j < N; j++) {
      const i = (this.cursor + j) % N;            // oldest first, so new smoke draws over old
      const L = life[i];
      if (L <= 0) continue;
      const a = age[i] + dt;
      if (a >= L) { life[i] = 0; continue; }
      age[i] = a;
      const t = a / L;
      // the air slows a puff to the speed of the wind; hot smoke rises, less as it cools
      const dr = Math.min(1, this.drag[i] * dt);
      const ph = this.seed[i] + time * 1.7 + py[i] * 0.35;
      vx[i] += (wx - vx[i]) * dr + Math.sin(ph) * 0.9 * dt;
      vz[i] += (wz - vz[i]) * dr + Math.cos(ph * 1.3) * 0.9 * dt;
      vy[i] += -vy[i] * dr * 1.5 + this.buoy[i] * (1 - t) * dt;
      px[i] += vx[i] * dt; pz[i] += vz[i] * dt;
      let y = py[i] + vy[i] * dt;
      const s = this.size[i] + this.grow[i] * Math.sqrt(a);
      const top = this.ceil[i] - s * 0.3;
      if (y > top) { y = Math.max(py[i] - dt, top); if (vy[i] > 0) vy[i] = 0; }   // spreads under a tunnel roof
      py[i] = y;
      const rot = (this.rot[i] += this.spin[i] * dt);
      const w = this.wh[i] * t * (2 - t);          // whitens as the soot thins
      const o = k * 4;
      P[o] = px[i]; P[o + 1] = y; P[o + 2] = pz[i]; P[o + 3] = s;
      C[o] = this.r[i] + (0.9 - this.r[i]) * w;
      C[o + 1] = this.g[i] + (0.9 - this.g[i]) * w;
      C[o + 2] = this.b[i] + (0.92 - this.b[i]) * w;
      const u = 1 - t;
      C[o + 3] = this.a0[i] * Math.min(1, 0.35 + a * 14) * u * Math.sqrt(u);
      M[o] = rot;
      M[o + 1] = this.heat[i] * Math.max(0, 1 - a * 2.2);
      M[o + 2] = t * 0.42;
      M[o + 3] = this.floor[i];
      k++;
    }
    this.live = k;
    this.geo.instanceCount = k;
    this.mesh.visible = k > 0;
    if (k > 0) {
      for (let q = 0; q < 3; q++) {
        sendRange(this._attrs[q], this._ranges[q], 0, k * 4);
      }
    }
  }
}

function newState() {
  return { x: null, z: 0, v: 0, acc: 0, chuff: 0, emit: 0, cyl: 0, dust: 0, whistle: 0, wh: 0, roofT: Math.random() * 0.25, roofed: false };
}
