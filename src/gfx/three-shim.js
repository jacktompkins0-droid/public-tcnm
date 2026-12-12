// gfx/three-shim.js — what every `import * as THREE from 'three'` in the game
// actually gets (see the importmap in index.html).
//
// It is the real three.js r160 with a few swaps that upgrade the whole world
// at once, without touching the hundreds of places that build things:
//
//  • MeshLambertMaterial — the flat, matte "toy" shading the world was built
//    with (300+ uses) — becomes a physically based MeshStandardMaterial, so
//    every surface picks up sky reflections, highlights and proper
//    metal / paint / glass response.
//  • Round things get rounder: cylinders and spheres that were meant to be
//    round (7+ sides) get enough segments for a smooth silhouette.
//
// Surfaces get sensible defaults from their colour:
//   • dark, unsaturated  → iron / steel (locomotives, rails, wheels, machinery)
//   • dark olive-gold    → brass (domes, bands, bells, number plates)
//   • light, blue-tinted → glass (windows); dark blue-grey → tinted glass
//   • saturated colours  → semi-gloss paint
//   • everything else     → wood / stone / plaster
// Vertex-coloured models (trains, ships, buildings — the merged "PART_MAT"
// models) get the same rules per pixel in the shader.
export * from '../../lib/three.module.js';
import * as T from '../../lib/three.module.js';

import { wantsDetail, attachDetail, VERT_PARS, VERT_MAIN, FRAG_PARS, FRAG_SURFACE, FRAG_NORMAL, FRAG_COAT_NORMAL } from './surface.js';

const DROP = new Set(['combine', 'reflectivity', 'refractionRatio', 'specularMap']);
const _hsl = { h: 0, s: 0, l: 0 };

// Sorts each pixel into iron / brass / glass / paint from its colour. On the vertex-coloured models
// (TCNM_AUTO) that sets how the surface shines; everywhere, gfx/surface.js then uses the answer to
// pick the fine detail and weathering for that pixel.
const AUTO_SURFACE_GLSL = /* glsl */`
float tcnmPaintMask = 0.0;
float tcnmLamp = 0.0;
float tcnmCPaint = 0.0, tcnmCIron = 0.0, tcnmCHue = -1.0, tcnmCSat = 0.0, tcnmCLum = 0.5;
#if defined( TCNM_DETAIL ) || ( defined( TCNM_AUTO ) && defined( USE_COLOR ) )
{
  #if defined( TCNM_AUTO ) && defined( USE_COLOR )
  vec3 sc = pow( max( vColor.rgb, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) );
  #else
  vec3 sc = pow( max( diffuseColor.rgb, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) );
  #endif
  float mx = max( sc.r, max( sc.g, sc.b ) );
  float mn = min( sc.r, min( sc.g, sc.b ) );
  float L = 0.5 * ( mx + mn );
  float S = ( mx - mn ) / max( 1e-3, 1.0 - abs( 2.0 * L - 1.0 ) );
  float hue = ( mx == sc.r && mx > mn ) ? 60.0 * ( sc.g - sc.b ) / ( mx - mn ) : -1.0;
  float metal = ( 1.0 - smoothstep( 0.12, 0.24, S ) ) * ( 1.0 - smoothstep( 0.15, 0.21, L ) );
  float brass = step( 34.0, hue ) * step( hue, 56.0 ) * smoothstep( 0.4, 0.5, S ) * ( 1.0 - smoothstep( 0.46, 0.52, L ) ) * smoothstep( 0.3, 0.36, L );
  float glass = smoothstep( 0.10, 0.20, sc.b - sc.r ) * smoothstep( 0.55, 0.68, L );
  float tint = smoothstep( 0.02, 0.06, sc.b - sc.r ) * ( 1.0 - smoothstep( 0.16, 0.24, L ) ) * smoothstep( 0.04, 0.08, L );
  float paint = smoothstep( 0.45, 0.65, S ) * smoothstep( 0.18, 0.3, L ) * ( 1.0 - glass ) * ( 1.0 - brass );
  tcnmLamp = 1.0 - smoothstep( 0.05, 0.085, distance( sc, vec3( 1.0, 0.95, 0.75 ) ) );   // headlight / lamp colours
  tcnmCPaint = paint; tcnmCIron = metal; tcnmCHue = hue; tcnmCSat = S; tcnmCLum = L;
  #if defined( TCNM_AUTO ) && defined( USE_COLOR )
  tcnmPaintMask = clamp( paint + metal * 0.6, 0.0, 1.0 );
  roughnessFactor = mix( roughnessFactor, tcnmPaintRough, paint * tcnmPaint );
  roughnessFactor = mix( roughnessFactor, 0.38, metal );
  metalnessFactor = mix( metalnessFactor, 0.7, metal );
  roughnessFactor = mix( roughnessFactor, 0.28, brass );
  metalnessFactor = mix( metalnessFactor, 0.95, brass );
  roughnessFactor = mix( roughnessFactor, 0.06, max( glass, tint ) );
  metalnessFactor = mix( metalnessFactor, 0.15, tint );
  #else
  tcnmLamp = max( tcnmLamp, max( glass, tint ) );      // drawn-on windows stay clean too
  #endif
}
#endif
`;

