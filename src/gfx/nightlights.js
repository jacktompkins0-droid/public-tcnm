// gfx/nightlights.js — what makes night look lit instead of merely dim.
//
// The world has thousands of lamps and a few dozen trains; WebGL can afford a
// handful of real lights. So nearly all of it is drawn, not lit:
//
//   • POOLS   every lamp lays a warm disc of light on the ground under it and
//             every lit window a paler patch in front of the wall: one instanced,
//             additive draw call for the whole map.
//   • LIGHTS  a small fixed set of real point lights (GFX.lampLights: 2 on Ultra,
//             1 on High, none on Medium), on only after dark, is handed to the lamps nearest the
//             camera and faded as it moves on, so walls, trains and people close
//             to you really are lit by the lamp they stand under.
//   • BEAMS   each locomotive near you throws a soft cone of light down the
//             track (brighter in rain), one instanced draw call.
//   • GLARE   headlights flare when they point at you; red marker lights show
//             on the last car. They are bright enough for the bloom pass.
//
// Builders register sources while the world is put up (addLamp, addWindowSpill);
// gfx/realism.js owns the instance (`gfx.night`) and drives it every frame;
// main.js hands it the trains and the walkable-ground function with
// `gfx.night.wire({ trains, groundAt })`.
import * as THREE from 'three';
import { GFX } from './settings.js';

const WARM = new THREE.Color(1.0, 0.7, 0.4);
const LAMPS = [];        // { x, y, z, r, g, b, rad, pow, ground (or null), spill: 0|1, nx, nz }
let dirty = false;

// a lamp burning at (x, y, z). o.color; o.radius: reach of its pool on the ground (default from its height);
// o.ground: height of the surface under it, if the caller knows (else found with groundAt);
// o.floor: the height the builder stood it on (used when that is above the walkable ground found there)
export function addLamp(x, y, z, o = {}) {
  const c = new THREE.Color(o.color ?? 0xffc98a).lerp(WARM, 0.3);      // sodium and oil lamps: warmer than the white the models are painted
  LAMPS.push({ x, y, z, r: c.r, g: c.g, b: c.b, rad: o.radius || 0, pow: o.power ?? 1, ground: o.ground ?? null, floor: o.floor ?? null, spill: 0 });
  dirty = true;
}

// a lit window or sign w wide whose sill is near (x, y, z), facing `yaw`: light falls on the ground in front of it
export function addWindowSpill(x, y, z, yaw, w = 1.2, color = 0xffcf8c, floor = null) {
  const c = new THREE.Color(color);
  const reach = 1.3 + w * 0.5;
  LAMPS.push({ x: x + Math.sin(yaw) * reach, y, z: z + Math.cos(yaw) * reach, r: c.r, g: c.g, b: c.b, rad: reach + 0.6, pow: 0.55, ground: null, floor, spill: 1 });
  dirty = true;
}

const POOL_VERT = /* glsl */`
  attribute vec4 aTint;
  varying vec2 vP;
  varying vec4 vTint;
  varying float vFog;
  uniform float uFog;
  void main() {
    vP = position.xz * 2.0;
    vTint = aTint;
    vec4 mv = modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
    float d = length( mv.xyz ) * uFog;
    vFog = exp( - d * d );
    gl_Position = projectionMatrix * mv;
  }`;
const POOL_FRAG = /* glsl */`
  varying vec2 vP;
  varying vec4 vTint;
  varying float vFog;
  uniform float uNight;
  void main() {
    float d = length( vP );
    if ( d >= 1.0 ) discard;
    float a = 1.0 - d;
    a = a * a * ( 0.55 + 0.45 * a );            // bright under the lamp, a long soft edge
    gl_FragColor = vec4( vTint.rgb * ( vTint.a * a * uNight * vFog ), 1.0 );
  }`;

const BEAM_VERT = /* glsl */`
  attribute float aPow;
  varying float vT;
  varying float vEdge;
  varying float vPow;
  void main() {
    vT = position.z;
    vPow = aPow;
    mat4 m = modelViewMatrix * instanceMatrix;
    vec4 mv = m * vec4( position, 1.0 );
    vec3 n = normalize( mat3( m ) * vec3( position.xy, 0.0 ) + vec3( 0.0, 0.0, 1e-5 ) );
    vEdge = abs( dot( n, normalize( - mv.xyz ) ) );
    gl_Position = projectionMatrix * mv;
  }`;
const BEAM_FRAG = /* glsl */`
  varying float vT;
  varying float vEdge;
  varying float vPow;
  uniform float uNight;
  uniform vec3 uColor;
  void main() {
    float along = ( 1.0 - vT ) * ( 1.0 - vT ) * smoothstep( 0.0, 0.03, vT );
    float a = along * vEdge * vEdge * vPow * uNight;      // soft at the rim, gone when you look straight down it
    gl_FragColor = vec4( uColor * a, 1.0 );
  }`;

