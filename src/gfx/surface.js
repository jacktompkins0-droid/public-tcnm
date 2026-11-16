// gfx/surface.js — fine surface detail and weathering for every built thing.
//
// The world's models are merged, vertex-coloured meshes with no UVs, so detail cannot be painted on
// them one by one. Instead gfx/three-shim.js adds the shader pieces below to every physically based
// material in the game, and each pixel picks its own detail from what the surface is:
//
//   iron and steel   fine pitting, uneven shine, rust blooming on bare dark iron
//   paint            (optional, off by default: a faint orange peel in the paint and its clear coat)
//   wood             grain you can see and feel in the light
//   stone, concrete, brick, plaster   grit
//   glass and lamps  left clean
//
// and over all of them, weathering that reads at train size: dirt streaks running down upright faces,
// broad uneven fading, and road dust along the bottom of rolling stock.
//
// How it stays put: the detail is mapped in the model's own space (not the world's), so it rides with
// a moving train. Two of the three axis projections are blended (bi-planar mapping), so there are no
// UVs and no seams. How it stays cheap: one small texture (four 512 px layers, 264 KB to download,
// plus one noise layer made at load: 7 MB on the graphics card with its mipmaps) shared by everything,
// one or two texture reads a pixel for the detail and up to three small ones for the weathering, all of
// it faded out with distance and skipped beyond that. On Medium none of it is compiled in.
//
// Tuning, live, from the console:  TCNM_SURFACE.fine = 0..2, .weather = 0..2, .far = metres, .peel = 0..1,
// TCNM_SURFACE.set(false) switches it all off (and back on) without a reload.
// In the address: ?detail=0 forces it off, ?detail=1 forces it on (on Medium too).
import * as T from '../../lib/three.module.js';
import { GFX } from './settings.js';

const LAYERS = 4, SIZE = 512;      // the photographic layers in detail.jpg
const NOISE = LAYERS;              // one more layer, made here: random values for the weathering noise
const URL_ = new URL('../../assets/textures/surface/detail.jpg', import.meta.url).href;

let forced = null;
try { forced = new URLSearchParams(location.search).get('detail'); } catch (e) { /* no window (node) */ }

const DEFAULTS = {
  ultra:  { on: true,  fine: 1, weather: 1, far: 55, peel: 0 },
  high:   { on: true,  fine: 1, weather: 1, far: 38, peel: 0 },
  medium: { on: false, fine: 0.8, weather: 0.8, far: 26, peel: 0 },
}[GFX.quality];

// x = fine detail strength, y = weathering strength, z = how far the fine detail reaches (m),
// w = orange peel in paint (0 = none and no texture read for paint; 1 = a faint peel)
const uDetail = { value: new T.Vector4(DEFAULTS.fine, DEFAULTS.weather, DEFAULTS.far, DEFAULTS.peel) };
const uMap = { value: null };

function placeholder() {
  const data = new Uint8Array((LAYERS + 1) * 4);
  for (let i = 0; i <= LAYERS; i++) data.set([128, 128, 128, 255], i * 4);
  const t = new T.DataArrayTexture(data, 1, 1, LAYERS + 1);
  t.needsUpdate = true;
  return t;
}

// The noise layer: green = random values on a 512 x 512 grid, red = the same grid shifted by (37, 239).
// The shader reads both with one smooth texture read and blends them, which gives 3-D value noise
// (each level of the third axis is the grid shifted once more) for the price of one read.
function noiseLayer(out, at) {
  let a = 0x9e3779b9;
  const rnd = () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const g = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < g.length; i++) g[i] = rnd() * 256;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const o = at + (y * SIZE + x) * 4;
    out[o] = g[((y + 239) % SIZE) * SIZE + (x + 37) % SIZE];
    out[o + 1] = g[y * SIZE + x];
    out[o + 2] = 128; out[o + 3] = 255;
  }
}
uMap.value = placeholder();

let state = 0;      // 0 not asked for, 1 loading, 2 ready
function load() {
  if (state || typeof Image === 'undefined') return;
  state = 1;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = SIZE; c.height = SIZE * LAYERS;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, SIZE, SIZE * LAYERS);
    const px = g.getImageData(0, 0, SIZE, SIZE * LAYERS).data;
    const all = new Uint8Array(SIZE * SIZE * 4 * (LAYERS + 1));
    all.set(px);
    noiseLayer(all, SIZE * SIZE * 4 * NOISE);
    const t = new T.DataArrayTexture(all, SIZE, SIZE, LAYERS + 1);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 1;      // measured: anisotropic filtering here cost more GPU time than everything else in this file together
    t.needsUpdate = true;
    const old = uMap.value;
    uMap.value = t;
    old.dispose();
    c.width = c.height = 0;
    state = 2;
  };
  img.onerror = () => { state = 0; console.warn('surface detail: could not load', URL_); };
  img.src = URL_;
}

