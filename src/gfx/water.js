// gfx/water.js — water for rivers, lakes, pools and the sea.
// A physically based surface (very smooth, so it mirrors the live sky through the environment map, with a
// natural Fresnel falloff) whose normal is scrolling ripple maps sampled in world space, so any water mesh,
// whatever its UVs, gets seamless, moving waves. On top of that:
//   • depth: the shader reads how high the ground is under each pixel (gfx/groundmap.js), so the water is
//     pale and clear over the shallows at the bank and dark in the channel
//   • foam: a soft white line that laps where the water meets the land, and white water in rapids
//   • flow: on a river (riverFlowMaterial + addRiverFlow) the ripples are carried downstream, faster where
//     the river is steeper
//   • glitter: sharp sparkles of the sun on the ripples, strongest when the sun is low
//   • at a grazing angle the surface goes fully reflective even where it is shallow and clear
// There is no second "mirror" pass over the scene at any quality level: reflections are the sky's own
// environment map, which costs nothing extra.
import * as THREE from 'three';
import { GFX, GFX_TIME } from './settings.js';
import { GROUND_MAP, GM_GLSL } from './groundmap.js';

let NORMALS = null;
function normals() {
  if (!NORMALS) {
    NORMALS = new THREE.TextureLoader().load(new URL('../../assets/textures/water/waternormals.jpg', import.meta.url).href);
    NORMALS.wrapS = NORMALS.wrapT = THREE.RepeatWrapping;
    NORMALS.anisotropy = 4;
  }
  return NORMALS;
}

const LIGHT = GFX.quality === 'medium';            // touch devices: fewer ripple layers

// Dry boxes: rooms dug below the water level (the airports' Lower Level under Galveston Island, lowerlevel.js). The
// sea is one flat sheet across the whole map, so it would cut through such a room; no water is drawn inside a box.
// Each is (x0, z0, x1, z1) in the world, for water below `top`. Up to four.
const DRY = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, DRY_TOP = { value: [0, 0, 0, 0] }, DRY_N = { value: 0 };
export function addDryBox(x0, z0, x1, z1, top) {
  if (DRY_N.value >= 4) { console.warn('addDryBox: only four dry boxes'); return; }
  DRY.value[DRY_N.value].set(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)); DRY_TOP.value[DRY_N.value] = top; DRY_N.value++;
}