const GLARE_VERT = /* glsl */`
  attribute vec4 aTint;      // rgb, size in metres
  varying vec3 vTint;
  uniform float uScale;
  void main() {
    vTint = aTint.rgb;
    vec4 mv = modelViewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp( aTint.a * uScale / max( 0.1, - mv.z ), 2.0, 220.0 );
  }`;
const GLARE_FRAG = /* glsl */`
  varying vec3 vTint;
  uniform float uNight;
  void main() {
    float d = length( gl_PointCoord * 2.0 - 1.0 );
    if ( d >= 1.0 ) discard;
    float a = 1.0 - d;
    a = a * a * a * 0.6 + smoothstep( 0.82, 1.0, a ) * 2.4;     // wide soft flare, small hot core for the bloom
    gl_FragColor = vec4( vTint * ( a * uNight ), 1.0 );
  }`;

function additive(vertexShader, fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}

const CELL = 48;

export function initNightLights({ scene, camera }) {
  const uNight = { value: 0 }, uFog = { value: 0.0004 };
  let groundAt = null, trains = null;
  let night = 0;
  const tune = { pool: 1, lamp: 1, beam: 1, glare: 1, off: false };      // live multipliers (TCNM.gfx.night.tune)
  const uPool = { value: 1 };

  // ---- pools ------------------------------------------------------------------
  const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const poolMat = additive(POOL_VERT, POOL_FRAG, { uNight: uPool, uFog });
  poolMat.polygonOffset = true; poolMat.polygonOffsetFactor = -2; poolMat.polygonOffsetUnits = -4;
  let pools = null;
  let grid = new Map();           // "cx,cz" → lamps with a pool that may carry a real light
  let built = 0;                  // how many of LAMPS are in the mesh
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

  function settle(L) {            // where the light lands: the walkable surface under the lamp, and how it slopes
    let g = L.ground;
    L.nx = 0; L.nz = 0;
    if (g == null) {
      g = groundAt ? groundAt(L.x, L.z, L.y) : L.y - 3;
      if (groundAt) {
        const e = 1.5;
        const gx = groundAt(L.x + e, L.z, L.y) - groundAt(L.x - e, L.z, L.y), gz = groundAt(L.x, L.z + e, L.y) - groundAt(L.x, L.z - e, L.y);
        if (Math.abs(gx) < 2 && Math.abs(gz) < 2) { L.nx = -gx / (2 * e); L.nz = -gz / (2 * e); }   // a kerb or platform edge is not a slope
      }
    }
    // a deck the builder stood the lamp on (a platform nobody registered as walkable) beats the land under it
    if (L.floor != null && L.floor > g && L.floor < L.y - 0.1) { g = L.floor; L.nx = 0; L.nz = 0; }
    L.gy = g;
    const h = L.y - g;
    L.ok = h > (L.spill ? 0.2 : 1.6) && h < 16;        // runway lights and rooftop beacons throw no pool
    if (!L.rad) L.rad = Math.min(11, 2.2 + h * 1.05);
  }

  function rebuild() {
    if (!groundAt) return;
    const list = [];
    for (const L of LAMPS) { if (L.ok === undefined) settle(L); if (L.ok) list.push(L); }
    built = LAMPS.length; dirty = false;
    if (pools) { scene.remove(pools); pools.geometry.dispose(); pools.dispose(); pools = null; }
    grid = new Map();
    if (!list.length) return;
    const geo = quad.clone();
    const tint = new Float32Array(list.length * 4);
    pools = new THREE.InstancedMesh(geo, poolMat, list.length);
    list.forEach((L, i) => {
      _n.set(L.nx, 1, L.nz).normalize();
      _q.setFromUnitVectors(_up, _n);
      _p.set(L.x, L.gy + 0.07, L.z);
      _s.set(L.rad * 2, 1, L.rad * 2);
      pools.setMatrixAt(i, _m.compose(_p, _q, _s));
      const k = (L.spill ? 0.16 : 0.32) * L.pow;
      tint[i * 4] = L.r; tint[i * 4 + 1] = L.g; tint[i * 4 + 2] = L.b; tint[i * 4 + 3] = k;
      if (!L.spill) {
        const key = Math.floor(L.x / CELL) + ',' + Math.floor(L.z / CELL);
        let c = grid.get(key); if (!c) grid.set(key, c = []);
        c.push(L);
      }
    });
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 4));
    pools.instanceMatrix.needsUpdate = true;
    pools.frustumCulled = false;
    pools.renderOrder = 2;
    pools.userData.noAO = true;
    pools.matrixAutoUpdate = false;
    pools.visible = false;
    scene.add(pools);
  }

  // ---- real lights for the nearest lamps ----------------------------------------
  const slots = [];
  for (let i = 0; i < GFX.lampLights; i++) {
    const light = new THREE.PointLight(0xffc98a, 0, 20, 1.6);
    light.userData.lampLight = true;
    // On only after dark (a real light costs a little on every lit pixel). three.js builds a second set of
    // shaders for "with lamp lights"; they start switched on so the loading screen's warm-up render builds
    // that set there, and dusk then swaps to it without a hitch.
    scene.add(light);
    slots.push({ light, lamp: null, k: 0 });
  }
  const near = [];
  const _f = new THREE.Vector3(), _look = new THREE.Vector3();
  let pickClock = 0;
  function pickNearest() {
    near.length = 0;
    camera.getWorldDirection(_look);
    _f.copy(camera.position).addScaledVector(_look, 7);
    const cx = Math.floor(_f.x / CELL), cz = Math.floor(_f.z / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const c = grid.get((cx + i) + ',' + (cz + j));
      if (!c) continue;
      for (const L of c) {
        const d = (L.x - _f.x) ** 2 + (L.y - _f.y) ** 2 + (L.z - _f.z) ** 2;
        if (d < 60 * 60) { L._d = d; near.push(L); }
      }
    }
    near.sort((a, b) => a._d - b._d);
    near.length = Math.min(near.length, slots.length);
  }
  let warm = 0;
  function updateLights(dt) {
    if (!slots.length) return;
    const lit = night > 0.001 || warm++ < 3;
    if (slots[0].light.visible !== lit) for (const s of slots) s.light.visible = lit;
    pickClock -= dt;
    if (pickClock <= 0) { pickClock = 0.2; if (night > 0.02) pickNearest(); else near.length = 0; }
    for (const s of slots) {
      const keep = s.lamp && near.includes(s.lamp);
      s.k = Math.max(0, Math.min(1, s.k + (keep ? dt : -dt) * 3.5));
      if (!keep && s.k === 0) {
        s.lamp = near.find((L) => !slots.some((o) => o.lamp === L)) || null;
        if (s.lamp) {
          const L = s.lamp, h = L.y - L.gy;
          s.light.position.set(L.x, L.y - 0.25, L.z);
          s.light.color.setRGB(L.r, L.g, L.b);
          s.light.distance = Math.max(14, h * 3.2);
          s.base = 1.7 * h * h * L.pow;         // about the same light on the ground whatever the height of the post
        }
      }
      s.light.intensity = s.lamp ? s.base * s.k * night * tune.lamp : 0;
    }
  }

  // ---- trains: beams, headlight glare, red markers -------------------------------
  const BEAMS = GFX.beams, PTS = BEAMS * 3;
  const cone = new THREE.CylinderGeometry(1, 0.03, 1, 48, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);   // tip at the lamp, opening along +z
  const beamPow = new THREE.InstancedBufferAttribute(new Float32Array(BEAMS), 1);
  beamPow.setUsage(THREE.DynamicDrawUsage);
  cone.setAttribute('aPow', beamPow);
  const beamMat = additive(BEAM_VERT, BEAM_FRAG, { uNight, uColor: { value: new THREE.Color(1.0, 0.9, 0.68) } });
  beamMat.side = THREE.DoubleSide;
  const beams = new THREE.InstancedMesh(cone, beamMat, BEAMS);
  beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  beams.frustumCulled = false; beams.matrixAutoUpdate = false; beams.renderOrder = 4; beams.userData.noAO = true;
  beams.count = 0; beams.visible = false;
  scene.add(beams);

  const glarePos = new THREE.BufferAttribute(new Float32Array(PTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const glareTint = new THREE.BufferAttribute(new Float32Array(PTS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const glareGeo = new THREE.BufferGeometry();
  glareGeo.setAttribute('position', glarePos);
  glareGeo.setAttribute('aTint', glareTint);
  const uScale = { value: 600 };
  const glare = new THREE.Points(glareGeo, additive(GLARE_VERT, GLARE_FRAG, { uNight, uScale }));
  glare.frustumCulled = false; glare.matrixAutoUpdate = false; glare.renderOrder = 5; glare.visible = false;
  scene.add(glare);

  const _head = new THREE.Vector3(), _fw = new THREE.Vector3(), _tail = new THREE.Vector3(), _to = new THREE.Vector3();
  const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.035);
  const _bs = new THREE.Vector3(), _side = new THREE.Vector3();
  const order = [];
  function updateTrains(haze) {
    let nb = 0, np = 0;
    const list = trains ? (typeof trains === 'function' ? trains() : trains) : null;
    if (list && night > 0.02) {
      order.length = 0;
      for (const e of list) {
        const tr = e.train || e, loco = tr && tr.cars && tr.cars[0];
        if (!loco || !loco.group || loco.group.visible === false || e.noLights) continue;      // noLights: cars set out with no engine (no headlight, no markers)
        const d = loco.group.position.distanceToSquared(camera.position);
        if (d < 1200 * 1200) { tr._nd = d; order.push(tr); }
      }
      order.sort((a, b) => a._nd - b._nd);
      for (let i = 0; i < order.length && nb < BEAMS; i++) {
        const tr = order[i], loco = tr.cars[0], last = tr.cars[tr.cars.length - 1];
        const lit = loco.isLoco !== false;
        const lg = loco.group;
        _fw.set(0, 0, 1).transformDirection(lg.matrixWorld);
        const hy = Math.min(3.3, (loco.topY || 3.9) * 0.74);
        _head.set(0, hy, (loco.length || 16) / 2 - 0.15).applyMatrix4(lg.matrixWorld);
        if (lit) {
          // the beam
          _bq.setFromRotationMatrix(lg.matrixWorld).multiply(_tilt);
          const len = 60;
          _bs.set(len * 0.075, len * 0.075, len);
          beams.setMatrixAt(nb, _bm.compose(_head, _bq, _bs));
          beamPow.array[nb] = 0.2 * (1 + haze * 1.6) * tune.beam;
          nb++;
          // glare: strong when the lamp points at you, a glimmer from the side
          _to.copy(camera.position).sub(_head).normalize();
          const facing = Math.max(0, _to.dot(_fw));
          const g = (0.25 + 2.2 * facing * facing * facing) * tune.glare;
          glarePos.setXYZ(np, _head.x + _fw.x * 0.2, _head.y, _head.z + _fw.z * 0.2);
          glareTint.setXYZW(np, 1.0 * g, 0.9 * g, 0.66 * g, 1.6 + 2.6 * facing);
          np++;
        }
        // two red markers on the back of the train
        const tg = last.group, tl = (last.length || 16) / 2;
        _side.set(1, 0, 0).transformDirection(tg.matrixWorld);
        _tail.set(0, Math.min(2.9, (last.topY || 3.9) * 0.62), -tl + 0.05).applyMatrix4(tg.matrixWorld);
        _to.copy(camera.position).sub(_tail).normalize();
        _fw.set(0, 0, -1).transformDirection(tg.matrixWorld);
        const back = Math.max(0, _to.dot(_fw));
        if (back > 0.02 && (tr.cars.length > 1 || !lit)) {
          const g = 0.5 + 1.5 * back;
          for (const sgn of [-1, 1]) {
            glarePos.setXYZ(np, _tail.x + _side.x * sgn * 1.05, _tail.y, _tail.z + _side.z * sgn * 1.05);
            glareTint.setXYZW(np, 1.0 * g, 0.06 * g, 0.03 * g, 0.75);
            np++;
          }
        }
      }
    }
    beams.count = nb; beams.visible = nb > 0;
    glare.visible = np > 0;
    if (nb) { beams.instanceMatrix.needsUpdate = true; beamPow.needsUpdate = true; }
    if (np) { glareGeo.setDrawRange(0, np); glarePos.needsUpdate = true; glareTint.needsUpdate = true; }
  }

  // night: 0 by day … 1 in full dark. haze: 0 clear … 1 rain or fog (beams show more). fogDensity: the scene's.
  function update(dt, nightAmt, haze = 0, fogDensity = 0.0004, pixelHeight = 720) {
    if (tune.off) nightAmt = 0;            // everything here off (for comparing frame times)
    night = Math.max(0, Math.min(1, (nightAmt - 0.3) / 0.5));
    night = night * night * (3 - 2 * night);
    uNight.value = night;
    uPool.value = night * tune.pool;
    uFog.value = fogDensity;
    uScale.value = pixelHeight * 0.9;
    if (night > 0.02 && groundAt && (dirty || built !== LAMPS.length)) rebuild();
    if (pools) pools.visible = night > 0.02;
    updateLights(dt);
    updateTrains(haze);
  }

  return {
    update,
    wire(o) {
      if (o.groundAt) groundAt = o.groundAt;
      if (o.trains) trains = o.trains;
      // the driver's real headlight: a tighter, soft-edged cone (it was a 60-degree flood that whited out the grass)
      if (o.headlight) { o.headlight.angle = 0.36; o.headlight.penumbra = 0.9; }
    },
    get lamps() { return LAMPS.length; },
    list: LAMPS,
    get pools() { return pools ? pools.count : 0; },
    slots,
    tune,
  };
}
