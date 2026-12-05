// gfx/realism.js — the "cinematic" layer on top of the game's world:
//
//   • a physically based sky (Rayleigh/Mie scattering) whose sun follows the
//     20-minute day/night clock — real sunrises, golden hour, dusk, night
//   • image-based lighting: the live sky is captured into an environment map
//     every couple of seconds, so metal, paint, glass and water reflect it
//   • atmospheric haze whose colour is read back from the sky at the horizon,
//     so distant mountains melt into the air instead of a flat fog colour
//   • soft, texel-snapped shadows that don't shimmer while you move
//   • post-processing: MSAA, ground-truth ambient occlusion, bloom on bright
//     lights and the sun, filmic tone mapping and a gentle colour grade
//
// main.js calls initRealism() right after the sky is built, attachWeather()
// once the weather exists, update() every frame and render() instead of
// renderer.render().
import * as THREE from 'three';
import { Sky } from '../../lib/addons/objects/Sky.js';
import { EffectComposer } from '../../lib/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../lib/addons/postprocessing/RenderPass.js';
import { ShaderPass } from '../../lib/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from '../../lib/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from '../../lib/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../lib/addons/postprocessing/OutputPass.js';
import { GFX, GFX_TIME, GFX_LIGHT } from './settings.js';
import { tintClouds, followClouds } from './clouds.js';
import { setCityNight } from './city.js';
import { createCascades } from './shadows.js';
import { initNightLights } from './nightlights.js';

const DEG = Math.PI / 180;
const SUNRISE = 0.0;          // matches weather.js dayness(): mid-dawn
const SUNSET = 0.775;           // …and mid-dusk (the "sunset" sky mode)
const MAX_ELEV = 52 * DEG;
const MOON_DIR = new THREE.Vector3(0.38, 0.78, -0.5).normalize();

