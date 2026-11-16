// gfx/shadows.js — cascaded sun shadows.
//
// One shadow map over a 380 m box gave 9 cm texels at best: soft, swimming
// shadows under a train you are standing next to, and nothing at all beyond
// 190 m. Here the sun gets two or three maps ("cascades") of the same size
// laid over boxes of growing size around the camera: a small one for crisp
// shadows close by, a middle one, and a big one so distant towns, trains and
// trees still sit on the ground.
//
// How it works without touching any material:
//   • Each cascade is an ordinary THREE.DirectionalLight that casts a shadow.
//     The game's own `sun` is cascade 0; the others are added next to it.
//   • three.js would light the world once per light. The one shader chunk
//     every lit material includes (`lights_fragment_begin`) is swapped, once,
//     before anything compiles: the shadow-casting directional lights are
//     treated as ONE sun, lit once, and its shadow comes from the smallest
//     cascade the pixel falls inside (blended into the next one near the edge).
//     Materials patched with onBeforeCompile (the shim, terrain, trees, water)
//     include that chunk like everything else, so they need no change.
//   • The shadow maps are drawn once a frame (three.js was drawing them again
//     for the ambient-occlusion pass).
//   • Each box is moved in whole shadow-map texels, so edges do not shimmer
//     while you move. The near cascade is redrawn every frame, the wider ones
//     in turn (GFX.cascadeEvery), and meshes kilometres wide are left out of a
//     cascade they do not reach, so shadows cost about what the one map did.
//
// Rule this relies on: the sun is the ONLY directional light that casts a
// shadow. Any other shadow-casting DirectionalLight would be taken for a
// cascade. (Directional lights without shadows still work as before.)
import * as THREE from 'three';
import { GFX } from './settings.js';

const LIGHT_DIST = 600;       // how far up the sun's ray each shadow camera sits
const EDGE0 = 0.84, EDGE1 = 0.98;   // where (0 centre … 1 edge of the box) a cascade hands over to the next

function cascadeGLSL(n) {
  let s = `
		float tcShadow = 0.0;
		float tcRest = 1.0;
		float tcW;
		vec3 tcC;
		vec2 tcE;`;
  for (let i = 0; i < n; i++) {
    s += `
		#if NUM_DIR_LIGHT_SHADOWS > ${i}
		if ( tcRest > 0.001 ) {
			tcC = vDirectionalShadowCoord[ ${i} ].xyz / vDirectionalShadowCoord[ ${i} ].w;
			tcE = abs( tcC.xy * 2.0 - 1.0 );
			tcW = ( 1.0 - smoothstep( ${EDGE0}, ${EDGE1}, max( tcE.x, tcE.y ) ) ) * step( tcC.z, 1.0 );
			if ( tcW > 0.001 ) tcShadow += tcRest * tcW * getShadow( directionalShadowMap[ ${i} ], directionalLightShadows[ ${i} ].shadowMapSize, directionalLightShadows[ ${i} ].shadowBias, directionalLightShadows[ ${i} ].shadowRadius, vDirectionalShadowCoord[ ${i} ] );
			tcRest *= 1.0 - tcW;
		}
		#endif`;
  }
  return s;
}

const MARK = '/* tcnm-cascades */';

// swap the directional-light part of three's shared lighting chunk (see the top of this file)
function patchChunk(maxCascades) {
  const C = THREE.ShaderChunk;
  const src = C.lights_fragment_begin;
  if (src.includes(MARK)) return true;
  const a = src.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const b = src.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (a < 0 || b < a) return false;          // not the three.js this was written for: leave it alone
  const block = `${MARK}
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if NUM_DIR_LIGHT_SHADOWS > 0
		directionalLight = directionalLights[ 0 ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP )
		if ( directLight.visible && receiveShadow ) {${cascadeGLSL(maxCascades)}
			directLight.color *= tcShadow + tcRest;
		}
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	#endif
	#if NUM_DIR_LIGHTS > NUM_DIR_LIGHT_SHADOWS
	#pragma unroll_loop_start
	for ( int i = NUM_DIR_LIGHT_SHADOWS; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
	#endif
#endif
`;
  C.lights_fragment_begin = src.slice(0, a) + block + src.slice(b);
  return true;
}

