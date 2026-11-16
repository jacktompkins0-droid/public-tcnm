// gfx/precip.js — what falls from the sky and what it does when it lands:
//
//   Precip      rain streaks or snow flakes filling a box of air around the camera. Every drop's
//               place is worked out on the graphics card from a fixed random seed, so a frame costs
//               the processor a handful of numbers however many drops there are. Streaks point the
//               way the drop moves past the camera, so they lean with the wind and lie back when you
//               ride a fast train. Nothing falls inside the car you are sitting in.
//   Splashes    little rings and crowns where rain hits the ground near you.
//   GlassDrops  drops and running streaks on the cab windows (drawn only where you see out past the
//               cab's own walls).
//
// weather.js owns one of each and drives them. Counts come from FX_BUDGET (gfx/particles.js).
import * as THREE from 'three';
import { FX, sendRange } from './particles.js';

function seeds(n) {
  // (Math.random is fine here: nobody can tell one raindrop from another)
  const a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = Math.random();
  return a;
}

const PRECIP_VERT = /* glsl */`
  attribute vec4 aSeed;
  uniform vec3 uCentre;    // middle of the box of air
  uniform vec3 uBox;       // its size
  uniform vec3 uShift;     // how far everything has fallen and blown so far (wrapped)
  uniform vec3 uStreak;    // how far a drop moves past the camera while the "shutter" is open
  uniform vec4 uShape;     // x = width in metres, y = least width in pixels, z = sway in metres, w = soft close-up flakes (0/1)
  uniform float uPix;      // size of one pixel at one metre
  uniform float uTime;
  uniform vec4 uCar;       // the car you are in: x, z of its middle, cos and sin of its heading
  uniform vec3 uCarSize;   // half width, half length (0 = not in a car), roof height
  varying vec2 vQ;
  varying float vLen;
  varying float vAlpha;
  void main() {
    float f = 0.75 + floor(aSeed.w * 4.0) * 0.25;           // four fall speeds
    vec3 p = aSeed.xyz * uBox + uShift * f;
    vec3 rel = mod(p - uCentre, uBox) - 0.5 * uBox;
    vec3 head = uCentre + rel;
    float ph = aSeed.x * 40.0 + uTime * (0.7 + aSeed.w);
    head.xz += vec2(sin(ph), cos(ph * 1.3)) * uShape.z;
    vec3 streak = uStreak * f;
    vec4 a = viewMatrix * vec4(head, 1.0);
    vec4 b = viewMatrix * vec4(head - streak, 1.0);
    float da = max(0.05, -a.z), db = max(0.05, -b.z);
    vec2 d2 = b.xy / db - a.xy / da;
    float dl = length(d2);
    vec2 dir = dl > 1e-5 ? d2 / dl : vec2(0.0, 1.0);
    float want = uShape.x * (0.6 + 0.8 * aSeed.y);
    float close = uShape.w * (1.0 - smoothstep(0.8, 5.0, da));   // flakes right by your face are big and blurred
    want *= 1.0 + 2.2 * close;
    float w = max(want, da * uPix * uShape.y);
    vec4 mv = mix(a, b, position.y);
    mv.xy += vec2(-dir.y, dir.x) * position.x * w + dir * (position.y - 0.5) * w;
    gl_Position = projectionMatrix * mv;
    vQ = vec2(position.x * 2.0, position.y * 2.0 - 1.0);
    vLen = length(streak) / w;
    float alpha = sqrt(want / w) / (1.0 + 1.6 * close);    // a far drop is drawn a pixel wide and fainter
    alpha *= smoothstep(0.5, 3.0, da);                                // not on the lens
    alpha *= 1.0 - smoothstep(0.78, 1.0, length(rel.xz) / (0.5 * uBox.x));   // the edge of the box fades away
    // not inside the car you sit in
    vec2 c = head.xz - uCar.xy;
    vec2 l = vec2(c.x * uCar.z - c.y * uCar.w, c.x * uCar.w + c.y * uCar.z);
    if (abs(l.x) < uCarSize.x && abs(l.y) < uCarSize.y && head.y < uCarSize.z) alpha = 0.0;
    if (-a.z < 0.05 || -b.z < 0.05 || alpha < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vAlpha = alpha;
  }`;

const PRECIP_FRAG = /* glsl */`
  uniform vec4 uColor;
  varying vec2 vQ;
  varying float vLen;
  varying float vAlpha;
  void main() {
    float dy = max(0.0, abs(vQ.y) * (vLen + 1.0) - vLen);   // a rounded stick: round ends, straight middle
    float d = length(vec2(vQ.x, dy));
    float m = 1.0 - smoothstep(0.0, 1.0, d);
    m *= 0.55 + 0.45 * (vQ.y * 0.5 + 0.5);                  // a streak is brighter at its head
    float a = m * vAlpha * uColor.a;
    gl_FragColor = vec4(uColor.rgb * a, a);
  }`;