function surfaceFromColor(mat) {
  mat.color.getHSL(_hsl);
  const { h, s, l } = _hsl;
  const r = mat.color.r, b = mat.color.b;
  const hue = h * 360;
  if (s < 0.2 && l < 0.17) {                                   // iron, steel, rubber, rails
    mat.metalness = 0.65; mat.roughness = 0.4;
  } else if (hue > 34 && hue < 56 && s > 0.45 && l > 0.32 && l < 0.5) { // brass & bronze
    mat.metalness = 0.95; mat.roughness = 0.28;
  } else if (b > r * 1.35 && l > 0.6) {                        // window glass
    mat.metalness = 0.0; mat.roughness = 0.06; mat.envMapIntensity = 1.5;
  } else if (b > r * 1.12 && l < 0.24 && l > 0.05) {            // dark tinted glass
    mat.metalness = 0.15; mat.roughness = 0.06; mat.envMapIntensity = 1.4;
  } else if (s > 0.5 && l > 0.2 && l < 0.7) {                  // saturated paint
    mat.roughness = 0.55;
  }
}

// The one shader hook every physically based material in the game gets. What it adds is decided when
// the material is compiled, from material.userData.tcnm:
//   auto      the per-pixel iron / brass / glass / paint rules (vertex-coloured models)
//   paintRough, lamps, selfLit, key   options of those rules (see tcnmAutoSurface)
//   dust      road dust along the bottom (rolling stock)
// and fine detail + weathering (gfx/surface.js) unless userData.tcnmDetail === 0 or it is see-through.
// A material that sets its own onBeforeCompile afterwards (terrain, water, trees) simply replaces this.
function hook(mat) {
  mat.onBeforeCompile = (shader) => {
    const ud = mat.userData.tcnm || {};
    // Every uniform is attached whichever variant is being compiled: three.js keeps one uniform list
    // per material (from the variant compiled last), so a material that goes back to an earlier
    // variant must still find all of them there.
    const detail = attachDetail(shader, shader) && wantsDetail(mat);
    shader.uniforms.tcnmDustAmt = { value: ud.dust || 0 };
    shader.uniforms.tcnmPaint = { value: mat.userData.tcnmPaint ?? 1 };
    shader.uniforms.tcnmPaintRough = { value: ud.paintRough ?? 0.55 };
    shader.uniforms.tcnmLampPower = { value: ud.lamps || 0 };
    shader.uniforms.tcnmSelfLit = { value: ud.selfLit || 0 };
    if (!detail && !ud.auto) return;
    let defs = '';
    if (detail) defs += '#define TCNM_DETAIL\n';
    if (ud.auto) defs += '#define TCNM_AUTO\n';
    shader.vertexShader = defs + shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
    shader.fragmentShader = defs + shader.fragmentShader
      .replace('void main() {', 'uniform float tcnmPaint;\nuniform float tcnmPaintRough;\nuniform float tcnmLampPower;\nuniform float tcnmSelfLit;\n' + FRAG_PARS + '\nvoid main() {')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + AUTO_SURFACE_GLSL + FRAG_SURFACE)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_NORMAL)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n' + FRAG_COAT_NORMAL)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if defined( TCNM_AUTO ) && defined( USE_COLOR )\ntotalEmissiveRadiance += vColor.rgb * ( tcnmLamp * tcnmLampPower + tcnmSelfLit );\n#endif')
      .replace('#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n#ifdef TCNM_AUTO\nmaterial.clearcoat *= tcnmPaintMask;\n#endif\nmaterial.clearcoat *= 1.0 - tcnmDust;\n#endif');
  };
  mat.customProgramCacheKey = () => {
    const ud = mat.userData.tcnm || {};
    return (ud.auto ? ud.key || 'tcnm-auto-surface' : 'tcnm-std') + (wantsDetail(mat) ? '+detail' : '');
  };
  return mat;
}