// `sun` becomes cascade 0. Returns { update(lightDir, camera), lights, spans, on }.
export function createCascades({ scene, sun, renderer }) {
  let can = true;
  try { if (new URLSearchParams(location.search).get('csm') === '0') can = false; } catch (e) {}
  if (can && !patchChunk(4)) can = false;
  let on = false, spans = [], every = [], size = 0, cullsWide = true;
  const lights = [sun];
  if (can) for (let i = 1; i < GFX.cascades.length; i++) {
    const l = new THREE.DirectionalLight(0xffffff, 0);      // lit through cascade 0; this one only carries a shadow map
    l.castShadow = true;
    l.userData.cascade = i;
    scene.add(l);
    scene.add(l.target);
    lights.push(l);
  }
  // cascades on, or the old single map (`?csm=0`, or `TCNM.gfx.cascades.setMode(false)` to compare the two in one
  // running game: three.js rebuilds its shaders when the number of shadow lights changes, so it hitches once)
  function setMode(csm) {
    on = !!csm && can;
    spans = on ? GFX.cascades.slice() : [GFX.shadowSpan];
    every = on ? GFX.cascadeEvery.slice() : [1];
    size = on ? GFX.shadowSize : GFX.shadowSizeSingle;
    cullsWide = on;
    lights.forEach((l, i) => {
      l.visible = i < spans.length;
      if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }
      if (!l.visible) return;
      const span = spans[i], texel = (2 * span) / size;
      l.shadow.mapSize.set(size, size);
      const sc = l.shadow.camera;
      sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span;
      sc.near = 10; sc.far = LIGHT_DIST + 800;
      sc.updateProjectionMatrix();
      // A constant bias of a few centimetres along the ray plus a push along the surface normal of about
      // two texels: enough to stop stripes ("acne") on ground lit at a low angle, small enough that a rail or
      // a wheel still touches its own shadow. (The old single map used 0.35 m and 35 cm: shadows floated.)
      const depth = sc.far - sc.near;
      l.shadow.bias = on ? -Math.max(0.02, texel * 0.6) / depth : -0.00025;
      l.shadow.normalBias = on ? Math.min(0.9, texel * 1.8 + 0.01) : 0.35;
      l.shadow.radius = 2;
      l.shadow.autoUpdate = every[i] <= 1;
      l.shadow.needsUpdate = true;
    });
    frame = 0;
  }
  let frame = 0;
  setMode(true);

  // ---- very wide meshes ---------------------------------------------------------
  // Some of the world is merged into meshes kilometres across (one holds every town on the Durango line:
  // 1.8 million triangles, never culled). three.js would draw each of those into every shadow map from
  // anywhere on the map. Their real boxes are kept here, and just before a cascade is drawn any that do
  // not reach into its box are told not to cast for that pass.
  const wide = [];                       // { o, box (world), set }
  const _corner = new THREE.Vector3();
  function scanWide() {
    for (const w of wide) if (w.o.castShadow === w.set) w.o.castShadow = true;
    wide.length = 0;
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.castShadow || !o.geometry) return;
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingSphere || !(g.boundingSphere.radius > 150)) return;
      if (!g.boundingBox) g.computeBoundingBox();
      wide.push({ o, box: g.boundingBox.clone().applyMatrix4(o.matrixWorld), set: true });
    });
  }
  function cullWide(i) {
    if (!cullsWide || i >= spans.length) return;
    const c = lights[i].target.position, span = spans[i] * 1.02;
    const cr = c.dot(_right), cu = c.dot(_up);
    for (const w of wide) {
      if (w.o.castShadow !== w.set) continue;          // somebody else switched it: theirs to decide
      const b = w.box;
      let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
      for (let k = 0; k < 8; k++) {
        _corner.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z);
        const r = _corner.dot(_right), u = _corner.dot(_up);
        if (r < r0) r0 = r; if (r > r1) r1 = r; if (u < u0) u0 = u; if (u > u1) u1 = u;
      }
      w.set = w.o.castShadow = !(r1 < cr - span || r0 > cr + span || u1 < cu - span || u0 > cu + span);
    }
  }
  lights.forEach((l, i) => {             // three calls this once for a light, right before drawing its shadow map
    const base = l.shadow.updateMatrices;
    l.shadow.updateMatrices = function (light) { base.call(this, light); cullWide(i); };
  });

  const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _fwd = new THREE.Vector3();
  const _y = new THREE.Vector3(0, 1, 0), _look = new THREE.Vector3(), _c = new THREE.Vector3();
  function update(lightDir, camera) {
    frame++;
    // Draw the shadow maps once a frame. Left to itself three.js redraws them for every render() call, and
    // the ambient-occlusion pass (and the cab's and the work room's extra views) each make one: the whole
    // set of shadow casters was being drawn twice a frame on Ultra and High.
    renderer.shadowMap.autoUpdate = !on;
    if (on) renderer.shadowMap.needsUpdate = true;
    if (frame % 240 === 5) scanWide();                 // the world grows (terminals are built as you come near)
    for (const w of wide) if (w.o.castShadow === w.set) w.set = w.o.castShadow = true;   // as the game left them
    _fwd.copy(lightDir).negate();
    _right.crossVectors(_fwd, _y).normalize();
    _up.crossVectors(_right, _fwd).normalize();
    // where you are looking, flattened onto the ground: each box sits a little ahead of the camera
    camera.getWorldDirection(_look);
    const flat = Math.hypot(_look.x, _look.z);
    if (flat > 1e-4) _look.set(_look.x / flat * Math.min(1, flat * 1.6), 0, _look.z / flat * Math.min(1, flat * 1.6)); else _look.set(0, 0, 0);
    for (let i = 0; i < spans.length; i++) {
      const l = lights[i], span = spans[i];
      // a cascade that is not redrawn this frame keeps its old place, so its map and its matrix still agree
      // (cascade 1 goes on even frames, cascade 2 on every fourth odd one: never both in one frame)
      if (every[i] > 1 && frame > 1 && frame % every[i] !== (i - 1) % every[i]) continue;
      const texel = (2 * span) / size;
      _c.copy(camera.position).addScaledVector(_look, span * (on ? 0.55 : 0));
      const px = Math.round(_c.dot(_right) / texel) * texel;
      const py = Math.round(_c.dot(_up) / texel) * texel;
      const pz = _c.dot(_fwd);
      const t = l.target.position;
      t.copy(_right).multiplyScalar(px).addScaledVector(_up, py).addScaledVector(_fwd, pz);
      l.position.copy(t).addScaledVector(lightDir, LIGHT_DIST);
      l.target.updateMatrixWorld();
      l.updateMatrixWorld();
      if (every[i] > 1) l.shadow.needsUpdate = true;
    }
  }

  return { update, lights, setMode, get spans() { return spans; }, get size() { return size; }, get on() { return on; }, get wide() { return wide.length; } };
}
