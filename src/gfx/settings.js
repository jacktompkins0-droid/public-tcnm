// gfx/settings.js — the graphics quality level, shared by every gfx module.
//
// 'ultra'  — everything on: three 2K shadow cascades, ambient occlusion, bloom, MSAA, two real lamp lights
// 'high'   — same look, three 1K cascades, lighter occlusion, one real lamp light
// 'medium' — for tablets / older laptops: no occlusion, two small cascades, no real lamp lights
//
// Desktops start on Ultra (the family asked for "looks win"); touch devices
// start on Medium. The choice is remembered in localStorage ('tcnm_gfx') and
// can be changed in-game from the Graphics button.

const LEVELS = ['ultra', 'high', 'medium'];

function detectDefault() {
  const touch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 1;
  return touch ? 'medium' : 'ultra';
}

function readSaved() {
  try {
    const q = new URLSearchParams(location.search).get('gfx');
    if (LEVELS.includes(q)) return q;
    const v = localStorage.getItem('tcnm_gfx');
    if (LEVELS.includes(v)) return v;
  } catch (e) {}
  return null;
}

const quality = readSaved() || detectDefault();

// Shadows: `cascades` are the half-widths (m) of the boxes the sun's shadow maps cover, small to large, each
// `shadowSize` texels across (gfx/shadows.js); `cascadeEvery` is how often each is redrawn (1 = every frame,
// 2 = every other frame …): the near one always, the wider ones in turn, so a frame never draws them all.
// Three 2048 maps hold fewer texels than the single 4096 one they replace, so this costs no memory.
// `shadowSpan` / `shadowSizeSingle` are the old single map, kept for `?csm=0`.
// Night: `lampLights` real point lights are handed to the nearest lamps (each costs about 3% of a frame on
// every lit pixel, so there are few, and they are switched off by day); `beams` is how many headlight cones are drawn.
const TABLE = {
  ultra:  { shadowSize: 2048, cascades: [36, 95, 320], cascadeEvery: [1, 2, 4], shadowSizeSingle: 4096, shadowSpan: 190, lampLights: 2, beams: 24, ao: true,  aoScale: 0.5, bloom: true, msaa: 4, pixelRatio: 2,   envSize: 256 },
  high:   { shadowSize: 1024, cascades: [24, 90, 300], cascadeEvery: [1, 2, 4], shadowSizeSingle: 2048, shadowSpan: 180, lampLights: 1, beams: 12, ao: true,  aoScale: 0.5, bloom: true, msaa: 4, pixelRatio: 1.5, envSize: 128 },
  medium: { shadowSize: 768,  cascades: [22, 150],     cascadeEvery: [1, 2],    shadowSizeSingle: 1024, shadowSpan: 170, lampLights: 0, beams: 4,  ao: false, aoScale: 0.5, bloom: true, msaa: 0, pixelRatio: 1.25, envSize: 64 },
};

export const GFX = Object.freeze({ quality, levels: LEVELS, ...TABLE[quality] });

export function setQuality(level) {
  if (!LEVELS.includes(level)) return;
  try { localStorage.setItem('tcnm_gfx', level); } catch (e) {}
  location.reload();          // quality touches shadow maps + render targets: cleanest to rebuild
}

// one clock every animated shader shares (water ripples, tree wind, clouds)
export const GFX_TIME = { value: 0 };

// scene light colours shared with custom shaders (smoke, clouds) — gfx/realism.js keeps them current
import { Color, Vector4 } from '../../lib/three.module.js';
export const GFX_LIGHT = { sun: { value: new Color(1, 0.95, 0.88) }, amb: { value: new Color(0.45, 0.5, 0.58) } };

// tunnel cutaway: xyz = where you are inside a rail tunnel, w = radius of the see-through hole in the
// mountain above you (0 = off). camera.js drives it; terrain + trees discard inside it; roofs hide.
export const GFX_CUT = { value: new Vector4(0, 0, 0, 0) };
export const CUT_HIDE = [];   // meshes (tunnel ceilings) hidden while the cutaway is open

// holes in the drawn ground (the mouths of tunnels): up to 6 boxes near the camera in which the terrain is
// not drawn, so a hillside never plugs a portal. world.js keeps them current.
//   a: xyz = the middle of the box, w = half its length along (0 = unused)
//   b: x, y = cos and sin of the way it points, z = half its width, w = half its height
export const HOLE_N = 10;
export const GFX_HOLES = {
  a: { value: Array.from({ length: HOLE_N }, () => new Vector4(0, 0, 0, 0)) },
  b: { value: Array.from({ length: HOLE_N }, () => new Vector4(1, 0, 0, 0)) },
};
