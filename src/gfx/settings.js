// gfx/settings.js — the graphics quality level, shared by every gfx module.
//
// 'ultra'  — everything on: 4K shadows, ambient occlusion, bloom, MSAA
// 'high'   — same look, 2K shadows, lighter occlusion
// 'medium' — for tablets / older laptops: no occlusion, 1K shadows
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

const TABLE = {
  ultra:  { shadowSize: 4096, shadowSpan: 190, ao: true,  aoScale: 0.5, bloom: true, msaa: 4, pixelRatio: 2,   envSize: 256 },
  high:   { shadowSize: 2048, shadowSpan: 180, ao: true,  aoScale: 0.5, bloom: true, msaa: 4, pixelRatio: 1.5, envSize: 128 },
  medium: { shadowSize: 1024, shadowSpan: 170, ao: false, aoScale: 0.5, bloom: true, msaa: 0, pixelRatio: 1.25, envSize: 64 },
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
import { Color } from '../../lib/three.module.js';
export const GFX_LIGHT = { sun: { value: new Color(1, 0.95, 0.88) }, amb: { value: new Color(0.45, 0.5, 0.58) } };