export class Precip {
  // o: { count, box: [x, y, z], width, minPx, sway, soft, shutter, maxLen }
  constructor(scene, o) {
    this.count = o.count;
    this.shutter = o.shutter;
    this.maxLen = o.maxLen || 1;                  // the longest a streak may get, however fast you go
    this.box = new THREE.Vector3(o.box[0], o.box[1], o.box[2]);
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.translate(0, 0.5, 0);                    // x = -0.5 … 0.5 across, y = 0 (head) … 1 (tail)
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds(o.count), 4));
    geo.instanceCount = 0;
    this.geo = geo;
    this.u = {
      uCentre: { value: new THREE.Vector3() }, uBox: { value: this.box }, uShift: { value: new THREE.Vector3() },
      uStreak: { value: new THREE.Vector3(0, 0.3, 0) },
      uShape: { value: new THREE.Vector4(o.width, o.minPx, o.sway || 0, o.soft ? 1 : 0) },
      uPix: { value: 0.001 }, uTime: { value: 0 },
      uCar: { value: new THREE.Vector4(0, 0, 1, 0) }, uCarSize: { value: new THREE.Vector3(0, 0, 0) },
      uColor: { value: new THREE.Vector4(1, 1, 1, 1) },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader: PRECIP_VERT, fragmentShader: PRECIP_FRAG,
      transparent: true, depthWrite: false, premultipliedAlpha: true,
      side: THREE.DoubleSide,                     // a streak's quad can face either way, depending on how it leans
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.noAO = true;
    this.mesh.userData.noCull = true;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }

  // amount 0 … 1; vel = how the drops move through the air (m/s); camera: the game camera
  update(dt, amount, vel, camera, opacity) {
    const on = amount > 0.003 && opacity > 0.003;
    this.mesh.visible = on;
    if (!on) return;
    const u = this.u, box = this.box;
    this.geo.instanceCount = Math.max(1, Math.floor(this.count * Math.min(1, amount)));
    const sh = u.uShift.value;                    // wrapped at four boxes, which every fall speed divides evenly
    sh.x = (sh.x + vel.x * dt) % (box.x * 4); sh.y = (sh.y + vel.y * dt) % (box.y * 4); sh.z = (sh.z + vel.z * dt) % (box.z * 4);
    // the box sits a little ahead of where you look, so fewer drops are wasted behind you
    const e = camera.matrixWorld.elements;
    const fx = -e[8], fz = -e[10], fl = Math.hypot(fx, fz) || 1;
    u.uCentre.value.set(camera.position.x + (fx / fl) * box.x * 0.28, camera.position.y + box.y * 0.12, camera.position.z + (fz / fl) * box.z * 0.28);
    const st = u.uStreak.value.set((vel.x - FX.camVel.x) * this.shutter, (vel.y - FX.camVel.y) * this.shutter, (vel.z - FX.camVel.z) * this.shutter);
    const sl = st.length();
    if (sl > this.maxLen) st.multiplyScalar(this.maxLen / sl);
    u.uPix.value = 2 * Math.tan((camera.fov * Math.PI) / 360) / Math.max(1, window.innerHeight);
    u.uTime.value = FX.time % 1000;
    u.uColor.value.w = opacity;
  }

  // the car to keep dry inside (null = none)
  shelter(car) {
    const s = this.u.uCarSize.value;
    if (!car || !car.group) { s.y = 0; return; }
    const g = car.group;
    this.u.uCar.value.set(g.position.x, g.position.z, Math.cos(g.rotation.y), Math.sin(g.rotation.y));
    s.set(1.75, (car.length || 14) / 2 + 0.4, g.position.y + (car.topY || 4.2) + 0.6);
  }
}

// ---- splashes ---------------------------------------------------------------------------------
const SPLASH_LIFE = 0.34;
const SPLASH_VERT = /* glsl */`
  attribute vec4 aPos;     // where it landed, w = when
  attribute float aKind;   // 0 = a ring lying on the ground, 1 = the little crown that jumps up
  uniform float uTime;
  varying vec2 vUv;
  varying vec2 vK;         // x = kind, y = age 0 … 1
  void main() {
    float age = (mod(uTime - aPos.w + 500.0, 1000.0) - 500.0) / ${SPLASH_LIFE.toFixed(2)};
    vUv = uv;
    vK = vec2(aKind, age);
    if (age <= 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec4 mv;
    if (aKind < 0.5) {
      float r = 0.05 + 0.2 * age;
      mv = viewMatrix * vec4(aPos.xyz + vec3(position.x * r, 0.03, position.y * r), 1.0);
    } else {
      float h = 0.1 * sin(age * 3.1416);
      mv = viewMatrix * vec4(aPos.xyz + vec3(0.0, 0.03 + (position.y + 0.5) * h, 0.0), 1.0);
      mv.x += position.x * 0.07;
    }
    gl_Position = projectionMatrix * mv;
  }`;
