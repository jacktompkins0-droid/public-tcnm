// gfx/groundmap.js — two small straight-down pictures of the land round the camera, for shaders to read.
//
//   the height map   how high the drawn ground is, out to a few hundred metres. Water reads it to know how
//                    deep it is at every pixel (pale shallows, dark channel, foam where it meets the bank).
//   the cover mask   red where something lies on the ground (a road, a platform, rails, a floor, a parked
//                    car), green where water stands over it. Ground cover reads it and grows nowhere it
//                    is set, so no rule has to know about every pavement in the game.
//
// Both are redrawn only when the camera has moved a fair way (and every couple of seconds for things that
// were built or moved), never every frame, and both are a few megabytes in all. The height map is on at
// every quality level; the mask only where there is ground cover to use it.
import * as THREE from 'three';
import { GFX } from './settings.js';

const RANGE = 900;            // metres of height one map spans (from 400 above the ground under you to 500 below)
const TOP = 400;
const TERRAIN_LAYER = 20, WATER_LAYER = 21;
const HEIGHT_SIZE = GFX.quality === 'medium' ? 256 : 512;      // 640 m across: 1.25 m a texel (2.5 m on Medium)
const HEIGHT_HALF = 320;

// uniforms shared by every shader that reads the maps (the objects are shared: do not replace them)
//   box: x, z = the middle of the picture, z = half its width (0 = not drawn yet), w = the height that depth 0 is
export const GROUND_MAP = {
  tGmHeight: { value: null },
  uGmHeight: { value: new THREE.Vector4(0, 0, 0, 0) },
  tGmMask: { value: null },
  uGmMask: { value: new THREE.Vector4(0, 0, 0, 0) },
};

// GLSL: gmGround(xz) is the height of the drawn ground at a spot (about -1e5 where the map has none).
// Bilinear by hand, because a depth texture cannot be filtered.
export const GM_GLSL = /* glsl */`
  uniform sampler2D tGmHeight;
  uniform vec4 uGmHeight;
  const float GM_RANGE = ${RANGE.toFixed(1)};
  const float GM_SIZE = ${HEIGHT_SIZE.toFixed(1)};
  float gmTap(vec2 t) {
    float d = texture2D(tGmHeight, (t + 0.5) / GM_SIZE).x;
    return d > 0.9995 ? -1.0e5 : uGmHeight.w - d * GM_RANGE;
  }
  // x = ground height, y = 1 where the map is good here (0 outside it or before it is drawn)
  vec2 gmGround(vec2 xz) {
    if (uGmHeight.z <= 0.0) return vec2(-1.0e5, 0.0);
    vec2 uv = vec2(0.5 + (xz.x - uGmHeight.x) / (2.0 * uGmHeight.z), 0.5 - (xz.y - uGmHeight.y) / (2.0 * uGmHeight.z));
    vec2 e = min(uv, 1.0 - uv);
    float ok = smoothstep(0.0, 0.06, min(e.x, e.y));
    if (ok <= 0.0) return vec2(-1.0e5, 0.0);
    vec2 t = uv * GM_SIZE - 0.5, f = fract(t); t = floor(t);
    float a = gmTap(t), b = gmTap(t + vec2(1.0, 0.0)), c = gmTap(t + vec2(0.0, 1.0)), d = gmTap(t + vec2(1.0, 1.0));
    float lo = min(min(a, b), min(c, d));
    if (lo < -5.0e4) return vec2(-1.0e5, 0.0);
    return vec2(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), ok);
  }`;

const _v2 = new THREE.Vector2();

