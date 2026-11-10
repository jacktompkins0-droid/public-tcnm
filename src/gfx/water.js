// gfx/water.js — reflective, rippling water for rivers, lakes, pools and the sea.
// A physically based surface (very smooth, so it mirrors the live sky through
// the environment map, with a natural Fresnel falloff) whose normal is two
// scrolling ripple maps sampled in world space — so any water mesh, whatever
// its UVs, gets seamless, moving waves.
import * as THREE from 'three';
import { GFX_TIME } from './settings.js';

let NORMALS = null;
function normals() {
  if (!NORMALS) {
    NORMALS = new THREE.TextureLoader().load(new URL('../../assets/textures/water/waternormals.jpg', import.meta.url).href);
    NORMALS.wrapS = NORMALS.wrapT = THREE.RepeatWrapping;
    NORMALS.anisotropy = 4;
  }
  return NORMALS;
}

export function makeWaterMaterial({
  color = 0x1d5872, opacity = 0.9, side = THREE.FrontSide, scale = 1, strength = 0.55, flow = 1,
} = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color, roughness: 0.04, metalness: 0.0,
    transparent: opacity < 1, opacity, side,
  });
  mat.envMapIntensity = 1.35;
  mat.userData.isWater = true;
  mat.userData.noAO = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tWaterN = { value: normals() };
    shader.uniforms.uTime = GFX_TIME;
    shader.uniforms.uWScale = { value: scale };
    shader.uniforms.uWStrength = { value: strength };
    shader.uniforms.uWFlow = { value: flow };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;\nuniform sampler2D tWaterN;\nuniform float uTime, uWScale, uWStrength, uWFlow;')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        {
          float tt = uTime * uWFlow;
          vec2 p = vWaterPos.xz * uWScale;
          vec3 n1 = texture2D(tWaterN, p * 0.021 + vec2(tt * 0.011, tt * 0.007)).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(tWaterN, p * 0.067 + vec2(-tt * 0.016, tt * 0.012)).xyz * 2.0 - 1.0;
          vec3 n3 = texture2D(tWaterN, p * 0.19 + vec2(tt * 0.02, -tt * 0.025)).xyz * 2.0 - 1.0;
          vec2 slope = (n1.xy * 0.5 + n2.xy * 0.35 + n3.xy * 0.15) * uWStrength;
          vec3 nW = normalize(vec3(slope.x, 1.0, slope.y));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        }`);
  };
  mat.customProgramCacheKey = () => 'tcnm-water';
  return mat;
}