const SPLASH_FRAG = /* glsl */`
  uniform vec4 uColor;
  varying vec2 vUv;
  varying vec2 vK;
  void main() {
    vec2 q = vUv * 2.0 - 1.0;
    float m;
    if (vK.x < 0.5) { float d = length(q); m = smoothstep(0.5, 0.74, d) * (1.0 - smoothstep(0.82, 1.0, d)); }
    else m = (1.0 - smoothstep(0.2, 1.0, abs(q.x) + max(0.0, q.y) * 0.6)) * 0.8;
    float a = m * (1.0 - vK.y) * uColor.a;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor.rgb * a, a);
  }`;

export class Splashes {
  constructor(scene, count) {
    this.n = count & ~1;                          // two shapes (ring + crown) per splash
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    const pos = new Float32Array(this.n * 4).fill(-999);
    const kind = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) kind[i] = i & 1;
    this.aPos = new THREE.InstancedBufferAttribute(pos, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPos', this.aPos);
    geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1));
    geo.instanceCount = this.n;
    this.u = { uTime: { value: 0 }, uColor: { value: new THREE.Vector4(1, 1, 1, 1) } };
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader: SPLASH_VERT, fragmentShader: SPLASH_FRAG,
      transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.noAO = true;
    this.mesh.userData.noCull = true;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
    this.cursor = 0; this.acc = 0; this.idle = 1;
    this.range = { start: 0, count: 0 };
  }

  // amount 0 … 1; groundAt(x, z) gives the height to land on
  update(dt, amount, camera, groundAt, opacity) {
    if (!this.n) return;
    const t = FX.time % 1000;
    this.u.uTime.value = t;
    this.u.uColor.value.w = opacity;
    if (amount < 0.05) {
      this.idle += dt;
      if (this.idle > SPLASH_LIFE) this.mesh.visible = false;
      return;
    }
    this.idle = 0;
    this.mesh.visible = true;
    this.acc += (this.n / 2 / SPLASH_LIFE) * amount * dt;
    let made = Math.min(this.n / 2, Math.floor(this.acc));
    this.acc -= made;
    if (!made) return;
    const e = camera.matrixWorld.elements;
    const fx = -e[8], fz = -e[10], fl = Math.hypot(fx, fz) || 1;
    const cx = camera.position.x + (fx / fl) * 7, cz = camera.position.z + (fz / fl) * 7;
    const P = this.aPos.array;
    const first = this.cursor;
    let wrapped = false;
    while (made-- > 0) {
      const r = 1.5 + Math.random() * Math.random() * 15, a = Math.random() * 6.283;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const y = groundAt(x, z, camera.position.y);
      for (let k = 0; k < 2; k++) {
        const o = (this.cursor + k) * 4;
        P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = t;
      }
      this.cursor += 2;
      if (this.cursor >= this.n) { this.cursor = 0; wrapped = true; }
    }
    if (wrapped) sendRange(this.aPos, this.range, 0, this.n * 4);
    else sendRange(this.aPos, this.range, first * 4, (this.cursor - first) * 4);
  }
}

// ---- rain on the cab windows ------------------------------------------------------------------
// One sheet drawn across the whole picture, 3.2 m from the eye. The cab's own walls, roof and desk
// are nearer than that and hide it, so the drops show only where you look out. The cab's side and
// front windows are live pictures taken by a camera outside (cabinterior.js); the sheet is drawn in
// those pictures too, which is what puts the drops on those panes.
const GLASS_VERT = /* glsl */`
  uniform float uDist;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 c = projectionMatrix * vec4(0.0, 0.0, -uDist, 1.0);
    gl_Position = vec4(position.xy * 2.0, c.z / c.w, 1.0);
  }`;