// adds the per-pixel rules to any Standard/Physical material with vertex colours
// selfLit: every colour also glows a little with its own colour (the inside of a lit car)
// dust: road dust along the bottom of the model (rolling stock), 0..1
export function tcnmAutoSurface(mat, { paintRough = 0.55, key = 'tcnm-auto-surface', lamps = 0, selfLit = 0, dust = 0 } = {}) {
  mat.userData.tcnmPaint = mat.userData.tcnmPaint ?? 1;
  mat.userData.tcnm = { auto: 1, paintRough, key, lamps, selfLit, dust };
  return hook(mat);
}

// every `new THREE.MeshStandardMaterial` / `MeshPhysicalMaterial` in the game gets the hook as well,
// so rails, facades, roofs and trim carry the same detail as the vertex-coloured models
export class MeshStandardMaterial extends T.MeshStandardMaterial {
  constructor(params) { super(params); hook(this); }
}
export class MeshPhysicalMaterial extends T.MeshPhysicalMaterial {
  constructor(params) { super(params); hook(this); }
}

export class MeshLambertMaterial extends T.MeshStandardMaterial {
  constructor(params) {
    super();
    hook(this);
    this.roughness = 0.8;
    this.metalness = 0.0;
    if (params) {
      const p = {};
      for (const k in params) if (!DROP.has(k)) p[k] = params[k];
      // faceted "flatShading" is what made round things (boilers, tanks, trunks)
      // look like Block Game blocks — smooth them. Boxes stay crisp regardless.
      p.flatShading = false;
      this.setValues(p);
      if (!params.map && !params.vertexColors) surfaceFromColor(this);
      if (params.vertexColors) tcnmAutoSurface(this);
    }
  }

  copy(source) {
    super.copy(source);
    if (source.vertexColors && !(this.userData.tcnm && this.userData.tcnm.auto)) tcnmAutoSurface(this);
    return this;
  }
}

// --- smoother round shapes ------------------------------------------------------
function roundSegs(r, segs) {
  if (segs < 7) return segs;                 // squares, hexagons etc. are on purpose
  if (r >= 2) return Math.max(segs, 40);
  if (r >= 0.6) return Math.max(segs, 28);
  if (r >= 0.2) return Math.max(segs, 18);
  return Math.max(segs, 10);
}

export class CylinderGeometry extends T.CylinderGeometry {
  constructor(radiusTop = 1, radiusBottom = 1, height = 1, radialSegments = 32, heightSegments = 1, openEnded = false, thetaStart = 0, thetaLength = Math.PI * 2) {
    super(radiusTop, radiusBottom, height,
      roundSegs(Math.max(radiusTop, radiusBottom), radialSegments),
      heightSegments, openEnded, thetaStart, thetaLength);
  }
}

export class SphereGeometry extends T.SphereGeometry {
  constructor(radius = 1, widthSegments = 32, heightSegments = 16, phiStart, phiLength, thetaStart, thetaLength) {
    const w = roundSegs(radius, widthSegments);
    const h = widthSegments >= 7 ? Math.max(heightSegments, Math.round(w / 2)) : heightSegments;
    super(radius, w, h, phiStart, phiLength, thetaStart, thetaLength);
  }
}