export const SURFACE = {
  on: forced === '0' ? false : forced === '1' ? true : DEFAULTS.on,
  get fine() { return uDetail.value.x; }, set fine(v) { uDetail.value.x = v; },
  get weather() { return uDetail.value.y; }, set weather(v) { uDetail.value.y = v; },
  get far() { return uDetail.value.z; }, set far(v) { uDetail.value.z = v; },
  get peel() { return uDetail.value.w; }, set peel(v) { uDetail.value.w = v; },
  get ready() { return state === 2; },
  // switch the whole layer off or on while the game runs (every material is recompiled once)
  set(on, scene = (typeof window !== 'undefined' && window.TCNM && window.TCNM.scene)) {
    SURFACE.on = !!on;
    const seen = new Set();
    if (scene) scene.traverse((o) => {
      const m = o.material;
      for (const x of Array.isArray(m) ? m : m ? [m] : []) if (!seen.has(x)) { seen.add(x); x.needsUpdate = true; }
    });
    return seen.size;
  },
};
if (typeof window !== 'undefined') window.TCNM_SURFACE = SURFACE;

// may this material carry detail? (see-through things, and anything marked userData.tcnmDetail = 0, do not)
export function wantsDetail(mat) {
  return SURFACE.on && !mat.transparent && mat.userData.tcnmDetail !== 0;
}

// called from the material's onBeforeCompile; returns false if this renderer cannot do it
export function attachDetail(shader, parameters) {
  shader.uniforms.tcnmDetailMap = uMap;
  shader.uniforms.tcnmDetail = uDetail;
  if (parameters && parameters.isWebGL2 === false) return false;
  if (SURFACE.on) load();
  return true;
}

// ---- shader pieces ---------------------------------------------------------------------------
export const VERT_PARS = /* glsl */`
#ifdef TCNM_DETAIL
varying vec3 vTcnmP;
varying vec3 vTcnmQ;
varying vec3 vTcnmN;
varying vec3 vTcnmUp;
#endif
`;

// vTcnmQ: the point on the model in metres (the model's own axes, its scale taken out).
// vTcnmP: the same, moved by a whole number of 16 m steps so it is small near the camera. Big static
// meshes are built in world coordinates up to 15 km from the origin, where a float can no longer
// hold a millimetre; every tiling used below repeats within 16 m, so the shift cannot be seen.
export const VERT_MAIN = /* glsl */`
#ifdef TCNM_DETAIL
{
  vec3 tcS = vec3( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ), length( modelMatrix[ 2 ].xyz ) );
  #ifdef USE_INSTANCING
    tcS *= vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
    vTcnmQ = position * tcS;
    vTcnmP = vTcnmQ;
  #else
    vTcnmQ = position * tcS;
    vec3 tcD = cameraPosition - modelMatrix[ 3 ].xyz;
    vec3 tcC = vec3( dot( modelMatrix[ 0 ].xyz, tcD ), dot( modelMatrix[ 1 ].xyz, tcD ), dot( modelMatrix[ 2 ].xyz, tcD ) ) / max( tcS, vec3( 1e-5 ) );
    vTcnmP = vTcnmQ - floor( tcC / 16.0 + 0.5 ) * 16.0;
  #endif
  vTcnmN = normal;
  // which way is up, in the model's own axes (a floor made from a turned plane is still a floor)
  vTcnmUp = vec3( modelMatrix[ 0 ].y, modelMatrix[ 1 ].y, modelMatrix[ 2 ].y ) / max( vec3( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ), length( modelMatrix[ 2 ].xyz ) ), vec3( 1e-5 ) );
}
#endif
`;

export const FRAG_PARS = /* glsl */`
float tcnmDust = 0.0;
#ifdef TCNM_DETAIL
#define TCNM_NOISE_LAYER ${NOISE}.0
uniform mediump sampler2DArray tcnmDetailMap;
uniform vec4 tcnmDetail;
uniform float tcnmDustAmt;
#ifndef USE_NORMALMAP_OBJECTSPACE
uniform mat3 normalMatrix;
#endif
varying vec3 vTcnmP;
varying vec3 vTcnmQ;
varying vec3 vTcnmN;
varying vec3 vTcnmUp;
vec3 tcnmBump = vec3( 0.0 );
float tcnmCoatBump = 0.0;
// smooth 3-D value noise from one read of the noise layer (see noiseLayer in gfx/surface.js)
float tcnmNoise( vec3 x ) {
  vec3 i = floor( x ), f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  vec2 uv = mod( i.xy + vec2( 37.0, 239.0 ) * mod( i.z, 512.0 ), 512.0 ) + f.xy;
  vec2 rg = textureLod( tcnmDetailMap, vec3( ( uv + 0.5 ) / 512.0, TCNM_NOISE_LAYER ), 0.0 ).yx;
  return mix( rg.x, rg.y, f.z );
}
#endif
`;