export function initGroundMap({ renderer, scene, terrainMaterial, hideMaterials = [], maskSize = 0, maskHalf = 0, maskReach = 0 }) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1 + RANGE);
  cam.up.set(0, 0, -1);
  cam.matrixWorldAutoUpdate = false;
  const heightSize = HEIGHT_SIZE, heightHalf = HEIGHT_HALF;

  // ---- the height map: the terrain alone, into a depth texture ----
  const depth = new THREE.DepthTexture(heightSize, heightSize);
  depth.minFilter = depth.magFilter = THREE.NearestFilter;
  const heightRT = new THREE.WebGLRenderTarget(heightSize, heightSize, {
    depthTexture: depth, depthBuffer: true, format: THREE.RedFormat, generateMipmaps: false,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  });
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  GROUND_MAP.tGmHeight.value = depth;

  // ---- the cover mask: whatever lies within a band just above the ground ----
  let maskRT = null, onGround = null, wet = null;
  if (maskSize) {
    maskRT = new THREE.WebGLRenderTarget(maskSize, maskSize, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    GROUND_MAP.tGmMask.value = maskRT.texture;
    const band = (lo, hi, colour) => new THREE.ShaderMaterial({
      uniforms: { tGmHeight: GROUND_MAP.tGmHeight, uGmHeight: GROUND_MAP.uGmHeight },
      side: THREE.DoubleSide, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: /* glsl */`
        varying vec3 vGmW;
        void main() {
          vec4 p = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            p = instanceMatrix * p;
          #endif
          p = modelMatrix * p;
          vGmW = p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vGmW;
        ${GM_GLSL}
        void main() {
          vec2 g = gmGround(vGmW.xz);
          float h = vGmW.y - g.x;
          if (g.y <= 0.0 || h < ${lo.toFixed(2)} || h > ${hi.toFixed(2)}) discard;
          gl_FragColor = vec4(${colour}, 1.0);
        }`,
    });
    onGround = band(-0.6, 2.4, '1.0, 0.0, 0.0');     // a road, a slab, rails, a floor, a wall's foot
    wet = band(-0.08, 400, '0.0, 1.0, 0.0');         // water standing over the ground
  }

  const hidden = [];
  function walk(o) {
    if (!o.visible) return;
    const m = o.material;
    if (o.isPoints || o.isLine || o.isSprite || o.isSkinnedMesh || o.userData.noAO) { o.visible = false; hidden.push(o); return; }
    if (m && !Array.isArray(m)) {
      if (m.userData.isWater) o.layers.enable(WATER_LAYER);
      else if (m.transparent && m.opacity < 0.95) { o.visible = false; hidden.push(o); return; }
    }
    const c = o.children;
    for (let i = 0; i < c.length; i++) walk(c[i]);
  }

  // one straight-down picture: what is on `layer` (null = everything), with every object drawn in `material`
  function shoot(rt, x, z, half, top, material, layer, clear) {
    cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half;
    cam.updateProjectionMatrix();
    cam.position.set(x, top, z);
    cam.lookAt(x, top - 10, z);
    cam.updateMatrixWorld(true);
    if (layer == null) cam.layers.enableAll(); else cam.layers.set(layer);
    const sm = renderer.shadowMap, auto = sm.autoUpdate, need = sm.needsUpdate;
    const oldRT = renderer.getRenderTarget(), oldOver = scene.overrideMaterial, oldBg = scene.background;
    const oldMW = scene.matrixWorldAutoUpdate, oldClear = renderer.autoClear;
    sm.autoUpdate = false; sm.needsUpdate = false;
    scene.overrideMaterial = material; scene.background = null; scene.matrixWorldAutoUpdate = false;
    renderer.autoClear = false;
    try {
      renderer.setRenderTarget(rt);
      if (clear) { renderer.getClearColor(_col); const a = renderer.getClearAlpha(); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, false); renderer.setClearColor(_col, a); }
      renderer.render(scene, cam);
    } finally {
      renderer.setRenderTarget(oldRT);
      scene.overrideMaterial = oldOver; scene.background = oldBg; scene.matrixWorldAutoUpdate = oldMW;
      renderer.autoClear = oldClear; sm.autoUpdate = auto; sm.needsUpdate = need;
    }
  }
  const _col = new THREE.Color();

  const H = { x: NaN, z: NaN, t: 0, tiles: -1 }, M = { x: NaN, z: NaN, t: 0 };
  const hTexel = heightHalf * 2 / heightSize, hSnap = hTexel * Math.round(80 / hTexel);
  const mTexel = maskSize ? maskHalf * 2 / maskSize : 1, mSnap = mTexel * Math.round(16 / mTexel);
  const stats = { height: 0, mask: 0, heightMs: 0, maskMs: 0 };

  function drawHeight(x, z, groundY, terrainGroup) {
    const kids = terrainGroup.children;
    for (let i = 0; i < kids.length; i++) if (kids[i].material === terrainMaterial) kids[i].layers.enable(TERRAIN_LAYER);
    const top = Math.round(groundY) + TOP;
    shoot(heightRT, x, z, heightHalf, top, depthOnly, TERRAIN_LAYER, true);
    GROUND_MAP.uGmHeight.value.set(x, z, heightHalf, top - 1);
    H.x = x; H.z = z; H.tiles = kids.length;
  }
  function drawMask(x, z) {
    const top = GROUND_MAP.uGmHeight.value.w + 1;
    const vis = hideMaterials.map((m) => m.visible);
    hideMaterials.forEach((m) => { m.visible = false; });
    terrainMaterial.visible = false;
    hidden.length = 0;
    walk(scene);
    try {
      shoot(maskRT, x, z, maskHalf, top, onGround, null, true);
      shoot(maskRT, x, z, maskHalf, top, wet, WATER_LAYER, false);
    } finally {
      for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;
      hidden.length = 0;
      terrainMaterial.visible = true;
      hideMaterials.forEach((m, i) => { m.visible = vis[i]; });
    }
    GROUND_MAP.uGmMask.value.set(x, z, maskHalf, 1);
    M.x = x; M.z = z;
  }

  // Call once a frame, before the picture is drawn. At most one of the two maps is redrawn in a frame.
  //   groundY: the height of the ground under the camera; wantMask: false when no cover is showing
  function update(camera, dt, groundY, terrainGroup, wantMask = true) {
    if (!terrainGroup) return;
    H.t += dt; M.t += dt;
    const p = camera.position;
    const hx = Math.round(p.x / hSnap) * hSnap, hz = Math.round(p.z / hSnap) * hSnap;
    // the height map moves when you have gone 80 m, when more ground has been built, and now and then anyway
    const drift = Math.max(Math.abs(p.x - H.x), Math.abs(p.z - H.z));
    if (!(drift < hSnap * 0.75) || (H.tiles !== terrainGroup.children.length && H.t > 0.4) || H.t > 6
      || Math.abs(groundY + TOP - 1 - GROUND_MAP.uGmHeight.value.w) > 250) {
      const t0 = performance.now();
      drawHeight(hx, hz, groundY, terrainGroup);
      H.t = 0; stats.height++; stats.heightMs = performance.now() - t0;
      M.x = NaN;                                    // the mask was cut against the old heights
      return;
    }
    if (!maskRT || !wantMask) return;
    const mx = Math.round(p.x / mSnap) * mSnap, mz = Math.round(p.z / mSnap) * mSnap;
    const md = Math.max(Math.abs(p.x - M.x), Math.abs(p.z - M.z));
    // the mask is wider than the cover reaches, so it only has to move when that spare width is used up
    if (!(md < Math.max(mSnap * 0.75, maskHalf - maskReach - 2)) || M.t > 2.5) {
      const t0 = performance.now();
      drawMask(mx, mz);
      M.t = 0; stats.mask++; stats.maskMs = performance.now() - t0;
    }
  }

  return { update, stats, maskHalf, heightHalf, heightRT, maskRT, memoryMB: +((heightSize * heightSize * 5 + maskSize * maskSize * 4) / 1048576).toFixed(1) };
}
