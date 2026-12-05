// gfx/terrain.js — the ground material.
// The world's terrain tiles carry per-vertex colours that paint each region
// (Texas grass, desert sand, red badlands, Colorado rock and snow, the brown
// track bed). This material keeps that map but lays photographic detail over
// it, all in world space so there are no UV seams:
//   • grass/earth detail on the flats, tinted by the region colour
//   • real rock (tri-planar, so cliffs aren't smeared) on steep slopes
//   • gravel ballast along the track bed
//   • matching normal maps for small-scale relief that catches the low sun
//   • detail fades with distance so you never see a repeating pattern
// Textures: Poly Haven (CC0) — sparse_grass, aerial_rocks_02, gravel_floor_02. The three colour photos are WebP
// (quality 80: 0.85 MB, where the JPEGs they were made from were 3.0 MB). The three normal maps stay JPEG on purpose:
// WebP always halves the colour resolution, which blurs a normal map, and the sun's glints on the rock visibly thinned
// out when they were tried as WebP (measured 5 Dec 2026, docs/perf-baseline.md).
import * as THREE from 'three';
import { GFX_CUT, GFX_HOLES, HOLE_N } from './settings.js';

const DIR = new URL('../../assets/textures/terrain/', import.meta.url).href;

function tex(name, srgb) {
  const t = new THREE.TextureLoader().load(DIR + name);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// the one terrain material, once made (gfx/groundmap.js picks the ground out of the scene by it)
let TERRAIN_MAT = null;
export function terrainMaterial() { return TERRAIN_MAT; }

export function makeTerrainMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  mat.envMapIntensity = 0.42;
  const T = {
    tGrass: { value: tex('sparse_grass_diff_1k.webp', true) },
    tGrassN: { value: tex('sparse_grass_nor_gl_1k.jpg', false) },
    tRock: { value: tex('aerial_rocks_02_diff_1k.webp', true) },
    tRockN: { value: tex('aerial_rocks_02_nor_gl_1k.jpg', false) },
    tGravel: { value: tex('gravel_floor_02_diff_1k.webp', true) },
    tGravelN: { value: tex('gravel_floor_02_nor_gl_1k.jpg', false) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, T);
    shader.uniforms.uCut = GFX_CUT;
    shader.uniforms.uHoleA = GFX_HOLES.a;
    shader.uniforms.uHoleB = GFX_HOLES.b;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTerrPos;\nvarying vec3 vTerrNrm;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTerrPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrNrm = normalize(mat3(modelMatrix) * objectNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vTerrPos;
        varying vec3 vTerrNrm;
        uniform sampler2D tGrass, tGrassN, tRock, tRockN, tGravel, tGravelN;
        uniform vec4 uCut;
        uniform vec4 uHoleA[${HOLE_N}];
        uniform vec4 uHoleB[${HOLE_N}];
        // linear mean colours of each photo, so they act as detail on top of the region colour
        const vec3 GRASS_MEAN = vec3(0.0816, 0.0491, 0.0087);
        const vec3 ROCK_MEAN = vec3(0.1732, 0.1227, 0.0521);
        const vec3 GRAVEL_MEAN = vec3(0.4237, 0.4023, 0.3473);
        vec3 triplanar(sampler2D s, vec3 p, vec3 w, float k) {
          return texture2D(s, p.zy * k).rgb * w.x + texture2D(s, p.xz * k).rgb * w.y + texture2D(s, p.xy * k).rgb * w.z;
        }
        float terrRock; float terrGravel; float terrFade;
        vec3 terrNt;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          if (uCut.w > 0.5 && vTerrPos.y > uCut.y + 1.5 && distance(vTerrPos.xz, uCut.xz) < uCut.w) discard;   // tunnel cutaway
          for (int i = 0; i < ${HOLE_N}; i++) {                                                               // the mouths of tunnels
            vec4 ha = uHoleA[i];
            if (ha.w > 0.0) {
              vec4 hb = uHoleB[i];
              vec3 hd = vTerrPos - ha.xyz;
              if (abs(hd.y) < hb.w && abs(hd.x * hb.y + hd.z * hb.x) < ha.w && abs(hd.x * hb.x - hd.z * hb.y) < hb.z) discard;
            }
          }
          vec3 N = normalize(vTerrNrm);
          float slope = 1.0 - clamp(N.y, 0.0, 1.0);
          float dist = length(vTerrPos - cameraPosition);
          terrFade = 1.0 - smoothstep(180.0, 1400.0, dist);
          vec3 w = pow(abs(N), vec3(4.0)); w /= (w.x + w.y + w.z);
          vec2 pg = vTerrPos.xz;
          // two scales of grass, rotated against each other, kill visible tiling
          vec3 g1 = texture2D(tGrass, pg * 0.34).rgb;
          vec3 g2 = texture2D(tGrass, mat2(0.8, -0.6, 0.6, 0.8) * pg * 0.083).rgb;
          vec3 grass = mix(g1, g2, 0.45) / GRASS_MEAN;
          vec3 rock = triplanar(tRock, vTerrPos, w, 0.045) / ROCK_MEAN;
          vec3 gravel = texture2D(tGravel, pg * 0.28).rgb / GRAVEL_MEAN;
          // the track bed is painted with a known brown — that's where ballast goes
          vec3 sc = pow(max(vColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
          terrGravel = 1.0 - smoothstep(0.035, 0.11, distance(sc, vec3(0.541, 0.435, 0.322)));
          terrRock = smoothstep(0.30, 0.52, slope);
          vec3 detail = mix(grass, rock, terrRock);
          detail = mix(detail, gravel, terrGravel);
          detail = mix(vec3(1.0), clamp(detail, 0.55, 1.5), terrFade * 0.7);
          // natural, slightly desaturated region colours (the old palette was candy-bright)
          vec3 base = diffuseColor.rgb;
          float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
          base = mix(vec3(lum), base, 0.62) * 0.8;
          diffuseColor.rgb = base * detail;
          // cliffs read as real rock whatever region they're in
          vec3 rockRaw = triplanar(tRock, vTerrPos, w, 0.045);
          diffuseColor.rgb = mix(diffuseColor.rgb, rockRaw * 1.1, terrRock * 0.5 * terrFade);
          vec3 nG = texture2D(tGrassN, pg * 0.34).xyz * 2.0 - 1.0;
          vec3 nR = triplanar(tRockN, vTerrPos, w, 0.045) * 2.0 - 1.0;
          vec3 nV = texture2D(tGravelN, pg * 0.28).xyz * 2.0 - 1.0;
          terrNt = mix(mix(nG, nR, terrRock), nV, terrGravel);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.95, 0.82, terrRock);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // world-space detail bump: tangent ≈ +x, bitangent ≈ −z on the ground
          vec3 N = normalize(vTerrNrm);
          float k = 0.9 * terrFade;
          vec3 nW = normalize(N + vec3(terrNt.x, 0.0, -terrNt.y) * k);
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        }`);
  };
  mat.customProgramCacheKey = () => 'tcnm-terrain-h' + HOLE_N;
  TERRAIN_MAT = mat;
  return mat;
}