// Runs after the surface has been sorted into iron / brass / glass / paint (tcnmC* below, set by the
// shim) and after roughness and metalness are known; changes colour, roughness and metalness and
// leaves a bump for the normal.
export const FRAG_SURFACE = /* glsl */`
#ifdef TCNM_DETAIL
{
  vec3 tn = vTcnmN;
  float tl = dot( tn, tn );
  tn = tl > 1e-4 ? tn * inversesqrt( tl ) : vec3( 0.0, 1.0, 0.0 );
  float dist = length( vViewPosition );
  // glass, polished things and lamps stay clean
  float clean = smoothstep( 0.14, 0.32, roughnessFactor ) * ( 1.0 - tcnmLamp );
  float fine = ( 1.0 - smoothstep( 0.4 * tcnmDetail.z, tcnmDetail.z, dist ) ) * tcnmDetail.x * clean;
  float weather = ( 1.0 - smoothstep( 140.0, 340.0, dist ) ) * tcnmDetail.y * clean;
  float wMetal = smoothstep( 0.35, 0.6, metalnessFactor );
  float wPaint = tcnmCPaint * ( 1.0 - wMetal ) * ( 1.0 - smoothstep( 0.6, 0.8, roughnessFactor ) );
  float wWood = step( 12.0, tcnmCHue ) * step( tcnmCHue, 46.0 ) * smoothstep( 0.18, 0.3, tcnmCSat )
    * ( 1.0 - smoothstep( 0.36, 0.48, tcnmCSat ) ) * ( 1.0 - smoothstep( 0.42, 0.55, tcnmCLum ) ) * ( 1.0 - wMetal ) * ( 1.0 - wPaint );
  vec3 dpx = dFdx( vTcnmP ), dpy = dFdy( vTcnmP );
  float blotch = 0.0;
  if ( max( fine, weather ) > 0.004 ) blotch = tcnmNoise( vTcnmQ * 0.6 );

  if ( fine > 0.004 ) {
    float layer = 3.0, scale = 1.0;
    vec3 k = vec3( 1.5, 0.34, 0.15 );                                   // bump, colour, roughness: stone and the rest
    // how surely it is that kind of surface: near the border between two kinds both fade to nothing,
    // so two shades of one paint never show a hard line where the detail changes
    float sure = ( 1.0 - smoothstep( 0.3, 0.5, wMetal ) ) * ( 1.0 - smoothstep( 0.05, 0.25, wPaint ) ) * ( 1.0 - smoothstep( 0.2, 0.5, wWood ) );
    // a smooth, coloured surface that falls just short of "paint" is still paint (a duller shade of it): no grit
    sure *= mix( 1.0, 1.0 - smoothstep( 0.3, 0.45, tcnmCSat ), 1.0 - smoothstep( 0.6, 0.8, roughnessFactor ) );
    if ( wMetal > 0.5 ) { layer = 0.0; k = vec3( 0.42, 0.10, 0.22 ); sure = smoothstep( 0.5, 0.8, wMetal ); }
    else if ( wPaint > 0.25 ) { layer = 1.0; scale = 2.0; k = vec3( 0.16, 0.0, 0.10 ); sure = smoothstep( 0.25, 0.6, wPaint ); }
    else if ( wWood > 0.5 ) { layer = 2.0; k = vec3( 0.9, 0.34, 0.12 ); sure = smoothstep( 0.5, 0.9, wWood ); }
    if ( layer == 1.0 ) k *= tcnmDetail.w;                                 // orange peel: off unless asked for (TCNM_SURFACE.peel)
    k *= sure;
    if ( k.x + k.y + k.z > 0.002 ) {
      // bi-planar mapping: project along the two axes the surface faces most. Upright faces always
      // get the model's up as the picture's up, so wood grain runs the same way on every wall.
      // (Written with plain selects: no vectors indexed by a variable, which some drivers do slowly.)
      vec3 n = abs( tn );
      int a0 = ( n.x > n.y && n.x > n.z ) ? 0 : ( n.y > n.z ) ? 1 : 2;       // faces this axis most
      int a2 = ( n.x < n.y && n.x < n.z ) ? 0 : ( n.y < n.z ) ? 1 : 2;       // and this one least
      int a1 = 3 - a0 - a2;
      vec3 p = vTcnmP * scale, gx = dpx * scale, gy = dpy * scale;
      vec2 w = vec2( a0 == 0 ? n.x : a0 == 1 ? n.y : n.z, a1 == 0 ? n.x : a1 == 1 ? n.y : n.z );
      w = clamp( ( w - 0.5773 ) / ( 1.0 - 0.5773 ), 0.0, 1.0 );
      w = w * w + 1e-5;
      w /= w.x + w.y;
      vec4 a = a0 == 0 ? textureGrad( tcnmDetailMap, vec3( p.zy, layer ), gx.zy, gy.zy )
             : a0 == 1 ? textureGrad( tcnmDetailMap, vec3( p.xz, layer ), gx.xz, gy.xz )
             :           textureGrad( tcnmDetailMap, vec3( p.xy, layer ), gx.xy, gy.xy );
      vec2 na = ( a.xy * 2.0 - 1.0 ) * w.x;
      vec3 bump = a0 == 0 ? vec3( 0.0, na.y, na.x ) : a0 == 1 ? vec3( na.x, 0.0, na.y ) : vec3( na.x, na.y, 0.0 );
      // most built surfaces are flat and square to the model's axes: those need only the one projection
      vec4 b = vec4( 0.5 );
      if ( w.y > 0.01 ) {
        b = a1 == 0 ? textureGrad( tcnmDetailMap, vec3( p.zy, layer ), gx.zy, gy.zy )
          : a1 == 1 ? textureGrad( tcnmDetailMap, vec3( p.xz, layer ), gx.xz, gy.xz )
          :           textureGrad( tcnmDetailMap, vec3( p.xy, layer ), gx.xy, gy.xy );
        vec2 nb = ( b.xy * 2.0 - 1.0 ) * w.y;
        bump += a1 == 0 ? vec3( 0.0, nb.y, nb.x ) : a1 == 1 ? vec3( nb.x, 0.0, nb.y ) : vec3( nb.x, nb.y, 0.0 );
      }
      float amt = fine * mix( 0.55, 1.0, blotch );                          // uneven, so the tiling never shows
      float v = ( a.z * w.x + b.z * w.y - 0.5 ) * 2.0 * amt;
      // into view space, whatever the model's scale
      tcnmBump = ( normalMatrix * bump ) / max( length( normalMatrix * tn ), 1e-4 ) * ( k.x * amt );
      tcnmCoatBump = layer == 1.0 ? 1.0 : 0.0;
      diffuseColor.rgb *= 1.0 + v * k.y;
      roughnessFactor = clamp( roughnessFactor + v * k.z, 0.04, 1.0 );
    }
  }

  if ( weather > 0.004 ) {
    // broad uneven fading
    diffuseColor.rgb *= 1.0 + ( blotch - 0.5 ) * 0.16 * weather;
    // dirt and rain streaks running down upright faces
    vec3 up = normalize( vTcnmUp );
    float h = dot( vTcnmQ, up );                       // height on the model
    vec3 flat_ = vTcnmQ - up * h;                      // where across it
    float upright = smoothstep( 0.35, 0.85, 1.0 - abs( dot( tn, up ) ) );
    float sfade = 1.0 - smoothstep( 45.0, 120.0, dist );
    float grime = 0.0;
    if ( upright * sfade > 0.01 ) {
      float s = tcnmNoise( flat_ * 5.0 + up * ( h * 0.22 ) );
      grime = smoothstep( 0.42, 0.9, s ) * ( 0.35 + 0.65 * blotch ) * upright * sfade * 0.36 * weather;
    }
    // rust blooming on bare dark iron
    float rust = 0.0;
    float bare = tcnmCIron * wMetal;
    if ( bare > 0.01 ) rust = bare * smoothstep( 0.58, 0.84, tcnmNoise( vTcnmQ * 4.1 + 11.0 ) * 0.6 + blotch * 0.45 ) * 0.16 * weather;
    // road dust along the bottom of rolling stock (the rail top is y = 0 in a car's own space)
    float dust = tcnmDustAmt * ( 1.0 - smoothstep( 0.2, 1.6, h ) ) * mix( 0.45, 1.0, blotch ) * weather;
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.5 + vec3( 0.012, 0.011, 0.009 ), grime );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.17, 0.066, 0.026 ), rust );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.27, 0.215, 0.15 ), dust * 0.4 );
    float dull = clamp( grime * 1.6 + rust * 1.6 + dust, 0.0, 1.0 );
    roughnessFactor = mix( roughnessFactor, 0.9, dull * 0.75 );
    metalnessFactor *= 1.0 - clamp( rust * 1.8 + dust * 0.7, 0.0, 1.0 );
    tcnmDust = dull;
  }
}
#endif
`;

export const FRAG_NORMAL = /* glsl */`
#ifdef TCNM_DETAIL
normal = normalize( normal + tcnmBump );
#endif
`;

export const FRAG_COAT_NORMAL = /* glsl */`
#if defined( TCNM_DETAIL ) && defined( USE_CLEARCOAT )
clearcoatNormal = normalize( clearcoatNormal + tcnmBump * tcnmCoatBump );
#endif
`;