//   shore: false for water in a built basin (a swimming pool), which has no bank to foam against
export function makeWaterMaterial(opts = {}) {
  const { color = 0x1d5872, opacity = 0.9, side = THREE.FrontSide, scale = 1, strength = 0.55, flow = 1, shore = true, river = false } = opts;
  const mat = new THREE.MeshStandardMaterial({
    color, roughness: 0.04, metalness: 0.0,
    transparent: opacity < 1, opacity, side,
  });
  mat.envMapIntensity = 1.35;
  mat.userData.isWater = true;
  mat.userData.noAO = true;
  mat.userData.waterOpts = opts;
  mat.defines = { ...(mat.defines || {}) };
  if (shore) mat.defines.WATER_SHORE = '';
  if (river) mat.defines.WATER_RIVER = '';
  if (LIGHT) mat.defines.WATER_LIGHT = '';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tWaterN = { value: normals() };
    shader.uniforms.uTime = GFX_TIME;
    shader.uniforms.uWScale = { value: scale };
    shader.uniforms.uWStrength = { value: strength };
    shader.uniforms.uWFlow = { value: flow };
    shader.uniforms.uDry = DRY; shader.uniforms.uDryTop = DRY_TOP; shader.uniforms.uDryN = DRY_N;
    shader.uniforms.tGmHeight = GROUND_MAP.tGmHeight;
    shader.uniforms.uGmHeight = GROUND_MAP.uGmHeight;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vWaterPos;
        #ifdef WATER_RIVER
          attribute vec3 aFlow;                    // which way the water runs (x, z) and how fast, in metres a second
          varying vec3 vWaterFlow;
        #endif`)
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        vWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #ifdef WATER_RIVER
          vWaterFlow = aFlow;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vWaterPos;
        uniform sampler2D tWaterN;
        uniform float uTime, uWScale, uWStrength, uWFlow;
        uniform vec4 uDry[4]; uniform float uDryTop[4]; uniform int uDryN;
        #ifdef WATER_RIVER
          varying vec3 vWaterFlow;
        #endif
        ${GM_GLSL}
        float wFoam;
        // three layers of ripples (two on Medium), each drifting its own way
        vec2 wRipples(vec2 p, float tt) {
          vec2 n = (texture2D(tWaterN, p * 0.021 + vec2(tt * 0.011, tt * 0.007)).xy * 2.0 - 1.0) * 0.5;
          n += (texture2D(tWaterN, p * 0.067 + vec2(-tt * 0.016, tt * 0.012)).xy * 2.0 - 1.0) * 0.35;
          #ifndef WATER_LIGHT
            n += (texture2D(tWaterN, p * 0.19 + vec2(tt * 0.02, -tt * 0.025)).xy * 2.0 - 1.0) * 0.15;
          #endif
          return n;
        }`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        for (int i = 0; i < 4; i++) {
          if (i < uDryN && vWaterPos.y < uDryTop[i] && vWaterPos.x > uDry[i].x && vWaterPos.z > uDry[i].y && vWaterPos.x < uDry[i].z && vWaterPos.z < uDry[i].w) discard;
        }
        wFoam = 0.0;
        {
          vec2 p = vWaterPos.xz * uWScale;
          float rapid = 0.0;
          #ifdef WATER_RIVER
            rapid = smoothstep(1.7, 3.4, vWaterFlow.z);
          #endif
          #ifdef WATER_SHORE
          {
            // how deep the water is here: its own height less the ground's under it
            vec2 g = gmGround(vWaterPos.xz);
            float d = vWaterPos.y - g.x;
            // ground well above the water means a roofed or underground pool, not a bank: leave it be
            float known = g.y * smoothstep(-0.9, -0.3, d);
            d = max(d, 0.0);
            float deep = mix(1.0, 1.0 - exp(-d * 1.3), known);
            vec3 shallow = mix(diffuseColor.rgb, vec3(0.36, 0.52, 0.46), 0.6) * 1.35;
            diffuseColor.rgb = mix(shallow, diffuseColor.rgb * mix(1.0, 0.82, known), deep);
            diffuseColor.a = mix(0.18, min(1.0, diffuseColor.a + 0.07 * known), deep);
            // foam along the bank: a line that breathes in and out, broken up by two drifting noises
            float lap = 0.06 * sin(uTime * 0.9 + vWaterPos.x * 0.21 + vWaterPos.z * 0.17);
            float edge = known * (1.0 - smoothstep(0.04, 0.5 + lap + 0.3 * rapid, d));
            float fn = texture2D(tWaterN, p * 0.23 + vec2(uTime * 0.013, -uTime * 0.009)).x + texture2D(tWaterN, p * 0.61 - vec2(uTime * 0.021, uTime * 0.008)).y;
            wFoam = smoothstep(0.35, 0.6, edge * smoothstep(0.7, 1.1, fn + edge * 0.8));
          }
          #endif
          #ifdef WATER_RIVER
          if (rapid > 0.0) {
            // white water: streaks drawn out along the current and carried down it
            vec2 f = vWaterFlow.xy, across = vec2(-f.y, f.x);
            vec2 q = vec2(dot(vWaterPos.xz, f) * 0.05 - uTime * vWaterFlow.z * 0.05, dot(vWaterPos.xz, across) * 0.33);
            float s = texture2D(tWaterN, q).x * texture2D(tWaterN, q * vec2(2.3, 1.7) + 0.37).y;
            wFoam = max(wFoam, smoothstep(0.3, 0.5, rapid * smoothstep(0.2, 0.36, s)));
          }
          #endif
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.93), wFoam * 0.9);
          diffuseColor.a = max(diffuseColor.a, wFoam * 0.92);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.7, wFoam);')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        {
          vec2 p = vWaterPos.xz * uWScale;
          vec2 slope;
          float rough = 1.0;
          #ifdef WATER_RIVER
          {
            // carried along by the current. Two copies half a cycle apart, cross-faded, so the pattern slides
            // downstream for ever without smearing where the river bends.
            float spd = vWaterFlow.z, ph = uTime * 0.25, f0 = fract(ph), f1 = fract(ph + 0.5);
            vec2 run = vWaterFlow.xy * spd * 4.0 * uWScale;
            vec2 a = wRipples(p - run * f0, uTime * 0.6), b = wRipples(p - run * f1 + 13.7, uTime * 0.6);
            slope = mix(a, b, abs(2.0 * f0 - 1.0));
            rough += 1.3 * smoothstep(1.7, 3.4, spd);
          }
          #else
            slope = wRipples(p, uTime * uWFlow);
          #endif
          slope *= uWStrength * rough * (1.0 - 0.6 * wFoam);
          vec3 nW = normalize(vec3(slope.x, 1.0, slope.y));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
          vec3 wV = normalize(vViewPosition);
          // seen at a low angle water mirrors the sky however shallow and clear it is
          float fres = pow(1.0 - max(dot(normal, wV), 0.0), 5.0);
          diffuseColor.a = mix(diffuseColor.a, 1.0, clamp(0.04 + 0.96 * fres, 0.0, 1.0) * 0.92);
          #if NUM_DIR_LIGHTS > 0
          {
            // sun glitter: a finer, faster set of ripples catches the sun in sharp points. Strongest with the
            // sun low, when the path of light runs to the horizon.
            vec3 L = directionalLights[0].direction;
            float up = dot(L, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            float low = (1.0 - smoothstep(0.1, 0.6, up)) * smoothstep(-0.04, 0.04, up);
            vec2 g = (texture2D(tWaterN, p * 0.47 + vec2(uTime * 0.045, -uTime * 0.03)).xy * 2.0 - 1.0) + (texture2D(tWaterN, p * 1.13 - vec2(uTime * 0.05, uTime * 0.06)).xy * 2.0 - 1.0) * 0.7;
            vec3 nG = normalize((viewMatrix * vec4(normalize(vec3(slope.x + g.x * 0.22, 1.0, slope.y + g.y * 0.22)), 0.0)).xyz);
            float s = pow(max(dot(nG, normalize(L + wV)), 0.0), 700.0);
            totalEmissiveRadiance += directionalLights[0].color * s * (0.6 + 5.0 * low) * (1.0 - wFoam);
          }
          #endif
        }`);
  };
  mat.customProgramCacheKey = () => 'tcnm-water' + (shore ? 's' : '') + (river ? 'r' : '') + (LIGHT ? 'l' : '');
  return mat;
}