const GLASS_FRAG = /* glsl */`
  uniform float uTime;
  uniform float uAmount;
  uniform float uAspect;
  uniform float uSlip;       // how hard the wind of your own speed pushes the drops sideways
  uniform vec3 uLight;
  varying vec2 vUv;
  vec3 hash3(vec2 p) {
    vec3 q = vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)));
    return fract(sin(q) * 43758.5453);
  }
  // one drop: x = how much of it covers this pixel, y = light (-1 = its dark upper rim … 1 = the bright
  // lower part where it shows the sky upside down, more on its small highlight)
  vec2 drop(vec2 d, float r) {
    d.y *= 0.82;                                             // a little taller than wide
    float l = length(d);
    float m = 1.0 - smoothstep(r * 0.72, r, l);
    float spec = 1.0 - smoothstep(0.0, r * 0.3, length(d - vec2(-0.32, 0.3) * r));
    return vec2(m, clamp(-d.y / r, -1.0, 1.0) * 0.9 + spec * 1.3 - smoothstep(r * 0.55, r, l) * 0.5);
  }
  void main() {
    vec2 uv = vec2(vUv.x * uAspect, vUv.y);
    float cover = 0.0, light = 0.0;
    // still drops that swell, sit and dry off: a few big ones, many small
    for (int k = 0; k < 2; k++) {
      float sc = k == 0 ? 7.0 : 17.0;
      vec2 g = uv * sc + float(k) * 7.3;
      vec2 id = floor(g);
      vec3 h = hash3(id + float(k) * 31.0);
      float t = fract(uTime * (0.04 + 0.07 * h.z) + h.x);
      float live = step(h.y, uAmount * (k == 0 ? 0.4 : 0.6)) * smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.6, 1.0, t));
      vec2 d = fract(g) - 0.5 - (h.xy - 0.5) * 0.6;
      vec2 r = drop(d, (0.05 + 0.15 * h.z * h.z) * (0.6 + 0.4 * smoothstep(0.0, 0.3, t)));
      cover = max(cover, r.x * live);
      light = mix(light, r.y, r.x * live);
    }
    #if GLASS_LAYERS > 1
    // drops that gather and run down the glass, leaving a thin wet trail
    {
      vec2 g = vec2(uv.x * 8.0 + uv.y * uSlip, uv.y * 1.4);
      float col = floor(g.x);
      vec3 h = hash3(vec2(col, 3.0));
      float live = step(h.y, uAmount * 0.8);
      float y = fract(g.y + uTime * (0.08 + 0.2 * h.z) + h.x);          // 0 at the head … 1 far up the trail
      float wob = sin(g.y * 7.0 + h.x * 30.0) * 0.07 * (1.0 - h.z * 0.5);
      float x = fract(g.x) - 0.5 - (h.x - 0.5) * 0.5 - wob;
      vec2 r = drop(vec2(x, (y - 0.04) * 5.7), 0.1);                    // (a cell is 5.7 times as tall as it is wide)
      float trail = (1.0 - smoothstep(0.012, 0.035, abs(x))) * smoothstep(0.03, 0.07, y) * (1.0 - smoothstep(0.08, 0.5, y));
      cover = max(cover, max(r.x, trail * 0.35) * live);
      light = mix(light, mix(0.2, r.y, r.x), max(r.x, trail) * live);
    }
    #endif
    float a = cover * (0.3 + 0.25 * abs(light));              // mostly clear: you see the rim and the glint
    if (a < 0.01) discard;
    vec3 c = uLight * clamp(0.55 + 0.6 * light, 0.05, 1.6);
    gl_FragColor = vec4(c * a, a);
  }`;

export class GlassDrops {
  constructor(scene, layers) {
    this.on = layers > 0;
    if (!this.on) return;
    this.u = {
      uDist: { value: 3.2 }, uTime: { value: 0 }, uAmount: { value: 0 }, uAspect: { value: 1.6 }, uSlip: { value: 0 },
      uLight: { value: new THREE.Color(0.6, 0.65, 0.7) },
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, defines: { GLASS_LAYERS: layers },
      transparent: true, depthWrite: false, premultipliedAlpha: true,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.noAO = true;
    this.mesh.userData.noCull = true;
    this.mesh.renderOrder = -20;                  // before the window glass itself, which then tints it
    scene.add(this.mesh);
    this.wet = 0;
  }

  // rain 0 … 1; inCab: looking out of a driving cab; speed: how fast the engine is going (m/s)
  update(dt, rain, inCab, speed, light) {
    if (!this.on) return;
    // the glass wets in a few seconds and takes a while to dry
    const target = inCab ? rain : 0;
    if (target > this.wet) this.wet = Math.min(target, this.wet + dt / 4);
    else this.wet = Math.max(target, this.wet - dt / (inCab ? 14 : 0.5));
    const show = inCab && this.wet > 0.01;
    this.mesh.visible = show;
    if (!show) return;
    const u = this.u;
    u.uTime.value = FX.time % 1000;
    u.uAmount.value = this.wet;
    u.uAspect.value = window.innerWidth / Math.max(1, window.innerHeight);
    u.uSlip.value = Math.min(2.5, speed * 0.06);
    u.uLight.value.copy(light);
  }
}