// a light, display-space colour grade: filmic contrast, a touch of warmth in
// the highlights and cool in the shadows, gentle vignette
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.28 },
    uSaturation: { value: 1.06 },
    uContrast: { value: 1.05 },
    uWarm: { value: 0.025 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uVignette, uSaturation, uContrast, uWarm;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSaturation);
      c.rgb = (c.rgb - 0.5) * uContrast + 0.5;
      c.rgb += vec3(uWarm, uWarm * 0.4, -uWarm) * smoothstep(0.35, 1.0, l);
      c.rgb += vec3(-uWarm * 0.5, 0.0, uWarm * 0.6) * (1.0 - smoothstep(0.0, 0.35, l));
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - uVignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a);
    }`,
};

function smooth01(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// where the sun is for a time of day t (0..1 of the 20-minute cycle):
// rises in the east (+x), arcs over the south (+z), sets in the west (−x)
export function sunDirection(t, out) {
  let elev, phi;
  if (t >= SUNRISE && t <= SUNSET) {
    const f = (t - SUNRISE) / (SUNSET - SUNRISE);
    elev = Math.sin(Math.PI * f) * MAX_ELEV;
    phi = Math.PI * f;
  } else {
    const f = ((t - SUNSET + 1) % 1) / (1 - (SUNSET - SUNRISE));
    elev = -Math.sin(Math.PI * f) * 30 * DEG;
    phi = Math.PI * (1 + f);
  }
  const hx = Math.cos(phi), hz = 0.55 * Math.abs(Math.sin(phi)) + 0.18;
  const hl = Math.hypot(hx, hz) || 1;
  out.set((hx / hl) * Math.cos(elev), Math.sin(elev), (hz / hl) * Math.cos(elev));
  return out;
}

export function initRealism({ renderer, scene, camera, sun }) {
  // ---- renderer -------------------------------------------------------------
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, GFX.pixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // ---- sun light + shadows --------------------------------------------------
  const cascades = createCascades({ scene, sun, renderer });      // gfx/shadows.js: the sun's shadow maps
  sun.intensity = 2.6;
  sun.color.set(0xfff1dc);
  const hemi = sun.userData.hemi || null;
  if (hemi) {                       // the sky environment now does most of the fill light
    hemi.intensity = 0.32;
    hemi.color.set(0xcfe2ff);
    hemi.groundColor.set(0x6b5a44);
  }

  // ---- sky ------------------------------------------------------------------
  const sky = new Sky();
  sky.scale.setScalar(4200);
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  sky.userData.noAO = true;
  const skyMat = sky.material;
  skyMat.depthWrite = false;
  const su = skyMat.uniforms;
  su.turbidity.value = 1.6;
  su.rayleigh.value = 3.2;
  su.mieCoefficient.value = 0.003;
  su.mieDirectionalG.value = 0.86;
  su.skyExposure = { value: 0.3 };
  su.nightTint = { value: new THREE.Color(0x0d1838) };
  su.nightAmt = { value: 0 };
  su.skySat = { value: 1.75 };          // how rich the sky's colour is (lower for the lighting capture)
  skyMat.fragmentShader = skyMat.fragmentShader
    .replace('uniform vec3 up;', 'uniform vec3 up;\nuniform float skyExposure;\nuniform vec3 nightTint;\nuniform float nightAmt;\nuniform float skySat;')
    .replace('gl_FragColor = vec4( retColor, 1.0 );',
      `vec3 skc = retColor * skyExposure;
      float skl = dot( skc, vec3( 0.2126, 0.7152, 0.0722 ) );
      skc = max( mix( vec3( skl ), skc, skySat ), 0.0 );     // richer blue / warmer sunsets
      gl_FragColor = vec4( skc + nightTint * nightAmt, 1.0 );`);
  scene.add(sky);

  // ---- environment lighting (the sky + a ground bounce, prefiltered) --------
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(sky.geometry, skyMat);
  envSky.scale.setScalar(1500);
  envScene.add(envSky);
  const groundBase = new THREE.Color(0x4b5536);
  const groundMat = new THREE.MeshBasicMaterial({ color: groundBase.clone(), side: THREE.DoubleSide });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1400, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -30;
  envScene.add(ground);
  let envRT = null;
  function rebuildEnv() {
    // The sky we LOOK at is deliberately rich. Used as the light that fills every
    // shadow, that much blue turned shaded streets and walls navy — so the light
    // capture uses a paler sky, the way haze and bounce light wash real shade out.
    su.skySat.value = 0.62;
    const rt = pmrem.fromScene(envScene, 0, 1, 4000);
    su.skySat.value = 1.75;
    scene.environment = rt.texture;
    if (envRT) envRT.dispose();
    envRT = rt;
  }

  // ---- haze: exponential fog tinted by the actual horizon sky colour --------
  const fog = new THREE.FogExp2(0xbfd6e8, 0.00034);
  scene.fog = fog;
  if (!scene.background || !scene.background.isColor) scene.background = new THREE.Color(0xbfd6e8);
  const probeRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType });
  const probeCam = new THREE.PerspectiveCamera(8, 1, 1, 4000);
  const probeBuf = new Float32Array(4 * 4 * 4);
  let probeOk = true;
  const horizon = new THREE.Color(0xbfd6e8);
  function probeHorizon(sunDir) {
    if (!probeOk) return;
    // look along the horizon at right angles to the sun: the "average" haze
    probeCam.position.set(0, 0, 0);
    probeCam.lookAt(-sunDir.z, 0.05, sunDir.x);
    probeCam.updateMatrixWorld();
    ground.visible = false;
    const prevTarget = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(probeRT);
      renderer.render(envScene, probeCam);
      renderer.readRenderTargetPixels(probeRT, 0, 0, 4, 4, probeBuf);
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < 16; i++) { r += probeBuf[i * 4]; g += probeBuf[i * 4 + 1]; b += probeBuf[i * 4 + 2]; }
      if (Number.isFinite(r + g + b)) horizon.setRGB(r / 16, g / 16, b / 16, THREE.LinearSRGBColorSpace);
    } catch (e) {
      probeOk = false;
    } finally {
      renderer.setRenderTarget(prevTarget);
      ground.visible = true;
    }
  }

  // ---- post-processing ------------------------------------------------------
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const composerRT = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: THREE.HalfFloatType,
    samples: GFX.msaa,
  });
  const composer = new EffectComposer(renderer, composerRT);
  composer.addPass(new RenderPass(scene, camera));

  let gtao = null;
  if (GFX.ao) {
    gtao = new GTAOPass(scene, camera, size.x * GFX.aoScale, size.y * GFX.aoScale);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = 0.8;
    gtao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1.6, thickness: 1.5, scale: 1.0, samples: 12, distanceFallOff: 1.0 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    const aoSetSize = gtao.setSize.bind(gtao);
    gtao.setSize = (w, h) => aoSetSize(Math.round(w * GFX.aoScale), Math.round(h * GFX.aoScale));
    // never feed see-through things (clouds, rain, glass, the sky) into the occlusion pass
    gtao.overrideVisibility = function () {
      const cache = this._visibilityCache;
      this.scene.traverse((o) => {
        cache.set(o, o.visible);
        if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO
          || (o.material && o.material.transparent && o.material.opacity < 0.95)) o.visible = false;
      });
    };
    composer.addPass(gtao);
  }

  let bloom = null;
  if (GFX.bloom) {
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.18, 0.5, 0.92);
    composer.addPass(bloom);
  }
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  function resize() {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- lamps, light pools, headlight beams (gfx/nightlights.js) -------------
  const night = initNightLights({ scene, camera });

  const tune = { moon: 0.3, hemiNight: 0.45 };      // night levels (TCNM.gfx.tune, for trying values live)

  // ---- per-frame ------------------------------------------------------------
  let weather = null;
  const sunDir = new THREE.Vector3();
  const lightDir = new THREE.Vector3();
  const lastEnvSun = new THREE.Vector3(0, -2, 0);
  let envTimer = 0;
  let lastMode = '';
  const nightFog = new THREE.Color(0x1a2342);
  const duskFog = new THREE.Color(0xd59a6a);
  const rainFog = new THREE.Color(0x8e98a4);
  const tmpC = new THREE.Color();

  function update(dt) {
    GFX_TIME.value += dt;
    const st = weather ? weather.state : null;
    const t = st ? st.timeOfDay : 0.4;
    const day = st ? st.dayness : 1;
    const raining = st && st.raining ? 1 : 0;

    sunDirection(t, sunDir);
    su.sunPosition.value.copy(sunDir).multiplyScalar(450000);
    su.nightAmt.value = smooth01(0.45, 0.0, day) * 0.9;   // golden hour stays golden; blue only after dusk
    su.turbidity.value = 1.6 + raining * 8;
    su.rayleigh.value = 3.2;
    sky.position.copy(camera.position);

    // directional light: the sun by day (never quite on the horizon, so the
    // world doesn't go black at dusk), the moon by night
    lightDir.copy(sunDir);
    if (lightDir.y < 0.12) { lightDir.y = 0.12; lightDir.normalize(); }
    lightDir.lerp(MOON_DIR, smooth01(0.55, 0.0, day)).normalize();

    // moonlit nights you can still see and play in
    // (dimmer than it used to be: with lamps, windows and headlights now lighting what is near them,
    // the moon only has to show you the shape of the land)
    if (hemi) hemi.intensity = 0.32 + (1 - day) * tune.hemiNight;
    sun.intensity = 2.6 * (tune.moon + (1 - tune.moon) * day) * (1 - 0.25 * raining);

    cascades.update(lightDir, camera);     // shadow boxes follow the camera, in whole texels

    // refresh reflections + haze colour when the sky has visibly changed
    envTimer -= dt;
    const mode = st ? st.skyMode : '';
    if (!scene.environment || mode !== lastMode
      || (envTimer <= 0 && lastEnvSun.distanceToSquared(sunDir) > 0.0004)) {
      envTimer = 1.5;
      lastMode = mode;
      lastEnvSun.copy(sunDir);
      tmpC.copy(groundBase).multiplyScalar(0.25 + 0.75 * day);
      groundMat.color.copy(tmpC);
      rebuildEnv();
      probeHorizon(sunDir);
    }

    // haze colour: the measured horizon, nudged toward night / dusk / rain tones
    fog.color.copy(horizon);
    const glow = 1 - Math.abs(2 * day - 1);
    fog.color.lerp(nightFog, (1 - day) * 0.85).lerp(duskFog, glow * 0.3).lerp(rainFog, raining * 0.5);
    fog.density = 0.00034 * (1 + raining * 1.6) * (day < 0.5 ? 1.25 : 1);
    if (scene.background && scene.background.isColor) scene.background.copy(fog.color);
    tintClouds(sun.color, day, raining);
    followClouds(camera.position);
    setCityNight(1 - day);
    night.update(dt, 1 - day, raining, fog.density, renderer.domElement.height);
    if (bloom) {                       // after dark, lamps and headlights flare; by day only the sun and chrome do
      const nb = smooth01(0.6, 0.15, day);
      bloom.strength = 0.18 + 0.22 * nb;
      bloom.threshold = 0.92 - 0.17 * nb;
    }
    // light colours for the smoke / steam shader
    GFX_LIGHT.sun.value.copy(sun.color).multiplyScalar(0.25 + 0.75 * day);
    GFX_LIGHT.amb.value.copy(fog.color).lerp(tmpC.setRGB(1, 1, 1), 0.25).multiplyScalar(0.55 + 0.25 * day);
  }

  // ---- keeping it smooth ---------------------------------------------------------
  // The game times its own frames. When they run slow it first draws the
  // picture at a lower resolution (the biggest saving there is, and hard to
  // see on a moving picture), and if that is not enough it switches the
  // ambient-occlusion pass off. When there is speed to spare it turns them
  // back up — never past what the chosen quality level allows.
  const maxRatio = renderer.getPixelRatio();
  const RATIO_MIN = Math.min(0.6, maxRatio);
  let ratio = maxRatio, lastStamp = 0, acc = 0, frames = 0, slowRuns = 0, fastRuns = 0;
  function applyRatio() {
    renderer.setPixelRatio(ratio);
    resize();
  }
  function govern() {
    const now = performance.now();
    const real = (now - lastStamp) / 1000;
    lastStamp = now;
    if (!(real > 0) || real > 0.25) return;        // a pause (hidden tab, a loading stall) is not a slow frame
    acc += real; frames++;
    if (acc < 1.5) return;
    const ft = acc / frames;
    acc = 0; frames = 0;
    if (ft > 1 / 40) {                             // under 40 frames a second: give something up
      fastRuns = 0; slowRuns++;
      if (ratio > RATIO_MIN + 0.01) {
        ratio = Math.max(RATIO_MIN, ratio * (ft > 1 / 25 ? 0.75 : 0.87));
        applyRatio();
      } else if (gtao && gtao.enabled && slowRuns > 2) gtao.enabled = false;
    } else if (ft < 1 / 57) {                      // a steady 60: there may be room to give it back
      slowRuns = 0;
      if (++fastRuns >= 4) {
        fastRuns = 0;
        if (gtao && !gtao.enabled) gtao.enabled = true;
        else if (ratio < maxRatio - 0.01) { ratio = Math.min(maxRatio, ratio * 1.1); applyRatio(); }
      }
    } else { slowRuns = 0; fastRuns = 0; }
  }

  function render(dt, opts) {
    govern();
    const skipAO = !!(opts && opts.noAO && gtao && gtao.enabled);    // e.g. inside a cabin; the governor's choice is kept
    if (skipAO) gtao.enabled = false;
    composer.render(dt);
    if (skipAO) gtao.enabled = true;
  }

  // debug: a straight-down map picture of the real scene (TCNM.gfx.topDown(x, z, halfSize))
  function topDown(cx, cz, half = 300, height = 900) {
    window.__tcnmFreeze = true;
    const aspect = window.innerWidth / window.innerHeight;
    const cam = new THREE.OrthographicCamera(-half * aspect, half * aspect, half, -half, 1, height + 800);
    cam.position.set(cx, height, cz);
    cam.up.set(0, 0, -1);
    cam.lookAt(cx, 0, cz);
    cam.updateMatrixWorld();
    const f = scene.fog; scene.fog = null;
    sky.visible = false;
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
    sky.visible = true;
    scene.fog = f;
  }

  // debug: a plain (no post-processing) perspective frame from any viewpoint —
  // quick to render, used for checking models and geometry in tests
  function snap(px, py, pz, tx, ty, tz, fov = 45) {
    window.__tcnmFreeze = true;
    const cam = new THREE.PerspectiveCamera(fov, window.innerWidth / window.innerHeight, 0.3, 6000);
    cam.position.set(px, py, pz);
    cam.lookAt(tx, ty, tz);
    cam.updateMatrixWorld();
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
  }

  return {
    update,
    render,
    topDown,
    snap,
    perf: () => ({ resolution: +ratio.toFixed(2), ofMax: +maxRatio.toFixed(2), occlusion: gtao ? gtao.enabled : false }),
    sky,
    composer,
    sunDirection: sunDir,
    cascades,
    night,
    tune,
    attachWeather(w) { weather = w; },
    get gtao() { return gtao; },
    get bloom() { return bloom; },
  };
}