// ---- rivers -------------------------------------------------------------------
// The same water as `base`, but for a river ribbon that carries the flow attribute (addRiverFlow).
const RIVER = new Map();
export function riverFlowMaterial(base) {
  let m = RIVER.get(base);
  if (!m) RIVER.set(base, m = makeWaterMaterial({ ...(base.userData.waterOpts || {}), river: true }));
  return m;
}

// Give a river ribbon (two vertices a ring, laid along the river) its flow: downstream is downhill, and
// the steeper the stretch the faster it runs (about 0.7 m/s on a lowland river, 2 to 4 in a mountain canyon).
export function addRiverFlow(geo) {
  const pos = geo.attributes.position, rings = pos.count >> 1;
  const cx = (i) => (pos.getX(i * 2) + pos.getX(i * 2 + 1)) / 2, cy = (i) => (pos.getY(i * 2) + pos.getY(i * 2 + 1)) / 2, cz = (i) => (pos.getZ(i * 2) + pos.getZ(i * 2 + 1)) / 2;
  const down = cy(rings - 1) <= cy(0) ? 1 : -1;
  const flow = new Float32Array(pos.count * 3);
  const SPAN = 4;                                  // slope over a few rings each way, so one odd step is not a waterfall
  for (let i = 0; i < rings; i++) {
    const a = Math.max(0, i - 1), b = Math.min(rings - 1, i + 1), a2 = Math.max(0, i - SPAN), b2 = Math.min(rings - 1, i + SPAN);
    let dx = (cx(b) - cx(a)) * down, dz = (cz(b) - cz(a)) * down;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    let run = 0;
    for (let k = a2; k < b2; k++) run += Math.hypot(cx(k + 1) - cx(k), cz(k + 1) - cz(k));
    const grade = run > 0 ? Math.max(0, (cy(a2) - cy(b2)) * down) / run : 0;
    const speed = Math.min(5, 0.35 + 60 * grade);
    for (let k = 0; k < 2; k++) { const o = (i * 2 + k) * 3; flow[o] = dx; flow[o + 1] = dz; flow[o + 2] = speed; }
  }
  geo.setAttribute('aFlow', new THREE.BufferAttribute(flow, 3));
  return geo;
}
