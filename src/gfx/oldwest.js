// gfx/oldwest.js — a building kit for an 1880s Colorado mining town and its narrow-gauge railroad.
// Timber false-front stores, brick blocks, cabins, a church; depots, an engine house, water tanks, sheds;
// a mine with its headframe, mill and ore bins; and the small things that stand between them.
//
// Everything in one place (a town, a yard) is gathered into a Site: a handful of big meshes, one per
// kind of surface, instead of hundreds of little ones. Walls and roofs use painted pictures that repeat
// (boards, brick, shingles), tinted per building. Fronts with windows, doors and lettering are painted
// once each onto shared sheets. Windows that are lit at night get a glowing pane laid over them.
import * as THREE from 'three';
import { mulberry32 } from '../util.js';
import { addLamp, addWindowSpill } from './nightlights.js';
import { addAddress } from '../addresses.js';
// a front door a parcel can come to (addresses.js): the frame's +z is the front
function addrAt(F, d, kind, name) { const p = Site.at(F, 0, 0, d / 2 + 1.2); addAddress({ id: `ow_${kind}_${Math.round(F.x)}_${Math.round(F.z)}`, kind, name, x: F.x, z: F.z, door: [p[0], p[2]], out: [F.s, F.c] }); }

const PXM = 64;                        // pictures of fronts: pixels to the metre
const TILE = 4;                        // a repeating picture covers 4 m x 4 m
const SHEET = 2048;                    // size of a sheet of fronts
const FRONT_SCALE = 0.75;              // fronts are painted at three quarters of that, to save memory
const rgb = (c, k = 1) => `rgb(${Math.min(255, ((c >> 16) & 255) * k) | 0},${Math.min(255, ((c >> 8) & 255) * k) | 0},${Math.min(255, (c & 255) * k) | 0})`;
const hexMix = (a, b, t) => { const A = new THREE.Color(a), B = new THREE.Color(b); return A.lerp(B, t).getHex(); };

// ------------------------------------------------------------------ repeating pictures
function tileCanvas(draw, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const speckle = (g, S, rng, n, lo, hi, a) => { for (let i = 0; i < n; i++) { const v = lo + rng() * (hi - lo); g.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},${a})`; g.fillRect(rng() * S, rng() * S, 1 + rng() * 3, 1 + rng() * 3); } };
const TILES = {
  // drawn pale, so each building's own colour can tint them
  clap(g, S) {                                    // clapboard: boards lapped one over the next
    const rng = mulberry32(3);
    g.fillStyle = '#e9e6df'; g.fillRect(0, 0, S, S);
    const step = S / 28;
    for (let y = 0; y < S; y += step) {
      const gr = g.createLinearGradient(0, y, 0, y + step);
      gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(0.75, 'rgba(0,0,0,0.04)'); gr.addColorStop(1, 'rgba(0,0,0,0.42)');
      g.fillStyle = gr; g.fillRect(0, y, S, step);
      for (let k = 0; k < 2; k++) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect((rng() * S) | 0, y, 1, step); }   // butt joints
    }
    speckle(g, S, rng, 900, 60, 255, 0.05);
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(60,45,30,0.05)'; g.fillRect(rng() * S, 0, 2 + rng() * 10, S); }  // weather streaks
  },
  batten(g, S) {                                  // upright boards with a narrow strip over each joint
    const rng = mulberry32(5);
    g.fillStyle = '#e4e0d8'; g.fillRect(0, 0, S, S);
    const step = S / 12;
    for (let x = 0; x < S; x += step) {
      g.fillStyle = `rgba(0,0,0,${0.02 + rng() * 0.07})`; g.fillRect(x, 0, step, S);
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x - 3, 0, 5, S);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 2, 0, 2, S); g.fillRect(x - 4, 0, 1, S);
    }
    speckle(g, S, rng, 900, 40, 255, 0.05);
  },
  plank(g, S) {                                   // rough upright planks, gaps between, a knot here and there
    const rng = mulberry32(7);
    g.fillStyle = '#d9d2c6'; g.fillRect(0, 0, S, S);
    const step = S / 16;
    for (let x = 0; x < S; x += step) {
      g.fillStyle = `rgba(${rng() < 0.5 ? '70,50,30' : '255,250,235'},${0.04 + rng() * 0.12})`; g.fillRect(x, 0, step, S);
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x, 0, 1.5, S);
      for (let k = 0; k < 9; k++) { g.fillStyle = 'rgba(40,28,16,0.10)'; g.fillRect(x + 2 + rng() * (step - 4), 0, 1, S); }   // grain
      if (rng() < 0.6) { g.fillStyle = 'rgba(40,26,14,0.5)'; g.beginPath(); g.ellipse(x + step / 2, rng() * S, 2.2, 3.4, 0, 0, 7); g.fill(); }
      if (rng() < 0.5) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, (rng() * S) | 0, step, 1.5); }                       // end joint
    }
    speckle(g, S, rng, 700, 30, 255, 0.05);
  },
  log(g, S) {                                     // squared logs with pale chinking between
    const rng = mulberry32(9);
    g.fillStyle = '#cfc8ba'; g.fillRect(0, 0, S, S);
    const step = S / 12;
    for (let y = 0; y < S; y += step) {
      const gr = g.createLinearGradient(0, y, 0, y + step);
      gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.8, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = gr; g.fillRect(0, y, S, step);
      g.fillStyle = 'rgba(255,250,240,0.55)'; g.fillRect(0, y - 1, S, 2.4);
      for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(30,20,10,0.10)'; g.fillRect(rng() * S, y + 3 + rng() * (step - 6), 20 + rng() * 60, 1); }
    }
    speckle(g, S, rng, 500, 30, 255, 0.05);
  },
  brick(g, S) {
    const rng = mulberry32(11);
    g.fillStyle = '#b9aca0'; g.fillRect(0, 0, S, S);                    // mortar
    const bh = S / 52, bw = S / 18;
    for (let j = 0; j < 52; j++) for (let i = -1; i < 19; i++) {
      const t = 0.74 + rng() * 0.34, r = 168 * t, gg = 86 * t, b = 66 * t;
      g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`;
      g.fillRect(i * bw + (j % 2 ? bw / 2 : 0) + 0.6, j * bh + 0.6, bw - 1.2, bh - 1.2);
    }
    speckle(g, S, rng, 800, 0, 255, 0.04);
  },
  stone(g, S) {                                   // squared rubble
    const rng = mulberry32(13);
    g.fillStyle = '#7d766b'; g.fillRect(0, 0, S, S);
    let y = 0;
    while (y < S) {
      const h = S / 12 + rng() * S / 22;
      let x = -rng() * 20;
      while (x < S) { const w = S / 9 + rng() * S / 7, t = 0.8 + rng() * 0.3; g.fillStyle = `rgb(${172 * t | 0},${164 * t | 0},${150 * t | 0})`; g.fillRect(x + 1.2, y + 1.2, w - 2.4, h - 2.4); x += w; }
      y += h;
    }
    speckle(g, S, rng, 1400, 0, 255, 0.05);
  },
  shingle(g, S) {                                 // sawn wood shingles in rows
    const rng = mulberry32(15);
    g.fillStyle = '#cfc8bb'; g.fillRect(0, 0, S, S);
    const rows = 20, step = S / rows;
    for (let j = 0; j < rows; j++) {
      let x = -rng() * 10;
      while (x < S) { const w = 7 + rng() * 9, t = 0.72 + rng() * 0.36; g.fillStyle = `rgb(${205 * t | 0},${198 * t | 0},${186 * t | 0})`; g.fillRect(x + 0.5, j * step, w - 1, step); x += w; }
      const gr = g.createLinearGradient(0, j * step, 0, (j + 1) * step);
      gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.18, 'rgba(0,0,0,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0.08)');
      g.fillStyle = gr; g.fillRect(0, j * step, S, step);
    }
  },
  tin(g, S) {                                     // corrugated iron sheets, rust running down them
    const rng = mulberry32(17);
    g.fillStyle = '#d6d6d2'; g.fillRect(0, 0, S, S);
    const step = S / 40;
    for (let x = 0; x < S; x += step) { const gr = g.createLinearGradient(x, 0, x + step, 0); gr.addColorStop(0, 'rgba(0,0,0,0.32)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0.32)'); g.fillStyle = gr; g.fillRect(x, 0, step, S); }
    for (let j = 0; j < 3; j++) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, (j + 0.5) * S / 3, S, 2); }      // sheet laps
    for (let i = 0; i < 46; i++) { const x = rng() * S, y = rng() * S, len = 20 + rng() * 90; const gr = g.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, 'rgba(140,70,30,0.5)'); gr.addColorStop(1, 'rgba(140,70,30,0)'); g.fillStyle = gr; g.fillRect(x, y, 3 + rng() * 12, len); }
    speckle(g, S, rng, 700, 0, 255, 0.04);
  },
  boards(g, S) {                                  // a plank floor: sidewalks, platforms, loading docks
    const rng = mulberry32(19);
    g.fillStyle = '#cfc6b6'; g.fillRect(0, 0, S, S);
    const step = S / 20;
    for (let y = 0; y < S; y += step) {
      g.fillStyle = `rgba(${rng() < 0.5 ? '60,40,20' : '255,245,225'},${0.05 + rng() * 0.12})`; g.fillRect(0, y, S, step);
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, y, S, 1.4);
      for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect((rng() * S) | 0, y, 1.4, step); }
      for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(40,28,16,0.10)'; g.fillRect(rng() * S, y + 2 + rng() * (step - 4), 30 + rng() * 80, 1); }
    }
  },
  dirt(g, S) {                                    // a street of packed earth, rutted by wagons
    const rng = mulberry32(21);
    g.fillStyle = '#e2d9c8'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { const v = 120 + rng() * 135; g.fillStyle = `rgba(${v | 0},${v * 0.93 | 0},${v * 0.82 | 0},0.16)`; const r = 1 + rng() * 5; g.fillRect(rng() * S, rng() * S, r, r); }
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(60,45,30,0.10)'; g.fillRect(0, rng() * S, S, 2 + rng() * 5); }
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(40,36,30,0.35)'; g.beginPath(); g.ellipse(rng() * S, rng() * S, 1 + rng() * 2.4, 1 + rng() * 1.6, rng() * 3, 0, 7); g.fill(); }
  },
  rock(g, S) {                                    // broken rock: mine dumps, tunnel walls
    const rng = mulberry32(23);
    g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 520; i++) { const t = 0.55 + rng() * 0.6; g.fillStyle = `rgb(${190 * t | 0},${182 * t | 0},${168 * t | 0})`; const x = rng() * S, y = rng() * S, r = 4 + rng() * 16; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.9, y - r * 0.2); g.lineTo(x + r * 0.5, y + r * 0.8); g.lineTo(x - r * 0.7, y + r * 0.6); g.lineTo(x - r, y - r * 0.3); g.fill(); }
    speckle(g, S, rng, 1500, 0, 255, 0.05);
  },
};
const _tiles = {};
const tileTex = (k) => _tiles[k] || (_tiles[k] = tileCanvas(TILES[k], k === 'brick' || k === 'rock' ? 512 : 256));

// ------------------------------------------------------------------ painting fronts
// p = { body, trim, accent, glass } colours. All sizes here are in pixels on the sheet.
function paintSiding(g, x, y, w, h, body, kind = 'clap') {
  g.fillStyle = rgb(body); g.fillRect(x, y, w, h);
  const rng = mulberry32((x * 31 + y * 17 + w) | 0);
  if (kind === 'brick') {
    g.fillStyle = rgb(hexMix(body, 0xd8cdbf, 0.55)); g.fillRect(x, y, w, h);
    const bh = 5, bw = 13;
    for (let j = 0; j * bh < h; j++) for (let i = -1; i * bw < w; i++) {
      const t = 0.8 + rng() * 0.3; g.fillStyle = rgb(body, t);
      const bx = x + i * bw + (j % 2 ? bw / 2 : 0) + 0.5, by = y + j * bh + 0.5;
      g.fillRect(Math.max(x, bx), by, Math.min(bw - 1, x + w - bx), Math.min(bh - 1, y + h - by));
    }
    return;
  }
  if (kind === 'plank') {
    for (let xx = 0; xx < w; xx += 17) { g.fillStyle = `rgba(${rng() < 0.5 ? '50,35,20' : '255,245,225'},${0.04 + rng() * 0.1})`; g.fillRect(x + xx, y, 17, h); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + xx, y, 1.3, h); }
    return;
  }
  for (let yy = 0; yy < h; yy += 9) {                                  // clapboards
    const gr = g.createLinearGradient(0, y + yy, 0, y + yy + 9);
    gr.addColorStop(0, 'rgba(255,255,255,0.20)'); gr.addColorStop(0.75, 'rgba(0,0,0,0.04)'); gr.addColorStop(1, 'rgba(0,0,0,0.40)');
    g.fillStyle = gr; g.fillRect(x, y + yy, w, Math.min(9, h - yy));
  }
  for (let i = 0; i < w / 14; i++) { g.fillStyle = 'rgba(70,50,30,0.05)'; g.fillRect(x + rng() * w, y, 2 + rng() * 9, h); }
}
// a tall sash window; returns the pane's rectangle (for the night glow)
function paintWindow(g, x, y, w, h, p, o = {}) {
  const f = Math.max(4, w * 0.09);
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x - f + 2, y - f + 3, w + f * 2, h + f * 2 + 3);            // shadow under the trim
  g.fillStyle = rgb(p.trim); g.fillRect(x - f, y - f, w + f * 2, h + f * 2);
  if (o.arch) { g.beginPath(); g.ellipse(x + w / 2, y - f + 1, w / 2 + f, w * 0.34, 0, Math.PI, 0); g.fill(); }
  else { g.fillRect(x - f - 3, y - f - 5, w + f * 2 + 6, 6); }                                                 // head cap
  g.fillRect(x - f - 4, y + h + f - 2, w + f * 2 + 8, 6);                                                      // sill
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, '#2c3a44'); gr.addColorStop(0.45, '#46586a'); gr.addColorStop(0.55, '#33424e'); gr.addColorStop(1, '#1f2a32');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  if (o.arch) { g.beginPath(); g.ellipse(x + w / 2, y + 1, w / 2, w * 0.3, 0, Math.PI, 0); g.fill(); }
  if (o.curtain !== false) {                                                                                   // lace curtains pulled to each side
    g.fillStyle = 'rgba(236,230,214,0.5)';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.42, y); g.quadraticCurveTo(x + w * 0.12, y + h * 0.5, x + w * 0.1, y + h); g.lineTo(x, y + h); g.fill();
    g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w * 0.58, y); g.quadraticCurveTo(x + w * 0.88, y + h * 0.5, x + w * 0.9, y + h); g.lineTo(x + w, y + h); g.fill();
  }
  g.fillStyle = 'rgba(210,225,235,0.16)'; g.beginPath(); g.moveTo(x + w * 0.55, y); g.lineTo(x + w * 0.8, y); g.lineTo(x + w * 0.35, y + h); g.lineTo(x + w * 0.1, y + h); g.fill();
  g.fillStyle = rgb(p.trim);                                                                                   // sash bars
  g.fillRect(x, y + h * 0.5 - 2, w, 4);
  if (o.bars !== 0) g.fillRect(x + w / 2 - 1.5, y, 3, h);
  return [x, y, w, h];
}
function paintDoor(g, x, y, w, h, p, o = {}) {
  const f = 5;
  g.fillStyle = rgb(p.trim); g.fillRect(x - f, y - f, w + f * 2, h + f);
  g.fillStyle = rgb(o.color ?? p.accent); g.fillRect(x, y, w, h);
  const leaves = o.double ? 2 : 1, lw = w / leaves;
  for (let k = 0; k < leaves; k++) {
    const lx = x + k * lw;
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.5; g.strokeRect(lx + 1, y + 1, lw - 2, h - 2);
    if (o.glass) {                                                                                             // glass above, a panel below
      const gr = g.createLinearGradient(lx, y, lx + lw, y + h * 0.5); gr.addColorStop(0, '#2f3d47'); gr.addColorStop(1, '#1e2830');
      g.fillStyle = gr; g.fillRect(lx + lw * 0.16, y + h * 0.08, lw * 0.68, h * 0.44);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.strokeRect(lx + lw * 0.16, y + h * 0.62, lw * 0.68, h * 0.3);
    } else {
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.strokeRect(lx + lw * 0.16, y + h * 0.08, lw * 0.68, h * 0.36); g.strokeRect(lx + lw * 0.16, y + h * 0.52, lw * 0.68, h * 0.4);
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(lx + lw * 0.16, y + h * 0.08, lw * 0.68, h * 0.36);
    }
    g.fillStyle = '#c9a646'; g.beginPath(); g.arc(lx + (k === 0 && leaves === 2 ? lw - 6 : leaves === 2 ? 6 : lw - 7), y + h * 0.52, 2.4, 0, 7); g.fill();   // knob
  }
  if (o.transom) { g.fillStyle = rgb(p.trim); g.fillRect(x - f, y - f - o.transom, w + f * 2, o.transom + 2); const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#2c3a44'); gr.addColorStop(1, '#41525f'); g.fillStyle = gr; g.fillRect(x + 2, y - f - o.transom + 4, w - 4, o.transom - 6); }
}
// lettering as a sign painter did it: capitals, a shadow down and to the right
function paintLetters(g, text, cx, cy, maxW, px, color, shadow = 'rgba(0,0,0,0.55)') {
  g.save();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = px;
  g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
  const w = g.measureText(text).width;
  if (w > maxW) { size = Math.max(8, size * maxW / w); g.font = `bold ${size}px Georgia, "Times New Roman", serif`; }
  g.fillStyle = shadow; g.fillText(text, cx + size * 0.06, cy + size * 0.08);
  g.fillStyle = color; g.fillText(text, cx, cy);
  g.restore();
}
function paintSign(g, x, y, w, h, text, bg, fg, border) {
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 2, y + 3, w, h);
  g.fillStyle = rgb(border ?? 0x2a211a); g.fillRect(x, y, w, h);
  g.fillStyle = rgb(bg); g.fillRect(x + 3, y + 3, w - 6, h - 6);
  paintLetters(g, text, x + w / 2, y + h / 2 + 1, w - 18, h * 0.62, rgb(fg));
}
// the wooden cornice across the top of a false front: a deep band, a row of brackets, dentils under
function paintCornice(g, x, y, w, h, p) {
  g.fillStyle = rgb(p.trim); g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, y, w, h * 0.16);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + h * 0.3, w, h * 0.08); g.fillRect(x, y + h - 2, w, 3);
  const n = Math.max(3, Math.round(w / 46));
  for (let i = 0; i <= n; i++) {
    const bx = x + 6 + (w - 12) * i / n - 5;
    g.fillStyle = rgb(p.trim, 0.82); g.fillRect(bx, y + h * 0.38, 10, h * 0.62);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(bx + 8, y + h * 0.38, 2, h * 0.62);
  }
  for (let dx = 4; dx < w - 4; dx += 9) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + dx, y + h * 0.42, 4, h * 0.16); }
}

// ------------------------------------------------------------------ a Site: everything in one place, a few big meshes
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const TILED = new Set(Object.keys(TILES));
export class Site {
  constructor() {
    this.b = new Map();              // surface name -> { pos, nor, uv, col, idx }
    this.sheets = [];                // sheets of painted fronts
    this.cells = new Map();          // pictures that are used more than once, by name
    this.blockers = [];
    this.walkables = [];
    this.lamps = [];                 // [x, y, z]: places a lamp burns at night
    this.night = 0;
  }
  buf(name) {
    let o = this.b.get(name);
    if (!o) this.b.set(name, o = { pos: [], nor: [], uv: [], col: [], idx: [] });
    return o;
  }
  // a frame: where a building stands. Its own +z is its front (toward the street), +x is to the right as you face it from behind.
  static frame(x, y, z, yaw = 0) { const c = Math.cos(yaw), s = Math.sin(yaw); return { x, y, z, yaw, c, s }; }
  static at(F, lx, ly, lz) { return [F.x + lx * F.c + lz * F.s, F.y + ly, F.z - lx * F.s + lz * F.c]; }
  // a child frame, moved and turned within its parent
  static sub(F, lx, ly, lz, yaw = 0) { const p = Site.at(F, lx, ly, lz); return Site.frame(p[0], p[1], p[2], F.yaw + yaw); }
  // four corners (in the frame), counter-clockwise as seen from the side that shows; uv = [u0, v0, u1, v1]
  quad(name, F, a, b, c, d, uv = [0, 0, 1, 1], col = 0xffffff, up = false) {
    const o = this.buf(name), n0 = o.pos.length / 3;
    const P = [a, b, c, d].map((q) => Site.at(F, q[0], q[1], q[2]));
    _a.set(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]); _b.set(P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]);
    _v.crossVectors(_a, _b).normalize();
    let flip = false;
    if (up && _v.y < 0) { _v.negate(); flip = true; }
    const cr = ((col >> 16) & 255) / 255, cg = ((col >> 8) & 255) / 255, cb = (col & 255) / 255;
    const U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    for (let i = 0; i < 4; i++) { o.pos.push(P[i][0], P[i][1], P[i][2]); o.nor.push(_v.x, _v.y, _v.z); o.uv.push(U[i][0], U[i][1]); o.col.push(cr, cg, cb); }
    if (flip) o.idx.push(n0, n0 + 2, n0 + 1, n0, n0 + 3, n0 + 2); else o.idx.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
  }
  tri(name, F, a, b, c, uvs, col = 0xffffff) {
    const o = this.buf(name), n0 = o.pos.length / 3;
    const P = [a, b, c].map((q) => Site.at(F, q[0], q[1], q[2]));
    _a.set(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]); _b.set(P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]);
    _v.crossVectors(_a, _b).normalize();
    const cr = ((col >> 16) & 255) / 255, cg = ((col >> 8) & 255) / 255, cb = (col & 255) / 255;
    for (let i = 0; i < 3; i++) { o.pos.push(P[i][0], P[i][1], P[i][2]); o.nor.push(_v.x, _v.y, _v.z); o.uv.push(uvs[i][0], uvs[i][1]); o.col.push(cr, cg, cb); }
    o.idx.push(n0, n0 + 1, n0 + 2);
  }
  // an upright wall from (ax, az) to (bx, bz), left to right as seen from outside, in a repeating surface
  wall(name, F, ax, az, bx, bz, y0, y1, col = 0xffffff, u0 = 0) {
    const len = Math.hypot(bx - ax, bz - az);
    this.quad(name, F, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [u0, y0 / TILE, u0 + len / TILE, y1 / TILE], col);
  }
  // the triangle of wall under a gable, on a wall from (ax, az) to (bx, bz)
  gable(name, F, ax, az, bx, bz, y0, yPeak, col = 0xffffff) {
    const len = Math.hypot(bx - ax, bz - az);
    this.tri(name, F, [ax, y0, az], [bx, y0, bz], [(ax + bx) / 2, yPeak, (az + bz) / 2], [[0, y0 / TILE], [len / TILE, y0 / TILE], [len / TILE / 2, yPeak / TILE]], col);
  }
  // a sloping or flat panel (a roof, a floor) in a repeating surface; faces upward
  slab(name, F, a, b, c, d, col = 0xffffff, uvScale = 1) {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    this.quad(name, F, a, b, c, d, [0, 0, w / TILE * uvScale, h / TILE * uvScale], col, true);
  }
  // a plain painted box (trim, posts, beams): centre, size, optional turn about its own upright axis
  box(F, cx, cy, cz, w, h, d, col, ry = 0, name = 'paint') {
    const G = ry ? Site.sub(F, cx, cy, cz, ry) : null, ox = G ? 0 : cx, oy = G ? 0 : cy, oz = G ? 0 : cz, T = G || F;
    const x0 = ox - w / 2, x1 = ox + w / 2, y0 = oy - h / 2, y1 = oy + h / 2, z0 = oz - d / 2, z1 = oz + d / 2;
    const uv = name === 'paint' || name === 'in:paint' ? [0, 0, 1, 1] : null;
    const q = (a, b, c, e) => this.quad(name, T, a, b, c, e, uv || [0, 0, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / TILE, Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]) / TILE], col);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
  // a beam between two points (posts that lean, braces, rafters)
  beam(F, a, b, t, col, name = 'paint') {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return;
    const ux = dx / len, uy = dy / len, uz = dz / len;
    let sx = uz, sy = 0, sz = -ux;                                     // a sideways direction, level
    const sl = Math.hypot(sx, sz);
    if (sl < 1e-4) { sx = 1; sz = 0; } else { sx /= sl; sz /= sl; }
    const vx = uy * sz - uz * sy, vy = uz * sx - ux * sz, vz = ux * sy - uy * sx;      // the other sideways direction
    const h = t / 2, P = [];
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push([sx * h * e + vx * h * f, sy * h * e + vy * h * f, sz * h * e + vz * h * f]);
    const A = P.map((q) => [a[0] + q[0], a[1] + q[1], a[2] + q[2]]), B = P.map((q) => [b[0] + q[0], b[1] + q[1], b[2] + q[2]]);
    const uv = name === 'paint' || name === 'in:paint' ? [0, 0, 1, 1] : [0, 0, t / TILE, len / TILE];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(name, F, A[i], A[j], B[j], B[i], uv, col); }
    this.quad(name, F, A[3], A[2], A[1], A[0], [0, 0, 1, 1], col); this.quad(name, F, B[0], B[1], B[2], B[3], [0, 0, 1, 1], col);
  }
  // an upright round thing (a tank, a stack, a barrel): radius at the bottom and the top
  tube(F, cx, y0, cz, r0, r1, h, col, seg = 12, name = 'paint', cap = true) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const p = (a, r, y) => [cx + Math.cos(a) * r, y, cz - Math.sin(a) * r];
      const uv = name === 'paint' ? [0, 0, 1, 1] : [a0 * r0 / TILE, y0 / TILE, a1 * r0 / TILE, (y0 + h) / TILE];
      this.quad(name, F, p(a0, r0, y0), p(a1, r0, y0), p(a1, r1, y0 + h), p(a0, r1, y0 + h), uv, col);
      if (cap && r1 > 0.01) this.tri('paint', F, [cx, y0 + h, cz], p(a0, r1, y0 + h), p(a1, r1, y0 + h), [[0, 0], [1, 0], [1, 1]], col);
    }
  }
  // a front painted on a sheet: draw(g, wPx, hPx) paints it; returns nothing. It is laid on the wall from (x0, y0) to (x1, y1) at z.
  front(F, x0, y0, x1, y1, z, draw, scale = FRONT_SCALE, key = null) {
    const wPx = Math.ceil((x1 - x0) * PXM * scale), hPx = Math.ceil((y1 - y0) * PXM * scale);
    let cell = key ? this.cells.get(key) : null;                       // (the same picture is painted once and used again)
    if (!cell) {
      cell = this.alloc(wPx, hPx);
      const g = cell.g;
      g.save(); g.translate(cell.x, cell.y); g.beginPath(); g.rect(0, 0, wPx, hPx); g.clip();
      g.scale(scale, scale);
      cell.lit = draw(g, wPx / scale, hPx / scale) || [];
      g.restore();
      if (key) this.cells.set(key, cell);
    }
    const lit = cell.lit;
    const S = SHEET, uv = [cell.x / S, 1 - (cell.y + hPx) / S, (cell.x + wPx) / S, 1 - cell.y / S];
    this.quad('sheet' + cell.sheet, F, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], uv);
    // panes that are lit at night: [x, y, w, h] in the picture's pixels (from its top-left)
    for (const r of lit) {
      const gx0 = x0 + r[0] / PXM, gx1 = x0 + (r[0] + r[2]) / PXM, gy1 = y1 - r[1] / PXM, gy0 = y1 - (r[1] + r[3]) / PXM;
      this.quad('glow', F, [gx0, gy0, z + 0.025], [gx1, gy0, z + 0.025], [gx1, gy1, z + 0.025], [gx0, gy1, z + 0.025], [0, 0, 1, 1]);
    }
    if (lit.length) { const p = Site.at(F, (x0 + x1) / 2, y0, z); addWindowSpill(p[0], p[1], p[2], F.yaw, x1 - x0, 0xffcf8c, F.y); }   // light on the ground outside
  }
  alloc(w, h) {
    w = Math.min(w, SHEET); h = Math.min(h, SHEET);
    let sh = this.sheets[this.sheets.length - 1];
    if (sh && sh.x + w > SHEET) { sh.x = 0; sh.y += sh.rowH + 2; sh.rowH = 0; }
    if (!sh || sh.y + h > SHEET) {
      const c = document.createElement('canvas'); c.width = c.height = SHEET;
      sh = { c, g: c.getContext('2d'), x: 0, y: 0, rowH: 0 };
      sh.g.fillStyle = '#777'; sh.g.fillRect(0, 0, SHEET, SHEET);
      this.sheets.push(sh);
    }
    const cell = { g: sh.g, x: sh.x, y: sh.y, sheet: this.sheets.length - 1 };
    sh.x += w + 2; sh.rowH = Math.max(sh.rowH, h);
    return cell;
  }
  blocker(F, lx, lz, halfW, halfD, top, yaw = 0) { const p = Site.at(F, lx, 0, lz); this.blockers.push([p[0], p[2], F.yaw + yaw, halfW, halfD, F.y + top]); }
  // a surface to stand on (a platform deck, a dock): world.js's addWalkable gets these in build()
  walkable(F, lx, lz, halfW, halfD, top, yaw = 0) { const p = Site.at(F, lx, 0, lz); this.walkables.push([p[0], p[2], F.yaw + yaw, halfW, halfD, F.y + top]); }
  lamp(F, lx, ly, lz) { const p = Site.at(F, lx, ly, lz); this.lamps.push(p); addLamp(p[0], p[1], p[2], { floor: F.y }); }

  // turn it all into meshes. addBlocker: world.js's (so nobody walks through the walls);
  // addWalkable: world.js's (so you stand on the platforms instead of wading through them)
  build(scene, addBlocker, addWalkable) {
    const group = new THREE.Group();
    const mats = {};
    const glowTex = (() => {
      const c = document.createElement('canvas'); c.width = 32; c.height = 64;
      const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, '#ffd9a0'); gr.addColorStop(1, '#f2a65a');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 64);
      g.fillStyle = 'rgba(60,30,10,0.55)'; g.fillRect(0, 30, 32, 4); g.fillRect(14, 0, 4, 64);
      g.fillStyle = 'rgba(120,60,20,0.35)'; g.fillRect(0, 0, 9, 64); g.fillRect(23, 0, 9, 64);     // curtains
      return new THREE.CanvasTexture(c);
    })();
    for (const [name, o] of this.b) {
      if (!o.idx.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3));
      geo.setIndex(o.idx);
      geo.computeBoundingSphere();
      let mat;
      if (name.startsWith('in:')) {
        // inside a walk-in building: the same surfaces, lit from within (a roof's shadow would leave a room near black)
        const base = name.slice(3), map = TILED.has(base) ? tileTex(base) : null;
        mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.9, metalness: 0 });
        mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * 0.4;'); };
        mat.customProgramCacheKey = () => 'oldwest-inlit';
      } else if (name === 'glow') mat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
      else if (name === 'paint') mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
      else if (name === 'iron') mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.6 });
      else if (name.startsWith('sheet')) { const t = new THREE.CanvasTexture(this.sheets[+name.slice(5)].c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, metalness: 0 }); }
      else if (TILED.has(name)) mat = new THREE.MeshStandardMaterial({ map: tileTex(name), vertexColors: true, roughness: name === 'tin' ? 0.6 : 0.93, metalness: name === 'tin' ? 0.35 : 0 });
      else mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
      const mesh = new THREE.Mesh(geo, mat);
      if (name === 'glow') { mesh.renderOrder = 2; mesh.visible = false; }
      else { mesh.castShadow = name !== 'dirt'; mesh.receiveShadow = true; }
      mesh.matrixAutoUpdate = false;
      mats[name] = mat;
      group.add(mesh);
      if (name === 'glow') this.glowMesh = mesh;
    }
    // lamps: a small warm flame that shows at night (no real lights: there are too many)
    if (this.lamps.length) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(0.25, 'rgba(255,190,100,0.75)'); gr.addColorStop(1, 'rgba(255,150,50,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      const pos = new Float32Array(this.lamps.length * 3);
      this.lamps.forEach((p, i) => { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.computeBoundingSphere();
      this.lampPts = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 2.6, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      this.lampPts.visible = false;
      group.add(this.lampPts);
    }
    if (addBlocker) for (const b of this.blockers) addBlocker(...b);
    if (addWalkable) for (const w of this.walkables) addWalkable(...w);
    scene.add(group);
    this.group = group;
    return this;
  }
  // 0 by day … 1 in the dark: windows and lamps come on
  setNight(k) {
    const on = Math.max(0, Math.min(1, (k - 0.3) / 0.5));
    if (Math.abs(on - this.night) < 0.01 && on !== 0 && on !== 1) return;
    this.night = on;
    if (this.glowMesh) { this.glowMesh.visible = on > 0.01; this.glowMesh.material.opacity = on * 0.92; }
    if (this.lampPts) { this.lampPts.visible = on > 0.01; this.lampPts.material.opacity = on; }
  }
}

// ------------------------------------------------------------------ parts of buildings
// a roof with two slopes over a box w wide (x) and d deep (z); its ridge runs front to back ('z') or side to side ('x')
function gableRoof(S, F, w, d, yEave, rise, o = {}) {
  const ov = o.over ?? 0.45, surf = o.surf || 'shingle', col = o.col ?? 0x6b5a4a, drop = ov * rise / ((o.ridge === 'x' ? d : w) / 2);
  if (o.ridge === 'x') {
    const x0 = -w / 2 - ov, x1 = w / 2 + ov, z1 = d / 2 + ov;
    S.slab(surf, F, [x0, yEave - drop, z1], [x1, yEave - drop, z1], [x1, yEave + rise, 0], [x0, yEave + rise, 0], col);
    S.slab(surf, F, [x1, yEave - drop, -z1], [x0, yEave - drop, -z1], [x0, yEave + rise, 0], [x1, yEave + rise, 0], col);
    S.box(F, 0, yEave + rise + 0.03, 0, w + ov * 2, 0.1, 0.22, hexMix(col, 0x000000, 0.25));                  // ridge board
    for (const sx of [-1, 1]) {                                                                                  // barge boards on the two ends
      S.beam(F, [sx * (w / 2 + ov), yEave - drop - 0.05, z1], [sx * (w / 2 + ov), yEave + rise - 0.05, 0], 0.13, o.trim ?? 0xe8e2d2);
      S.beam(F, [sx * (w / 2 + ov), yEave - drop - 0.05, -z1], [sx * (w / 2 + ov), yEave + rise - 0.05, 0], 0.13, o.trim ?? 0xe8e2d2);
    }
  } else {
    const z0 = -d / 2 - ov, z1 = d / 2 + (o.overFront ?? ov), x1 = w / 2 + ov;
    S.slab(surf, F, [-x1, yEave - drop, z1], [-x1, yEave - drop, z0], [0, yEave + rise, z0], [0, yEave + rise, z1], col);
    S.slab(surf, F, [x1, yEave - drop, z0], [x1, yEave - drop, z1], [0, yEave + rise, z1], [0, yEave + rise, z0], col);
    S.box(F, 0, yEave + rise + 0.03, (z0 + z1) / 2, 0.22, 0.1, z1 - z0, hexMix(col, 0x000000, 0.25));
    for (const z of [z0, z1]) for (const sx of [-1, 1]) S.beam(F, [sx * x1, yEave - drop - 0.05, z], [0, yEave + rise - 0.05, z], 0.13, o.trim ?? 0xe8e2d2);
  }
}
// four walls of a box in a repeating surface, and the gable triangles if it has a gabled roof
function shell(S, F, w, d, h, surf, col, o = {}) {
  const x = w / 2, z = d / 2, y0 = o.y0 ?? 0;
  if (!o.noFront) S.wall(surf, F, -x, z, x, z, y0, h, col);
  S.wall(surf, F, x, z, x, -z, y0, h, col);
  S.wall(surf, F, x, -z, -x, -z, y0, h, col);
  S.wall(surf, F, -x, -z, -x, z, y0, h, col);
  if (o.rise) {
    if (o.ridge === 'x') { S.gable(surf, F, x, z, x, -z, h, h + o.rise, col); S.gable(surf, F, -x, -z, -x, z, h, h + o.rise, col); }
    else { if (!o.noFront) S.gable(surf, F, -x, z, x, z, h, h + o.rise, col); S.gable(surf, F, x, -z, -x, -z, h, h + o.rise, col); }
  }
}
// a window on a side wall: a small painted picture, shared by every window like it in the site
function sideWindow(S, F, x, y, z, yaw, w, h, p, lit) {
  const G = Site.sub(F, x, y, z, yaw);
  S.front(G, -w / 2 - 0.16, -0.16, w / 2 + 0.16, h + 0.2, 0.03, (g, W, H) => {
    g.fillStyle = rgb(p.body, 0.93); g.fillRect(0, 0, W, H);
    const r = paintWindow(g, 0.16 * PXM, 0.12 * PXM, w * PXM, h * PXM, p);
    return lit ? [r] : [];
  }, FRONT_SCALE, `sw|${w}|${h}|${p.body}|${p.trim}|${lit ? 1 : 0}`);
}
// a brick or stone chimney; a tin stovepipe
function chimney(S, F, x, z, y0, h, col = 0x8a4a38) { S.box(F, x, y0 + h / 2, z, 0.62, h, 0.62, col, 0, 'brick'); S.box(F, x, y0 + h + 0.05, z, 0.76, 0.1, 0.76, 0x6e6a64); }
function stovepipe(S, F, x, z, y0, h) { S.tube(F, x, y0, z, 0.09, 0.09, h, 0x3a3835, 8, 'iron'); S.tube(F, x, y0 + h, z, 0.16, 0.02, 0.14, 0x3a3835, 8, 'iron'); }
// a plank sidewalk with a roof over it on posts
function porch(S, F, w, z0, depth, o = {}) {
  const yDeck = o.deck ?? 0.22, yRoof = o.roofY ?? 3.0, col = o.post ?? 0xe6dfd0;
  S.box(F, 0, yDeck / 2, z0 + depth / 2, w, yDeck, depth, 0xb9a98c, 0, 'boards');
  if (o.noRoof) return;
  S.slab(o.surf || 'shingle', F, [-w / 2 - 0.15, yRoof - 0.45, z0 + depth + 0.25], [w / 2 + 0.15, yRoof - 0.45, z0 + depth + 0.25], [w / 2 + 0.15, yRoof + 0.1, z0], [-w / 2 - 0.15, yRoof + 0.1, z0], o.roofCol ?? 0x6b5a4a);
  S.box(F, 0, yRoof - 0.52, z0 + depth + 0.05, w + 0.3, 0.16, 0.12, col);                                      // the beam along the front
  const n = Math.max(2, Math.round(w / 2.8));
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + 0.15 + (w - 0.3) * i / n;
    if (o.gap && Math.abs(x) < o.gap) continue;                                                                  // (keep a doorway clear)
    S.box(F, x, yDeck + (yRoof - 0.6 - yDeck) / 2, z0 + depth - 0.05, 0.13, yRoof - 0.6 - yDeck, 0.13, col);
    for (const sx of [-1, 1]) if ((sx < 0 && i > 0) || (sx > 0 && i < n)) S.beam(F, [x, yRoof - 1.05, z0 + depth - 0.05], [x + sx * 0.42, yRoof - 0.6, z0 + depth - 0.05], 0.07, col);   // little brackets
  }
}
function barrel(S, F, x, z, y = 0) { S.tube(F, x, y, z, 0.3, 0.34, 0.45, 0x7a5a3a, 10); S.tube(F, x, y + 0.45, z, 0.34, 0.3, 0.45, 0x7a5a3a, 10); S.tube(F, x, y + 0.2, z, 0.345, 0.345, 0.05, 0x3b3a38, 10, 'iron', false); S.tube(F, x, y + 0.66, z, 0.345, 0.345, 0.05, 0x3b3a38, 10, 'iron', false); }
function crate(S, F, x, z, s = 0.7, y = 0, ry = 0) { S.box(F, x, y + s / 2, z, s, s, s, 0xa58a62, ry, 'plank'); }
function bench(S, F, x, z, ry = 0) { const G = Site.sub(F, x, 0, z, ry); S.box(G, 0, 0.45, 0, 1.6, 0.06, 0.4, 0x7a5a3a); S.box(G, 0, 0.78, -0.19, 1.6, 0.3, 0.05, 0x7a5a3a); for (const sx of [-0.7, 0.7]) S.box(G, sx, 0.22, 0, 0.07, 0.44, 0.38, 0x5e452c); }
// a street lamp on a post, lit at night
export function lampPost(S, F, x, z) { S.box(F, x, 1.5, z, 0.11, 3.0, 0.11, 0x2e2b28); S.box(F, x, 3.05, z, 0.34, 0.06, 0.34, 0x2e2b28); S.tube(F, x, 3.08, z, 0.13, 0.17, 0.34, 0xd9cfa8, 6); S.tube(F, x, 3.42, z, 0.2, 0.02, 0.16, 0x2e2b28, 6); S.lamp(F, x, 3.26, z); }
function hitchRail(S, F, x, z, len = 3, ry = 0) { const G = Site.sub(F, x, 0, z, ry); for (const sx of [-len / 2, len / 2]) S.box(G, sx, 0.5, 0, 0.12, 1.0, 0.12, 0x6e553a); S.box(G, 0, 0.92, 0, len + 0.3, 0.09, 0.09, 0x6e553a); }

// ------------------------------------------------------------------ town buildings
export const PALETTES = [
  { body: 0xb8a37e, trim: 0xefe6d2, accent: 0x6e3a2a },   // buff
  { body: 0x8f9a8a, trim: 0xeae6d8, accent: 0x3f4f44 },   // sage
  { body: 0xa15a44, trim: 0xe9dcc4, accent: 0x4a2a22 },   // barn red
  { body: 0xd8cdb4, trim: 0x6b4a36, accent: 0x6b4a36 },   // cream, brown trim
  { body: 0x7e8ea0, trim: 0xe8e4da, accent: 0x34404e },   // slate blue
  { body: 0xc9b458, trim: 0xf0ead8, accent: 0x5a4a22 },   // mustard
  { body: 0x9a8f80, trim: 0x4a3f36, accent: 0x4a3f36 },   // weathered grey
  { body: 0xe4ded0, trim: 0x7c2f28, accent: 0x7c2f28 },   // white, red trim
];
// A false-front store: a plain gabled box behind a tall square front with a cornice, a sign, shop windows and a porch.
// o = { w, d, floors, sign, pal, seed, porch, balcony, top: 'flat' | 'step' | 'arch', sub (a smaller line under the sign) }
export function store(S, F, o = {}) {
  const w = o.w ?? 7.5, d = o.d ?? 12, floors = o.floors ?? 1, p = o.pal || PALETTES[0], rng = mulberry32(o.seed ?? 1);
  const H = floors * 3.25 + 0.35, rise = w * 0.28, Hf = H + rise + 0.75;      // wall height; gable rise; height of the false front
  const z = d / 2;
  addrAt(F, d, 'shop', o.sign || o.shop || 'Shop');
  shell(S, F, w, d, H, 'clap', p.body, { noFront: true, rise });
  gableRoof(S, F, w, d, H, rise, { surf: rng() < 0.5 ? 'shingle' : 'tin', col: rng() < 0.5 ? 0x6e5c4c : 0x8c7a6a, over: 0.3, overFront: -0.1 });
  // the back of the false front, where it stands above the roof
  S.wall('plank', F, w / 2 + 0.12, z - 0.02, -w / 2 - 0.12, z - 0.02, H - 0.2, Hf, 0x8a7a66);
  for (const sx of [-1, 1]) S.wall('plank', F, sx * (w / 2 + 0.12), sx > 0 ? z + 0.1 : z - 0.02, sx * (w / 2 + 0.12), sx > 0 ? z - 0.02 : z + 0.1, 0, Hf, hexMix(p.body, 0x000000, 0.12));
  S.box(F, 0, Hf + 0.05, z + 0.06, w + 0.5, 0.12, 0.34, p.trim);                                               // the cap along its top
  // the painted front
  const fw = w + 0.24;
  S.front(F, -fw / 2, 0, fw / 2, Hf, z + 0.1, (g, W, Hp) => {
    const lit = [];
    paintSiding(g, 0, 0, W, Hp, p.body);
    const corn = 0.62 * PXM;
    paintCornice(g, 0, 0, W, corn, p);
    // the sign board across the front
    const sy = corn + 0.2 * PXM, sh = 0.8 * PXM;
    if (o.sign) paintSign(g, W * 0.07, sy, W * 0.86, sh, o.sign, o.signBg ?? p.accent, o.signFg ?? 0xf3e9cf, p.trim);
    if (o.sub) paintLetters(g, o.sub, W / 2, sy + sh + 0.24 * PXM, W * 0.8, 0.26 * PXM, rgb(p.accent));
    // upstairs windows
    const yGround = Hp - 3.25 * PXM;
    for (let f = 1; f < floors; f++) {
      const n = w > 8.5 ? 4 : 3, wy = Hp - (f * 3.25 + 2.55) * PXM, ww = 0.95 * PXM, wh = 1.75 * PXM;
      for (let i = 0; i < n; i++) { const r = paintWindow(g, W * (i + 0.5) / n - ww / 2, wy, ww, wh, p); if (rng() < 0.7) lit.push(r); }
    }
    // the shop front: a band, big windows over panelled bulkheads, a door set back in the middle
    g.fillStyle = rgb(p.trim); g.fillRect(0, yGround - 0.02 * PXM, W, 0.2 * PXM);
    const dw = 1.5 * PXM, x0 = 0.3 * PXM, wl = (W - dw) / 2 - x0 - 0.15 * PXM, top = yGround + 0.42 * PXM, bh = 0.62 * PXM, wh = Hp - top - bh - 0.06 * PXM;
    for (const sx of [0, 1]) {
      const wx = sx ? W - x0 - wl : x0;
      g.fillStyle = rgb(p.trim); g.fillRect(wx - 5, top - 5, wl + 10, wh + bh + 8);
      const gr = g.createLinearGradient(wx, top, wx + wl, top + wh); gr.addColorStop(0, '#34434e'); gr.addColorStop(0.5, '#4e6070'); gr.addColorStop(1, '#232e36');
      g.fillStyle = gr; g.fillRect(wx, top, wl, wh);
      for (let k = 0; k < 6; k++) { const t = rng(); g.fillStyle = t < 0.33 ? 'rgba(170,140,100,0.5)' : t < 0.66 ? 'rgba(120,140,150,0.5)' : 'rgba(180,170,140,0.5)'; g.fillRect(wx + 6 + rng() * (wl - 30), top + wh - 8 - rng() * wh * 0.4, 8 + rng() * 22, 8 + rng() * wh * 0.3); }   // goods in the window
      g.fillStyle = 'rgba(215,228,236,0.16)'; g.beginPath(); g.moveTo(wx + wl * 0.5, top); g.lineTo(wx + wl * 0.72, top); g.lineTo(wx + wl * 0.3, top + wh); g.lineTo(wx + wl * 0.08, top + wh); g.fill();
      g.fillStyle = rgb(p.trim); g.fillRect(wx + wl / 2 - 1.5, top, 3, wh);
      g.fillStyle = rgb(p.accent); g.fillRect(wx, top + wh + 4, wl, bh - 4);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; g.strokeRect(wx + 6, top + wh + 9, wl - 12, bh - 14);
      lit.push([wx, top, wl, wh]);
    }
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(W / 2 - dw / 2 - 4, top - 5, dw + 8, Hp - top + 5);            // the recess
    paintDoor(g, W / 2 - dw / 2 + 5, top + 0.42 * PXM, dw - 10, Hp - top - 0.42 * PXM, p, { double: true, glass: true, transom: 0.36 * PXM });
    return lit;
  });
  if (o.top === 'step') { S.box(F, 0, Hf + 0.42, z + 0.05, w * 0.5, 0.72, 0.2, p.body); S.box(F, 0, Hf + 0.83, z + 0.06, w * 0.5 + 0.3, 0.1, 0.3, p.trim); }
  if (o.top === 'arch') { for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * Math.PI, ww = w * 0.24; S.box(F, -Math.cos(a) * ww, Hf + Math.sin(a) * 0.62, z + 0.05, ww * 0.5, 0.16, 0.2, p.trim, 0); } S.box(F, 0, Hf + 0.3, z + 0.03, w * 0.44, 0.6, 0.14, p.body); }
  // side windows
  const nSide = Math.max(1, Math.round(d / 4.5));
  for (let f = 0; f < floors; f++) for (let i = 0; i < nSide; i++) for (const sx of [-1, 1]) {
    if (rng() < 0.35) continue;
    sideWindow(S, F, sx * (w / 2 + 0.005), f * 3.25 + 1.0, z - (i + 0.75) * d / (nSide + 0.5), sx * Math.PI / 2, 0.85, 1.6, p, rng() < 0.5);
  }
  if (rng() < 0.8) chimney(S, F, (rng() - 0.5) * w * 0.5, -d * 0.25, H + rise * 0.5, 1.5);
  if (o.porch !== false) {
    porch(S, F, w + 0.6, z + 0.1, 2.5, { roofY: 3.3, roofCol: 0x75614f, post: p.trim, noRoof: o.porch === 'deck' });
    if (o.balcony && floors > 1) {                                                                             // a balcony on the porch roof
      S.box(F, 0, 3.38, z + 1.4, w + 0.5, 0.08, 2.5, 0x9c8a6c, 0, 'boards');
      S.box(F, 0, 4.28, z + 2.6, w + 0.5, 0.07, 0.07, p.trim);
      for (let i = 0; i <= Math.round(w / 0.5); i++) S.box(F, -w / 2 - 0.2 + i * (w + 0.4) / Math.round(w / 0.5), 3.85, z + 2.6, 0.045, 0.86, 0.045, p.trim);
    }
    if (rng() < 0.6) barrel(S, F, w / 2 - 0.5, z + 0.75, 0.22);
    if (rng() < 0.5) { crate(S, F, -w / 2 + 0.7, z + 0.7, 0.6, 0.22, 0.2); if (rng() < 0.5) crate(S, F, -w / 2 + 0.75, z + 0.72, 0.45, 0.82, 0.5); }
    if (rng() < 0.55) bench(S, F, (rng() < 0.5 ? -1 : 1) * w * 0.27, z + 0.45);
  }
  S.blocker(F, 0, 0, w / 2 + 0.15, d / 2 + 0.15, Hf);
  return { w, d, h: Hf };
}
// A brick block with a flat roof behind a parapet: arched windows upstairs, a cast-iron shop front below. Banks, hotels.
// o = { w, d, floors, sign, pal: { body (brick), trim (stone), accent }, corner }
export function brickBlock(S, F, o = {}) {
  const w = o.w ?? 11, d = o.d ?? 14, floors = o.floors ?? 2, rng = mulberry32(o.seed ?? 2);
  const p = o.pal || { body: 0xa4543e, trim: 0xd9cfbd, accent: 0x2f3a33 };
  const H = floors * 3.6 + 0.9, z = d / 2;
  addrAt(F, d, 'shop', o.sign || o.shop || 'Shop');
  shell(S, F, w, d, H, 'brick', hexMix(p.body, 0xffffff, 0.25), { noFront: true });
  S.slab('tin', F, [-w / 2, H - 0.7, z], [w / 2, H - 0.7, z], [w / 2, H - 0.5, -z], [-w / 2, H - 0.5, -z], 0x56524d);      // a flat tarred roof behind the parapet
  const scale = Math.min(FRONT_SCALE, 1900 / (Math.max(w, H) * PXM));
  S.front(F, -w / 2, 0, w / 2, H, z + 0.02, (g, W, Hp) => {
    const lit = [];
    paintSiding(g, 0, 0, W, Hp, p.body, 'brick');
    // corbelled brick cornice and a stone cap
    g.fillStyle = rgb(p.trim); g.fillRect(0, 0, W, 0.16 * PXM);
    for (let k = 0; k < 4; k++) { g.fillStyle = rgb(p.body, 0.72 + k * 0.07); g.fillRect(0, (0.16 + k * 0.1) * PXM, W, 0.1 * PXM); for (let x = k * 5; x < W; x += 22) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, (0.16 + k * 0.1) * PXM, 9, 0.1 * PXM); } }
    if (o.sign) { g.fillStyle = rgb(p.trim); g.fillRect(W * 0.2, 0.66 * PXM, W * 0.6, 0.62 * PXM); paintLetters(g, o.sign, W / 2, 0.98 * PXM, W * 0.56, 0.44 * PXM, rgb(0x2a211a), 'rgba(0,0,0,0.15)'); }
    const n = Math.max(3, Math.round(w / 2.4));
    for (let f = 1; f < floors; f++) {
      const wy = Hp - (f * 3.6 + 2.75) * PXM, ww = 1.0 * PXM, wh = 2.05 * PXM;
      g.fillStyle = rgb(p.trim); g.fillRect(0, wy + wh + 0.16 * PXM, W, 0.13 * PXM);                           // a stone band under the sills
      for (let i = 0; i < n; i++) { const r = paintWindow(g, W * (i + 0.5) / n - ww / 2, wy, ww, wh, { trim: p.trim }, { arch: true, bars: 1 }); if (rng() < 0.65) lit.push(r); }
    }
    // the shop front: iron columns, tall glass, a signboard band
    const yG = Hp - 3.6 * PXM;
    g.fillStyle = rgb(p.accent); g.fillRect(0, yG, W, 3.6 * PXM);
    g.fillStyle = rgb(p.trim); g.fillRect(0, yG, W, 0.14 * PXM);
    if (o.shop) paintLetters(g, o.shop, W / 2, yG + 0.44 * PXM, W * 0.8, 0.36 * PXM, rgb(0xe9d9a6));
    const bays = Math.max(3, Math.round(w / 3)), bw = W / bays, top = yG + 0.78 * PXM, wh = 2.1 * PXM;
    for (let i = 0; i < bays; i++) {
      const bx = i * bw + 0.12 * PXM, ww = bw - 0.24 * PXM, door = i === Math.floor(bays / 2);
      if (door) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(bx, top, ww, Hp - top); paintDoor(g, bx + 6, top + 0.3 * PXM, ww - 12, Hp - top - 0.3 * PXM, { trim: p.trim, accent: 0x4a2f22 }, { double: true, glass: true, transom: 0.26 * PXM }); continue; }
      const gr = g.createLinearGradient(bx, top, bx + ww, top + wh); gr.addColorStop(0, '#303e48'); gr.addColorStop(0.5, '#4c5e6e'); gr.addColorStop(1, '#212b33');
      g.fillStyle = gr; g.fillRect(bx, top, ww, wh);
      g.fillStyle = 'rgba(215,228,236,0.15)'; g.beginPath(); g.moveTo(bx + ww * 0.5, top); g.lineTo(bx + ww * 0.75, top); g.lineTo(bx + ww * 0.3, top + wh); g.lineTo(bx + ww * 0.05, top + wh); g.fill();
      g.fillStyle = rgb(p.accent, 1.5); g.fillRect(bx + ww / 2 - 1.5, top, 3, wh);
      lit.push([bx, top, ww, wh]);
    }
    for (let i = 0; i <= bays; i++) { g.fillStyle = rgb(p.accent, 1.35); g.fillRect(i * bw - 0.07 * PXM, top - 0.1 * PXM, 0.14 * PXM, Hp - top + 0.1 * PXM); }
    return lit;
  }, scale);
  S.box(F, 0, H + 0.06, z + 0.1, w + 0.4, 0.14, 0.5, p.trim);
  { const pc = hexMix(p.body, 0xffffff, 0.2);                                                                    // the parapet: a low brick wall round the roof
    for (const sx of [-1, 1]) S.box(F, sx * (w / 2 - 0.13), H - 0.25, 0, 0.3, 0.5, d + 0.06, pc, 0, 'brick');
    S.box(F, 0, H - 0.25, -z + 0.13, w - 0.5, 0.5, 0.3, pc, 0, 'brick'); S.box(F, 0, H - 0.25, z - 0.13, w - 0.5, 0.5, 0.3, pc, 0, 'brick'); }
  for (let f = 0; f < floors; f++) for (let i = 0; i < Math.round(d / 4); i++) for (const sx of [-1, 1]) if (rng() < 0.7) sideWindow(S, F, sx * (w / 2 + 0.005), f * 3.6 + 1.1, z - (i + 0.7) * d / (Math.round(d / 4) + 0.4), sx * Math.PI / 2, 0.9, 1.8, { body: p.body, trim: p.trim }, rng() < 0.5);
  chimney(S, F, w * 0.3, -d * 0.3, H - 0.5, 1.6);
  S.box(F, 0, 0.11, z + 1.35, w + 0.6, 0.22, 2.5, 0xb9a98c, 0, 'boards');
  S.blocker(F, 0, 0, w / 2 + 0.1, d / 2 + 0.1, H);
  return { w, d, h: H };
}
// A small house or cabin: gabled, with a door and a window or two on the front. kind: 'log' | 'batten' | 'clap'
export function cabin(S, F, o = {}) {
  const w = o.w ?? 5, d = o.d ?? 6.5, kind = o.kind || 'batten', p = o.pal || PALETTES[6], rng = mulberry32(o.seed ?? 3);
  const H = o.h ?? 2.5, rise = d * 0.3, z = d / 2;
  addrAt(F, d, 'house', 'House');
  shell(S, F, w, d, H, kind, p.body, { rise, ridge: 'x', noFront: true });
  gableRoof(S, F, w, d, H, rise, { ridge: 'x', surf: rng() < 0.6 ? 'tin' : 'shingle', col: rng() < 0.5 ? 0x8a7a6c : 0x6a5a4c, trim: p.trim });
  S.front(F, -w / 2, 0, w / 2, H, z, (g, W, Hp) => {
    paintSiding(g, 0, 0, W, Hp, p.body, kind === 'clap' ? 'clap' : 'plank');
    if (kind === 'log') for (let y = 0; y < Hp; y += 21) { g.fillStyle = 'rgba(255,250,240,0.5)'; g.fillRect(0, y, W, 2.5); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y + 2.5, W, 2); }
    paintDoor(g, W * 0.5 - 0.45 * PXM, Hp - 2.0 * PXM, 0.9 * PXM, 2.0 * PXM, p, { color: p.accent });
    const lit = [];
    for (const sx of [0.2, 0.8]) if (w > 4.4 || sx < 0.5) { const r = paintWindow(g, W * sx - 0.36 * PXM, Hp - 1.9 * PXM, 0.72 * PXM, 1.0 * PXM, p, { curtain: rng() < 0.6 }); if (rng() < 0.7) lit.push(r); }
    return lit;
  });
  stovepipe(S, F, w * 0.22, -d * 0.1, H + rise * 0.6, 1.1);
  if (o.porch) porch(S, F, w, z, 1.6, { roofY: 2.35, deck: 0.18, post: p.trim, roofCol: 0x7a6a5c });
  S.blocker(F, 0, 0, w / 2 + 0.1, d / 2 + 0.1, H + rise);
  return { w, d, h: H + rise };
}
// A white board church with a square tower and a spire over the door.
export function church(S, F, o = {}) {
  const w = 8, d = 15, H = 5, rise = 3.4, p = { body: 0xe9e6dc, trim: 0xf6f4ec, accent: 0x5a3a2a }, z = d / 2;
  shell(S, F, w, d, H, 'clap', p.body, { rise });
  gableRoof(S, F, w, d, H, rise, { surf: 'shingle', col: 0x5e5248, trim: p.trim });
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) {
    const G = Site.sub(F, sx * (w / 2 + 0.005), 1.3, z - 2.4 - i * 3.3, sx * Math.PI / 2);
    S.front(G, -0.7, -0.2, 0.7, 3.2, 0.03, (g, W, Hp) => { g.fillStyle = rgb(p.body); g.fillRect(0, 0, W, Hp); const r = paintWindow(g, 0.2 * PXM, 0.75 * PXM, 1.0 * PXM, 2.4 * PXM, p, { arch: true, curtain: false }); g.fillStyle = 'rgba(200,120,60,0.25)'; g.fillRect(r[0], r[1], r[2], r[3]); return [r]; });
  }
  const T = Site.sub(F, 0, 0, z + 1.3);                                                                        // the tower
  shell(S, T, 3.2, 3.2, 9.5, 'clap', p.body);
  S.front(T, -1.6, 0, 1.6, 4.2, 1.61, (g, W, Hp) => { paintSiding(g, 0, 0, W, Hp, p.body); paintDoor(g, W / 2 - 0.8 * PXM, Hp - 2.5 * PXM, 1.6 * PXM, 2.5 * PXM, p, { double: true, color: p.accent, transom: 0.5 * PXM }); });
  for (const [dx, dz, ry] of [[0, 1.61, 0], [1.61, 0, Math.PI / 2], [-1.61, 0, -Math.PI / 2], [0, -1.61, Math.PI]]) {   // louvred belfry openings
    const G = Site.sub(T, dx, 7.2, dz, ry);
    S.box(G, 0, 0.8, 0.03, 1.1, 1.7, 0.06, 0x3a3632);
    for (let k = 0; k < 6; k++) S.box(G, 0, 0.15 + k * 0.27, 0.07, 1.1, 0.07, 0.1, p.trim);
  }
  S.box(T, 0, 9.56, 0, 3.6, 0.14, 3.6, p.trim);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), r = 1.7; S.tri('shingle', T, [c * r - s * r, 9.62, -s * r - c * r], [c * r + s * r, 9.62, -s * r + c * r], [0, 15.4, 0], [[0, 0], [0.85, 0], [0.42, 1.5]], 0x5e5248); }
  S.box(T, 0, 15.9, 0, 0.07, 1.1, 0.07, 0xd8c88a); S.box(T, 0, 16.1, 0, 0.5, 0.07, 0.07, 0xd8c88a);          // the cross
  S.blocker(F, 0, 0, w / 2 + 0.1, d / 2 + 0.1, H + rise); S.blocker(T, 0, 0, 1.7, 1.7, 9.5);
}
// A livery stable or barn: tall, plank walls, big doors in the gable end, a hay door above.
export function barn(S, F, o = {}) {
  const w = o.w ?? 10, d = o.d ?? 14, H = 4.6, rise = w * 0.36, col = o.col ?? 0x8a4a38, z = d / 2;
  shell(S, F, w, d, H, 'plank', col, { rise, noFront: true });
  gableRoof(S, F, w, d, H, rise, { surf: 'tin', col: 0x8f8780, trim: 0xe6dfd0 });
  S.front(F, -w / 2, 0, w / 2, H + rise, z, (g, W, Hp) => {
    g.fillStyle = 'rgba(0,0,0,0)';
    paintSiding(g, 0, 0, W, Hp, col, 'plank');
    const dw = 3.6 * PXM, dh = 3.4 * PXM, x = W / 2 - dw / 2, y = Hp - dh;
    g.fillStyle = '#1c1814'; g.fillRect(x, y, dw, dh);                                                         // the open doorway, dark inside
    g.fillStyle = rgb(0xe6dfd0); g.fillRect(x - 6, y - 6, dw + 12, 6); g.fillRect(x - 6, y, 6, dh); g.fillRect(x + dw, y, 6, dh);
    for (const sx of [0, 1]) { const lx = sx ? x + dw + 8 : x - dw / 2 - 8; g.fillStyle = rgb(col, 0.82); g.fillRect(lx, y, dw / 2, dh); g.strokeStyle = rgb(0xe6dfd0); g.lineWidth = 4; g.strokeRect(lx + 3, y + 3, dw / 2 - 6, dh - 6); g.beginPath(); g.moveTo(lx + 3, y + 3); g.lineTo(lx + dw / 2 - 3, y + dh - 3); g.moveTo(lx + dw / 2 - 3, y + 3); g.lineTo(lx + 3, y + dh - 3); g.stroke(); }
    g.fillStyle = '#231d17'; g.fillRect(W / 2 - 0.6 * PXM, 0.9 * PXM, 1.2 * PXM, 1.3 * PXM);                   // the hay door
    g.strokeStyle = rgb(0xe6dfd0); g.lineWidth = 4; g.strokeRect(W / 2 - 0.6 * PXM, 0.9 * PXM, 1.2 * PXM, 1.3 * PXM);
    if (o.sign) paintSign(g, W * 0.18, y - 0.95 * PXM, W * 0.64, 0.7 * PXM, o.sign, 0xe9e0c8, 0x2a211a);
    // cut the corners of the picture off above the roof line (they are hidden behind the barge boards)
  });
  S.beam(F, [0, H + rise - 0.3, z + 0.1], [0, H + rise - 0.3, z + 1.3], 0.16, 0x5e452c);                       // the hay hoist beam
  S.blocker(F, 0, 0, w / 2 + 0.1, d / 2 + 0.1, H + rise);
}
// An open-sided shed: a roof on posts (a blacksmith's, a wagon shed, a shelter at a halt)
export function openShed(S, F, o = {}) {
  const w = o.w ?? 6, d = o.d ?? 4, H = o.h ?? 2.7, col = o.post ?? 0x6e553a;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(F, sx * (w / 2 - 0.1), H / 2, sz * (d / 2 - 0.1), 0.18, H, 0.18, col);
  S.box(F, 0, H - 0.1, d / 2 - 0.1, w, 0.18, 0.14, col); S.box(F, 0, H - 0.1, -d / 2 + 0.1, w, 0.18, 0.14, col);
  gableRoof(S, F, w, d, H, d * 0.22, { ridge: 'x', surf: o.surf || 'tin', col: o.roofCol ?? 0x8a8078, trim: col, over: 0.4 });
  if (o.back) S.wall('plank', F, -w / 2, -d / 2 + 0.02, w / 2, -d / 2 + 0.02, 0, H, o.back), S.wall('plank', F, w / 2, -d / 2, -w / 2, -d / 2, 0, H, o.back);
}

// ------------------------------------------------------------------ railroad buildings
// A railroad depot: a long low building with wide eaves on brackets, a bay window toward the track for the
// agent, and (centre: true) a two-storey cross gable in the middle. Its front (+z) faces the track.
// o = { len, d, pal, name, centre }
export function depot(S, F, o = {}) {
  const L = o.len ?? 26, d = o.d ?? 7.5, p = o.pal || { body: 0xd2a437, trim: 0x5a3a26, accent: 0x5a3a26 }, rng = mulberry32(o.seed ?? 5);
  const H = 3.7, rise = d * 0.3, z = d / 2, ov = 1.7;
  const wain = 1.05;                                                                                           // boarded dado below the sills, in the trim colour
  // long walls painted in bays: windows and doors
  const longWall = (G, len, mirror) => S.front(G, -len / 2, 0, len / 2, H, 0, (g, W, Hp) => {
    const lit = [];
    paintSiding(g, 0, 0, W, Hp, p.body);
    g.fillStyle = rgb(p.trim); g.fillRect(0, Hp - wain * PXM, W, wain * PXM);
    for (let x = 0; x < W; x += 9) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, Hp - wain * PXM, 1.5, wain * PXM); }
    g.fillStyle = rgb(p.trim); g.fillRect(0, 0, W, 0.2 * PXM); g.fillRect(0, Hp - wain * PXM - 5, W, 6);
    const n = Math.round(len / 2.6);
    for (let i = 0; i < n; i++) {
      const cx = W * (i + 0.5) / n, k = (i * 7 + (mirror ? 3 : 0)) % 5;
      if (k === 2) paintDoor(g, cx - 0.55 * PXM, Hp - 2.25 * PXM, 1.1 * PXM, 2.25 * PXM, p, { color: 0x6b4a36, transom: 0.34 * PXM, glass: true });
      else if (k === 4 && len > 9) { g.fillStyle = rgb(0x6b4a36); g.fillRect(cx - 1.0 * PXM, Hp - 2.5 * PXM, 2.0 * PXM, 2.5 * PXM); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2; g.strokeRect(cx - 1.0 * PXM + 3, Hp - 2.5 * PXM + 3, 2.0 * PXM - 6, 2.5 * PXM - 6); g.beginPath(); g.moveTo(cx - 1.0 * PXM + 3, Hp - 2.5 * PXM + 3); g.lineTo(cx + 1.0 * PXM - 3, Hp - 3); g.stroke(); }   // a freight door
      else { const r = paintWindow(g, cx - 0.5 * PXM, Hp - (wain + 1.75) * PXM, 1.0 * PXM, 1.7 * PXM, p, { curtain: false }); if (rng() < 0.75) lit.push(r); }
    }
    return lit;
  });
  longWall(Site.sub(F, 0, 0, z), L, false);
  longWall(Site.sub(F, 0, 0, -z, Math.PI), L, true);
  for (const sx of [-1, 1]) {                                                                                  // end walls
    const G = Site.sub(F, sx * L / 2, 0, 0, sx * Math.PI / 2);
    S.front(G, -z, 0, z, H, 0, (g, W, Hp) => { paintSiding(g, 0, 0, W, Hp, p.body); g.fillStyle = rgb(p.trim); g.fillRect(0, Hp - wain * PXM, W, wain * PXM); g.fillRect(0, 0, W, 0.2 * PXM); const r = paintWindow(g, W / 2 - 0.5 * PXM, Hp - (wain + 1.75) * PXM, 1.0 * PXM, 1.7 * PXM, p, { curtain: false }); return [r]; });
    S.gable('clap', G, -z, 0, z, 0, H, H + rise, p.body);
    if (o.name) {                                                                                              // the name board on each end
      S.front(G, -2.1, H + 0.15, 2.1, H + 0.85, 0.06, (g, W, Hp) => { g.fillStyle = rgb(0xf3ecd8); g.fillRect(0, 0, W, Hp); g.strokeStyle = rgb(0x2a211a); g.lineWidth = 4; g.strokeRect(3, 3, W - 6, Hp - 6); paintLetters(g, o.name, W / 2, Hp / 2 + 1, W - 24, Hp * 0.62, rgb(0x1e1812), 'rgba(0,0,0,0.1)'); });
    }
  }
  gableRoof(S, F, L, d, H, rise, { ridge: 'x', surf: 'shingle', col: 0x5f5448, over: ov, trim: p.trim });
  // brackets under the eaves, both long sides
  const nb = Math.round(L / 2.6);
  for (let i = 0; i <= nb; i++) for (const sz of [-1, 1]) { const x = -L / 2 + L * i / nb; S.beam(F, [x, H - 1.15, sz * (z + 0.02)], [x, H - 0.25, sz * (z + ov - 0.25)], 0.1, p.trim); S.box(F, x, H - 0.7, sz * (z + 0.06), 0.1, 1.0, 0.1, p.trim); }
  // the agent's bay window, toward the track
  const B = Site.sub(F, o.bayX ?? -L * 0.12, 0, z);
  S.front(B, -1.3, 0, 1.3, H, 1.0, (g, W, Hp) => { paintSiding(g, 0, 0, W, Hp, p.body); g.fillStyle = rgb(p.trim); g.fillRect(0, Hp - wain * PXM, W, wain * PXM); g.fillRect(0, 0, W, 0.2 * PXM); const l = []; for (const cx of [0.27, 0.73]) l.push(paintWindow(g, W * cx - 0.42 * PXM, Hp - (wain + 1.75) * PXM, 0.84 * PXM, 1.7 * PXM, p, { curtain: false })); return l; });
  for (const sx of [-1, 1]) { const G = Site.sub(B, sx * 1.3, 0, 0.5, sx * Math.PI / 2); S.front(G, -0.5, 0, 0.5, H, 0, (g, W, Hp) => { paintSiding(g, 0, 0, W, Hp, p.body); g.fillStyle = rgb(p.trim); g.fillRect(0, Hp - wain * PXM, W, wain * PXM); g.fillRect(0, 0, W, 0.2 * PXM); return [paintWindow(g, W / 2 - 0.3 * PXM, Hp - (wain + 1.75) * PXM, 0.6 * PXM, 1.7 * PXM, p, { curtain: false })]; }); }
  S.slab('shingle', B, [-1.45, H - 0.25, 1.2], [1.45, H - 0.25, 1.2], [1.45, H + 0.3, 0], [-1.45, H + 0.3, 0], 0x5f5448);
  // the two-storey cross gable in the middle (Durango's has one)
  if (o.centre) {
    const cw = 8.5, cd = d + 1.2, CH = 7.2, cr = cw * 0.34, C = Site.sub(F, o.centreX ?? L * 0.06, 0, 0);
    for (const sz of [-1, 1]) {
      const G = Site.sub(C, 0, 0, sz * cd / 2, sz > 0 ? 0 : Math.PI);
      S.front(G, -cw / 2, 0, cw / 2, CH, 0, (g, W, Hp) => {
        const lit = [];
        paintSiding(g, 0, 0, W, Hp, p.body);
        g.fillStyle = rgb(p.trim); g.fillRect(0, Hp - wain * PXM, W, wain * PXM); g.fillRect(0, Hp - 3.75 * PXM, W, 0.2 * PXM); g.fillRect(0, 0, W, 0.2 * PXM); g.fillRect(0, 0, 0.16 * PXM, Hp); g.fillRect(W - 0.16 * PXM, 0, 0.16 * PXM, Hp);
        for (const cx of [0.22, 0.5, 0.78]) { const r = paintWindow(g, W * cx - 0.5 * PXM, Hp - (3.75 + 2.45) * PXM, 1.0 * PXM, 1.8 * PXM, p, { curtain: false }); if (rng() < 0.7) lit.push(r); }
        for (const cx of [0.2, 0.8]) lit.push(paintWindow(g, W * cx - 0.5 * PXM, Hp - (wain + 1.75) * PXM, 1.0 * PXM, 1.7 * PXM, p, { curtain: false }));
        paintDoor(g, W / 2 - 0.85 * PXM, Hp - 2.4 * PXM, 1.7 * PXM, 2.4 * PXM, p, { double: true, glass: true, color: 0x6b4a36, transom: 0.4 * PXM });
        return lit;
      });
      S.gable('clap', G, -cw / 2, 0, cw / 2, 0, CH, CH + cr, p.body);
      S.front(G, -1.0, CH + 0.5, 1.0, CH + 1.9, 0.03, (g, W, Hp) => { g.fillStyle = rgb(p.body); g.fillRect(0, 0, W, Hp); return [paintWindow(g, 0.3 * PXM, 0.25 * PXM, 1.4 * PXM, 0.9 * PXM, p, { arch: true, curtain: false, bars: 1 })]; });   // attic window
    }
    S.wall('clap', C, cw / 2, cd / 2, cw / 2, -cd / 2, H, CH, p.body); S.wall('clap', C, -cw / 2, -cd / 2, -cw / 2, cd / 2, H, CH, p.body);
    gableRoof(S, C, cw, cd, CH, cr, { surf: 'shingle', col: 0x5f5448, over: 0.9, trim: p.trim });
    chimney(S, C, 2.2, -0.8, CH + cr * 0.4, 2.2);
  }
  chimney(S, F, L * 0.36, 0, H + rise * 0.7, 1.6); chimney(S, F, -L * 0.36, 0, H + rise * 0.7, 1.6);
  S.blocker(F, 0, 0, L / 2 + 0.1, d / 2 + 0.1, H + rise);
  return { len: L, d, h: H + rise };
}
// A wooden platform beside the track: a plank deck on low posts, an edge board.
export function platform(S, F, len, depth, o = {}) {
  const y = o.h ?? 0.32;
  S.box(F, 0, y / 2, 0, len, y, depth, 0xb5a488, 0, 'boards');
  S.box(F, 0, y - 0.05, depth / 2 + 0.03, len, 0.12, 0.08, 0x6e553a);
  S.walkable(F, 0, 0, len / 2, depth / 2, y);                 // you stand on the deck
}
// An engine house: stalls side by side, each with a tall doorway; board-and-batten on a stone footing, smoke jacks on the roof.
// o = { stalls, bay (m between stall centres), len, doors: 'open' }. Its front (+z) is the doors; stall k's centre is at x = (k - (n-1)/2) * bay
export function engineHouse(S, F, o = {}) {
  const n = o.stalls ?? 3, bay = o.bay ?? 5, L = o.len ?? 30, w = n * bay + 1.2, H = 6.2, rise = w * 0.2, col = o.col ?? 0x8a3f30, z = L / 2;
  // side and back walls
  S.wall('batten', F, w / 2, z, w / 2, -z, 0.9, H, col); S.wall('batten', F, -w / 2, -z, -w / 2, z, 0.9, H, col); S.wall('batten', F, w / 2, -z, -w / 2, -z, 0.9, H, col);
  S.wall('stone', F, w / 2, z, w / 2, -z, 0, 0.9, 0xffffff); S.wall('stone', F, -w / 2, -z, -w / 2, z, 0, 0.9, 0xffffff); S.wall('stone', F, w / 2, -z, -w / 2, -z, 0, 0.9, 0xffffff);
  S.gable('batten', F, w / 2, -z, -w / 2, -z, H, H + rise, col);
  // inside faces, so it is not see-through from within
  S.wall('plank', F, w / 2 - 0.2, -z + 0.2, w / 2 - 0.2, z, 0, H, 0x6a5f55); S.wall('plank', F, -w / 2 + 0.2, z, -w / 2 + 0.2, -z + 0.2, 0, H, 0x6a5f55); S.wall('plank', F, -w / 2 + 0.2, -z + 0.2, w / 2 - 0.2, -z + 0.2, 0, H, 0x6a5f55);
  // the front: piers between the doorways, a wall above them, the gable
  const dw = 3.7, dh = 5.0;
  for (let k = 0; k <= n; k++) { const x = (k - n / 2) * bay, pw = k === 0 || k === n ? (w - n * bay) / 2 + (bay - dw) / 2 : bay - dw, cx = k === 0 ? -w / 2 + pw / 2 : k === n ? w / 2 - pw / 2 : x; S.box(F, cx, dh / 2, z - 0.1, pw, dh, 0.3, col, 0, 'batten'); }
  S.wall('batten', F, -w / 2, z + 0.05, w / 2, z + 0.05, dh, H, col); S.gable('batten', F, -w / 2, z + 0.05, w / 2, z + 0.05, H, H + rise, col);
  S.wall('plank', F, w / 2, z - 0.25, -w / 2, z - 0.25, dh, H, 0x6a5f55);
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * bay;
    S.box(F, x, dh + 0.08, z + 0.08, dw + 0.5, 0.2, 0.2, 0xe6dfd0);                                            // lintel
    for (const sx of [-1, 1]) {                                                                                // the doors, swung open flat against the piers
      const G = Site.sub(F, x + sx * (dw / 2 + 0.02), 0, z + 0.06, sx * (Math.PI / 2 - 0.25));
      S.box(G, sx * -0.0, dh / 2, dw / 4, 0.08, dh - 0.1, dw / 2, hexMix(col, 0x000000, 0.15), 0, 'plank');
      S.beam(G, [0.06 * sx, 0.3, 0.1], [0.06 * sx, dh - 0.3, dw / 2 - 0.1], 0.09, 0xe6dfd0);
    }
    // a round window in the gable over the middle, small panes high in the wall over the others
    const G = Site.sub(F, x, dh + 0.25, z + 0.06);
    S.front(G, -0.75, 0, 0.75, 0.8, 0.02, (g, W, Hp) => { g.fillStyle = rgb(col); g.fillRect(0, 0, W, Hp); return [paintWindow(g, 0.2 * PXM, 0.12 * PXM, 1.1 * PXM, 0.55 * PXM, { trim: 0xe6dfd0 }, { curtain: false })]; });
    // a smoke jack over each stall
    S.tube(F, x, H + rise * 0.55, -z * 0.35, 0.45, 0.32, 1.7, 0x3a3835, 10, 'iron'); S.tube(F, x, H + rise * 0.55 + 1.7, -z * 0.35, 0.55, 0.05, 0.3, 0x3a3835, 10, 'iron');
  }
  gableRoof(S, F, w, L, H, rise, { surf: 'tin', col: 0x8d857c, over: 0.5, trim: 0xe6dfd0 });
  // a row of windows down each side
  for (let i = 0; i < Math.round(L / 5); i++) for (const sx of [-1, 1]) sideWindow(S, F, sx * (w / 2 + 0.005), 2.2, z - (i + 0.7) * L / (Math.round(L / 5) + 0.4), sx * Math.PI / 2, 1.2, 2.2, { body: col, trim: 0xe6dfd0 }, i % 2 === 0);
  // you can walk in through the doors: only the three solid walls block
  S.blocker(F, w / 2, 0, 0.25, L / 2, H); S.blocker(F, -w / 2, 0, 0.25, L / 2, H); S.blocker(F, 0, -z, w / 2, 0.25, H);
  return { w, len: L, h: H + rise };
}
// A water tank: a banded wooden tub on a timber frame, a low cone roof, a spout that swings down over the track (+z).
export function waterTank(S, F, o = {}) {
  const r = o.r ?? 2.9, legs = o.legs ?? 4.6, tub = o.tub ?? 4.2, wood = 0x7a4a34;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { S.box(F, sx * r * 0.62, legs / 2, sz * r * 0.62, 0.3, legs, 0.3, 0x5e452c); }
  for (const s of [-1, 1]) { S.beam(F, [-r * 0.62, 0.4, s * r * 0.62], [r * 0.62, legs - 0.4, s * r * 0.62], 0.16, 0x5e452c); S.beam(F, [s * r * 0.62, 0.4, r * 0.62], [s * r * 0.62, legs - 0.4, -r * 0.62], 0.16, 0x5e452c); }
  S.box(F, 0, legs + 0.12, 0, r * 2.1, 0.24, r * 2.1, 0x5e452c);
  S.tube(F, 0, legs + 0.24, 0, r, r * 0.96, tub, wood, 20, 'plank');
  for (let k = 0; k < 6; k++) S.tube(F, 0, legs + 0.5 + k * (tub - 0.6) / 5, 0, r + 0.02, r + 0.02 - 0.008 * k, 0.07, 0x2e2b28, 20, 'iron', false);
  S.tube(F, 0, legs + 0.24 + tub, 0, r * 1.08, 0.12, 1.3, 0x6a5a4c, 20, 'shingle');
  S.tube(F, 0, legs + 0.24 + tub + 1.3, 0, 0.1, 0.02, 0.45, 0x2e2b28, 6, 'iron');
  // the spout, hanging at a slant, with its counterweight chain
  S.beam(F, [0, legs + 0.9, r - 0.1], [0, legs - 0.9, r + 2.6], 0.34, 0x3a3835, 'iron');
  S.beam(F, [0, legs + 3.2, r - 0.05], [0, legs - 0.6, r + 2.3], 0.05, 0x2e2b28, 'iron');
  S.blocker(F, 0, 0, r * 0.75, r * 0.75, legs + tub);
}
// A timber buffer stop at the end of a track (the track runs toward +z and ends here)
export function bufferStop(S, F) {
  for (const sx of [-0.62, 0.62]) { S.box(F, sx, 0.55, 0, 0.26, 1.3, 0.26, 0x5e452c); S.beam(F, [sx, 1.05, 0], [sx, 0, 1.5], 0.2, 0x5e452c); }
  S.box(F, 0, 0.95, -0.16, 2.0, 0.34, 0.24, 0x6e553a);
  S.box(F, 0, 0.95, -0.3, 0.5, 0.2, 0.06, 0xb3261e);
}
// A small railroad building (yard office, section house, tool shed): board-and-batten, railroad colours.
export function railShed(S, F, o = {}) {
  const w = o.w ?? 5, d = o.d ?? 4, p = o.pal || { body: 0xd2a437, trim: 0x5a3a26, accent: 0x5a3a26 }, H = o.h ?? 2.7, rise = d * 0.28, z = d / 2;
  shell(S, F, w, d, H, 'batten', p.body, { rise, ridge: 'x', noFront: true });
  gableRoof(S, F, w, d, H, rise, { ridge: 'x', surf: 'shingle', col: 0x5f5448, trim: p.trim, over: 0.5 });
  S.front(F, -w / 2, 0, w / 2, H, z, (g, W, Hp) => {
    paintSiding(g, 0, 0, W, Hp, p.body, 'plank');
    g.fillStyle = rgb(p.trim); g.fillRect(0, 0, W, 0.14 * PXM);
    paintDoor(g, W * 0.3 - 0.45 * PXM, Hp - 2.05 * PXM, 0.9 * PXM, 2.05 * PXM, p, { color: p.trim });
    const lit = w > 3.4 ? [paintWindow(g, W * 0.72 - 0.4 * PXM, Hp - 1.95 * PXM, 0.8 * PXM, 1.05 * PXM, p, { curtain: false })] : [];
    if (o.sign) paintSign(g, W * 0.1, 0.2 * PXM, W * 0.8, 0.42 * PXM, o.sign, 0xf3ecd8, 0x1e1812);
    return lit;
  });
  if (o.pipe !== false) stovepipe(S, F, w * 0.25, 0, H + rise * 0.5, 1.0);
  S.blocker(F, 0, 0, w / 2 + 0.1, d / 2 + 0.1, H + rise);
}
// A freight house: plank walls, big sliding doors, a loading dock down the track side (+z) with goods on it.
export function freightHouse(S, F, o = {}) {
  const L = o.len ?? 18, d = o.d ?? 7, p = o.pal || { body: 0xd2a437, trim: 0x5a3a26, accent: 0x5a3a26 }, dock = 1.05, H = 4.0, rise = d * 0.28, z = d / 2, rng = mulberry32(o.seed ?? 9);
  S.box(F, 0, dock / 2, 0, L + 3, dock, d + 5.0, 0xa89678, 0, 'boards');                                       // the dock runs right round
  const G0 = Site.sub(F, 0, dock, 0);
  shell(S, G0, L, d, H, 'batten', p.body, { rise, ridge: 'x', noFront: true });
  gableRoof(S, G0, L, d, H, rise, { ridge: 'x', surf: 'tin', col: 0x8d857c, trim: p.trim, over: 2.3 });
  S.front(G0, -L / 2, 0, L / 2, H, z, (g, W, Hp) => {
    paintSiding(g, 0, 0, W, Hp, p.body, 'plank');
    g.fillStyle = rgb(p.trim); g.fillRect(0, 0, W, 0.16 * PXM);
    const n = Math.max(2, Math.round(L / 6));
    for (let i = 0; i < n; i++) { const cx = W * (i + 0.5) / n, dw = 2.4 * PXM, dh = 2.9 * PXM; g.fillStyle = i === 0 ? '#1f1a15' : rgb(0x6b4a36); g.fillRect(cx - dw / 2, Hp - dh, dw, dh); g.strokeStyle = rgb(p.trim); g.lineWidth = 5; g.strokeRect(cx - dw / 2, Hp - dh, dw, dh); if (i > 0) { g.lineWidth = 3; g.beginPath(); g.moveTo(cx - dw / 2, Hp - dh); g.lineTo(cx + dw / 2, Hp); g.moveTo(cx + dw / 2, Hp - dh); g.lineTo(cx - dw / 2, Hp); g.stroke(); } }
    if (o.sign) paintSign(g, W * 0.3, 0.26 * PXM, W * 0.4, 0.5 * PXM, o.sign, 0xf3ecd8, 0x1e1812);
  });
  for (let i = 0; i <= Math.round(L / 3); i++) { const x = -L / 2 - 1 + (L + 2) * i / Math.round(L / 3); S.beam(G0, [x, H - 1.3, z + 0.02], [x, H - 0.45, z + 2.0], 0.12, p.trim); }
  // goods waiting on the dock
  for (let i = 0; i < 9; i++) { const x = (rng() - 0.5) * (L + 1), zz = z + 0.7 + rng() * 1.5; if (rng() < 0.45) barrel(S, G0, x, zz); else { const s = 0.5 + rng() * 0.5; crate(S, G0, x, zz, s, 0, rng()); if (rng() < 0.4) crate(S, G0, x + 0.05, zz, s * 0.7, s, rng()); } }
  for (let i = 0; i < 5; i++) S.box(G0, -L / 2 + 1.2 + i * 0.5, 0.18 + (i % 2) * 0.3, z + 1.9, 0.75, 0.3, 0.45, 0xcdbf9a);   // sacks
  S.blocker(F, 0, 0, L / 2 + 0.1, d / 2 + 0.1, dock + H);
  return { dock };
}

// ------------------------------------------------------------------ the mine
// A headframe over a shaft: two tall legs and two back-stays of heavy timber, a big wheel on top, a cable down to the hoist house.
export function headframe(S, F, o = {}) {
  const H = o.h ?? 13, t = 0.42, wood = 0x6b5038;
  for (const sx of [-1.5, 1.5]) { S.beam(F, [sx, 0, 0.9], [sx * 0.75, H, 0], t, wood); S.beam(F, [sx, 0, -6.5], [sx * 0.75, H - 0.6, -0.3], t, wood); }
  for (let k = 1; k < 5; k++) { const y = H * k / 5, f = 1 - k / 5 * 0.25; S.beam(F, [-1.5 * f, y, 0.9 * (1 - k / 5)], [1.5 * f, y, 0.9 * (1 - k / 5)], 0.26, wood); if (k < 4) S.beam(F, [-1.5 * f, y, 0.9 * (1 - k / 5)], [1.5 * (1 - (k + 1) / 5 * 0.25), H * (k + 1) / 5, 0.9 * (1 - (k + 1) / 5)], 0.18, wood); }
  S.box(F, 0, H + 0.2, 0, 3.0, 0.3, 1.4, wood);
  // the sheave wheel: a rim of short pieces and spokes
  const R = 1.25, cy = H + 1.75;
  for (let i = 0; i < 16; i++) { const a0 = i / 16 * Math.PI * 2, a1 = (i + 1) / 16 * Math.PI * 2; S.beam(F, [0, cy + Math.sin(a0) * R, Math.cos(a0) * R], [0, cy + Math.sin(a1) * R, Math.cos(a1) * R], 0.12, 0x2e2b28, 'iron'); if (i % 2 === 0) S.beam(F, [0, cy, 0], [0, cy + Math.sin(a0) * R, Math.cos(a0) * R], 0.06, 0x2e2b28, 'iron'); }
  for (const sx of [-0.5, 0.5]) S.beam(F, [sx, H + 0.3, 0], [sx * 0.3, cy, 0], 0.2, wood);
  S.beam(F, [0, cy + R * 0.8, -R * 0.6], [0, 2.2, -13], 0.05, 0x2e2b28, 'iron');                               // cable to the hoist house
  S.beam(F, [0, cy, R], [0, 0.4, R], 0.05, 0x2e2b28, 'iron');                                                  // cable down the shaft
  S.box(F, 0, 0.5, 1.2, 3.6, 1.0, 2.6, 0x5e452c, 0, 'plank');                                                  // the shaft collar
  S.blocker(F, 0, 1.2, 1.8, 1.3, 2);
}
// A stamp mill built down a hillside in steps, each step with its own shed roof, rusty iron all over.
// The frame stands at the TOP step; the mill steps down toward +z. o = { steps, w, step: { d, drop } }
export function stampMill(S, F, o = {}) {
  const n = o.steps ?? 4, w = o.w ?? 16, sd = o.stepD ?? 7, drop = o.drop ?? 4.2, col = 0x9a8f84, rust = 0x8a5a3c;
  for (let k = 0; k < n; k++) {
    const G = Site.sub(F, 0, -drop * (k + 1), sd * (k + 0.5)), hWall = drop + 3.4 + (k === 0 ? 1.2 : 0), z = sd / 2;
    // walls of this step: the front wall is tall (down the hill), sides slope with the roof
    S.wall('tin', G, -w / 2, z, w / 2, z, 0, 3.4, k % 2 ? col : rust);
    S.wall('tin', G, w / 2, z, w / 2, -z, 0, hWall, k % 2 ? rust : col); S.wall('tin', G, -w / 2, -z, -w / 2, z, 0, hWall, k % 2 ? rust : col);
    if (k === 0) S.wall('tin', G, w / 2, -z, -w / 2, -z, 0, hWall + 1.6, col);
    S.slab('tin', G, [-w / 2 - 0.4, 3.3, z + 0.5], [w / 2 + 0.4, 3.3, z + 0.5], [w / 2 + 0.4, hWall + 1.4, -z - 0.2], [-w / 2 - 0.4, hWall + 1.4, -z - 0.2], k % 2 ? 0x9c7a5e : 0xa39a8e);
    for (let i = 0; i < 5; i++) { const x = -w / 2 + w * (i + 0.5) / 5; S.front(Site.sub(G, x, 1.3, z), -0.7, 0, 0.7, 1.5, 0.02, (g, W, Hp) => { g.fillStyle = rgb(k % 2 ? col : rust, 0.8); g.fillRect(0, 0, W, Hp); const r = [0.1 * PXM, 0.1 * PXM, 1.2 * PXM, 1.3 * PXM]; g.fillStyle = '#26303a'; g.fillRect(...r); g.fillStyle = rgb(0x3d3833); for (let a = 1; a < 4; a++) g.fillRect(r[0] + r[2] * a / 4 - 1.5, r[1], 3, r[3]); for (let a = 1; a < 3; a++) g.fillRect(r[0], r[1] + r[3] * a / 3 - 1.5, r[2], 3); return (i + k) % 3 === 0 ? [r] : []; }); }
    S.blocker(G, 0, 0, w / 2, sd / 2, 3.4);
  }
  // the ore bin at the top, a tall stack, and a dump of grey tailings spilling out below
  S.tube(F, w * 0.3, -drop, sd * 0.4, 0.5, 0.42, drop + 10, 0x4a4541, 12, 'iron'); S.tube(F, w * 0.3, 9, sd * 0.4, 0.5, 0.5, 0.25, 0x2e2b28, 12, 'iron', false);
  for (let i = 0; i < 4; i++) S.beam(F, [w * 0.3, 2 + i * 1.5, sd * 0.4], [w * 0.3 + (i % 2 ? 2.4 : -2.4), 0.5, sd * 0.4 + (i < 2 ? 2.4 : -2.4)], 0.03, 0x2e2b28, 'iron');
}
// An ore bin (tipple): a timber box on stilts with chutes down one side (+z), to load cars or wagons standing below.
export function oreBin(S, F, o = {}) {
  const w = o.w ?? 7, d = 4.2, legs = o.legs ?? 4.2, hb = 3.4, wood = 0x6b5038;
  for (let i = 0; i <= 3; i++) for (const sz of [-1, 1]) { const x = -w / 2 + w * i / 3; S.box(F, x, legs / 2, sz * d / 2, 0.3, legs, 0.3, wood); if (i < 3) S.beam(F, [x, 0.3, sz * d / 2], [x + w / 3, legs - 0.3, sz * d / 2], 0.14, wood); }
  S.box(F, 0, legs + hb / 2, 0, w + 0.3, hb, d + 0.3, 0x7a5c40, 0, 'plank');
  for (let i = 0; i <= 3; i++) S.box(F, -w / 2 + w * i / 3, legs + hb / 2, d / 2 + 0.2, 0.2, hb + 0.3, 0.14, wood);
  for (let i = 0; i < 3; i++) { const x = -w / 2 + w * (i + 0.5) / 3; S.beam(F, [x, legs + 0.5, d / 2], [x, legs - 1.3, d / 2 + 2.0], 0.7, 0x4a4541, 'iron'); }   // chutes
  S.slab('tin', F, [-w / 2 - 0.5, legs + hb + 0.1, d / 2 + 0.6], [w / 2 + 0.5, legs + hb + 0.1, d / 2 + 0.6], [w / 2 + 0.5, legs + hb + 1.3, -d / 2 - 0.4], [-w / 2 - 0.5, legs + hb + 1.3, -d / 2 - 0.4], 0x9c7a5e);
  // heaped ore showing over the top
  S.tube(F, 0, legs + hb, 0, w * 0.34, 0.2, 0.9, 0x6f6a62, 8, 'rock');
}
// A timbered mine portal: posts, a cap, lagging boards round a dark opening, a sign over it. The tunnel runs back toward -z.
export function minePortal(S, F, o = {}) {
  const w = o.w ?? 3.2, h = o.h ?? 2.9, wood = 0x6b5038;
  for (const sx of [-1, 1]) { S.beam(F, [sx * (w / 2 + 0.35), 0, 0], [sx * (w / 2 + 0.1), h + 0.1, 0], 0.36, wood); S.beam(F, [sx * (w / 2 + 0.35), 0, -1.4], [sx * (w / 2 + 0.1), h + 0.1, -1.4], 0.36, wood); }
  S.box(F, 0, h + 0.28, 0, w + 1.3, 0.38, 0.4, wood); S.box(F, 0, h + 0.28, -1.4, w + 1.3, 0.38, 0.4, wood);
  for (let k = 0; k < 7; k++) S.box(F, -w / 2 - 0.3 + (w + 0.6) * k / 6, h + 0.52, -0.7, 0.34, 0.1, 1.9, 0x7a5c40);                          // lagging over the top
  if (o.dark !== false) S.quad('paint', F, [-w / 2 - 0.2, 0, -1.5], [w / 2 + 0.2, 0, -1.5], [w / 2, h, -1.5], [-w / 2, h, -1.5], [0, 0, 1, 1], 0x0c0a08);
  if (o.sign) S.front(F, -1.5, h + 0.6, 1.5, h + 1.25, 0.12, (g, W, Hp) => { g.fillStyle = rgb(0xd9cdb0); g.fillRect(0, 0, W, Hp); g.strokeStyle = rgb(0x2a211a); g.lineWidth = 4; g.strokeRect(3, 3, W - 6, Hp - 6); paintLetters(g, o.sign, W / 2, Hp / 2 + 1, W - 20, Hp * 0.6, rgb(0x2a211a), 'rgba(0,0,0,0.1)'); });
}
// A heap of broken rock (a mine dump, tailings): a low rough cone.
export function rockPile(S, F, r, h, col = 0x8a857c, seed = 1) {
  const rng = mulberry32(seed), n = 11, ring = [], top = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = r * (0.8 + rng() * 0.35), r2 = r * (0.22 + rng() * 0.2); ring.push([Math.cos(a) * rr, -0.3, -Math.sin(a) * rr]); top.push([Math.cos(a) * r2, h * (0.75 + rng() * 0.3), -Math.sin(a) * r2]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; S.quad('rock', F, ring[i], ring[j], top[j], top[i], [i * 0.7, 0, (i + 1) * 0.7, 1.2], col); S.tri('rock', F, [0, h, 0], top[i], top[j], [[0.5, 1], [0, 0], [1, 0]], col); }
}
// A tower of the aerial tramway that brings ore down from mines high up: an A of timber with a cross arm.
export function tramTower(S, F, h = 9) {
  const wood = 0x6b5038;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.beam(F, [sx * 1.6, 0, sz * 1.1], [sx * 0.35, h, sz * 0.2], 0.26, wood);
  for (const k of [0.35, 0.68]) { const f = 1 - k; S.beam(F, [-1.6 * f - 0.35 * k, h * k, 1.1 * f], [1.6 * f + 0.35 * k, h * k, 1.1 * f], 0.16, wood); S.beam(F, [-1.6 * f - 0.35 * k, h * k, -1.1 * f], [1.6 * f + 0.35 * k, h * k, -1.1 * f], 0.16, wood); }
  S.box(F, 0, h + 0.1, 0, 3.6, 0.3, 0.5, wood);
}
// one bucket hanging from the tramway cable at a point
export function tramBucket(S, F, x, y, z) { S.box(F, x, y - 0.5, z, 0.05, 1.0, 0.05, 0x2e2b28, 0, 'iron'); S.tube(F, x, y - 1.75, z, 0.32, 0.45, 0.8, 0x4a4541, 8, 'iron'); }

// ------------------------------------------------------------------ small things
// A freight wagon: a box on four spoked wheels, a tongue. kind: 'ore' (high sides, loaded) | 'flat'
export function wagon(S, F, kind = 'ore') {
  const wood = 0x7a5c40;
  S.box(F, 0, 1.0, 0, 1.5, 0.12, 3.2, wood, 0, 'plank');
  if (kind === 'ore') { for (const sx of [-1, 1]) S.box(F, sx * 0.72, 1.4, 0, 0.07, 0.75, 3.2, wood, 0, 'plank'); for (const sz of [-1, 1]) S.box(F, 0, 1.4, sz * 1.57, 1.5, 0.75, 0.07, wood, 0, 'plank'); S.tube(F, 0, 1.5, 0, 0.65, 0.2, 0.5, 0x6f6a62, 7, 'rock'); }
  for (const sz of [-1.05, 1.05]) for (const sx of [-0.88, 0.88]) {
    const R = sz < 0 ? 0.62 : 0.5;
    for (let i = 0; i < 12; i++) { const a0 = i / 12 * Math.PI * 2, a1 = (i + 1) / 12 * Math.PI * 2; S.beam(F, [sx, R + Math.sin(a0) * R, sz + Math.cos(a0) * R], [sx, R + Math.sin(a1) * R, sz + Math.cos(a1) * R], 0.08, 0x3a2f26); if (i % 2 === 0) S.beam(F, [sx, R, sz], [sx, R + Math.sin(a0) * R, sz + Math.cos(a0) * R], 0.045, 0x8a6a48); }
  }
  S.beam(F, [0, 0.7, 1.6], [0, 0.55, 4.2], 0.09, wood);
}
// a stack of sawn timber, mine props, or firewood
export function lumber(S, F, len = 4, w = 1.4, h = 0.9, col = 0xb89a6a) { for (let k = 0; k < Math.round(h / 0.16); k++) S.box(F, (k % 2) * 0.05, 0.1 + k * 0.16, 0, w, 0.13, len - (k % 3) * 0.15, col, 0, 'boards'); }
// a row of fence: posts and two rails, from (x0, z0) to (x1, z1) in the frame
export function fence(S, F, x0, z0, x1, z1, col = 0x7a6a56) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.4));
  for (let i = 0; i <= n; i++) S.box(F, x0 + (x1 - x0) * i / n, 0.6, z0 + (z1 - z0) * i / n, 0.12, 1.2, 0.12, col);
  for (const y of [0.45, 0.95]) S.beam(F, [x0, y, z0], [x1, y, z1], 0.08, col);
}
// a flat piece of ground in a repeating surface (a dirt street, a yard): corners in the frame, a little above the land
export function ground(S, F, x0, z0, x1, z1, surf = 'dirt', col = 0xb8a88a, y = 0.03) { S.quad(surf, F, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [x0 / TILE, z0 / TILE, x1 / TILE, z1 / TILE], col, true); }
// A false-front store you can walk into (gfx/oldwest.js's `store` is a shut front with a blocker over all of it).
// The front has a real doorway with its two doors folded back inside, painted show windows each side, the sign
// board and cornice; inside: a board floor, plank walls with a dark wainscot, a plank ceiling with hanging lamps.
// Inside surfaces use the 'in:' kinds, lit from within. F: the middle of the floor plan at the ground, +z the front.
// o = { w, d, h (room height), floors (1 or 2: how tall the false front is), sign, sub, pal, seed, door, roof }
// Returns { FL (floor top), H (ceiling), door, inner: { x0, x1, z0, z1 } } in the frame.
export function walkInStore(S, F, o = {}) {
  const w = o.w ?? 10, d = o.d ?? 14, h = o.h ?? 4.0, floors = o.floors ?? 1, p = o.pal || PALETTES[0], rng = mulberry32(o.seed ?? 7);
  const x = w / 2, z = d / 2, T = 0.15, FL = 0.3, H = FL + h, rise = w * 0.22, door = o.door ?? 2.4, doorH = 2.75;
  addrAt(F, d, 'shop', o.sign || 'Shop');
  const Hf = Math.max(H + rise + 0.7, floors > 1 ? FL + 6.9 : 0), fw = w + 0.24, WOOD = 0xc9ae86, DARK = 0x6e4f34;
  // the floor and the stone under the porch
  S.box(F, 0, FL / 2, 0, w, FL, d, 0x8a7a62);
  S.slab('in:boards', F, [-x + T, FL + 0.004, z - T], [x - T, FL + 0.004, z - T], [x - T, FL + 0.004, -z + T], [-x + T, FL + 0.004, -z + T], 0xb59a72);
  S.box(F, 0, -0.75, z + 1.4, w + 0.74, 1.5, 2.7, 0xffffff, 0, 'stone');
  // outside walls and the back gable
  S.wall('clap', F, x, z, x, -z, 0, H, p.body); S.wall('clap', F, x, -z, -x, -z, 0, H, p.body); S.wall('clap', F, -x, -z, -x, z, 0, H, p.body);
  S.gable('clap', F, x, -z, -x, -z, H, H + rise, p.body);
  gableRoof(S, F, w, d, H, rise, { surf: o.roof || (rng() < 0.5 ? 'shingle' : 'tin'), col: rng() < 0.5 ? 0x6e5c4c : 0x8c7a6a, over: 0.3, overFront: -0.1 });
  // inside walls, a dark wainscot round the room, the ceiling
  const zi = z - T, xi = x - T;
  S.wall('in:plank', F, xi, -zi, xi, zi, FL, H, WOOD); S.wall('in:plank', F, -xi, -zi, xi, -zi, FL, H, WOOD); S.wall('in:plank', F, -xi, zi, -xi, -zi, FL, H, WOOD);
  S.wall('in:plank', F, xi, zi, door / 2, zi, FL, H, WOOD); S.wall('in:plank', F, -door / 2, zi, -xi, zi, FL, H, WOOD); S.wall('in:plank', F, door / 2, zi, -door / 2, zi, FL + doorH, H, WOOD);
  for (const [cx, cz, ww, dd] of [[xi - 0.02, 0, 0.04, zi * 2], [-xi + 0.02, 0, 0.04, zi * 2], [0, -zi + 0.02, xi * 2, 0.04], [(xi + door / 2) / 2, zi - 0.02, xi - door / 2, 0.04], [-(xi + door / 2) / 2, zi - 0.02, xi - door / 2, 0.04]]) {
    S.box(F, cx, FL + 0.5, cz, ww, 1.0, dd, DARK, 0, 'in:paint'); S.box(F, cx, FL + 1.03, cz, ww + (ww > 0.1 ? 0 : 0.04), 0.06, dd + (dd > 0.1 ? 0 : 0.04), 0x4e3826, 0, 'in:paint');
  }
  S.quad('in:plank', F, [-xi, H - 0.04, -zi], [xi, H - 0.04, -zi], [xi, H - 0.04, zi], [-xi, H - 0.04, zi], [0, 0, w / 4, d / 4], 0xb8a07a);
  for (let k = 1; k < Math.round(d / 2.4); k++) S.box(F, 0, H - 0.14, -zi + k * 2.4, xi * 2, 0.2, 0.16, DARK, 0, 'in:paint');      // ceiling beams
  // hanging lamps
  for (let k = 0; k < Math.max(2, Math.round(d / 5)); k++) for (const sx of w > 9 ? [-w / 4, w / 4] : [0]) {
    const lz = -zi + (k + 0.5) * (zi * 2) / Math.max(2, Math.round(d / 5));
    S.box(F, sx, H - 0.55, lz, 0.02, 0.7, 0.02, 0x2e2b28, 0, 'in:paint');
    S.tube(F, sx, H - 1.05, lz, 0.32, 0.08, 0.2, 0x2f4f3a, 12, 'in:paint'); S.tube(F, sx, H - 1.2, lz, 0.09, 0.09, 0.16, 0xf6e7b8, 8, 'in:paint');
    S.lamp(F, sx, H - 1.1, lz);
  }
  // the doorway: jambs and head through the wall's thickness, the two doors folded back against the inside
  for (const sx of [-1, 1]) {
    S.box(F, sx * (door / 2 + 0.06), FL + doorH / 2, z - T / 2 + 0.03, 0.12, doorH, T + 0.2, p.trim);
    S.box(F, sx * (door / 2 + 0.62), FL + (doorH - 0.1) / 2 + 0.02, zi - 0.05, door / 2, doorH - 0.1, 0.05, p.accent, 0, 'in:paint');
    S.box(F, sx * (door / 2 + 0.62), FL + doorH * 0.62, zi - 0.08, door / 2 - 0.3, doorH * 0.42, 0.02, 0x2a3640, 0, 'in:paint');
  }
  S.box(F, 0, FL + doorH + 0.06, z - T / 2 + 0.03, door + 0.24, 0.12, T + 0.2, p.trim);
  S.box(F, 0, FL - 0.02, z + 0.02, door, 0.04, T + 0.2, 0x8a7458, 0, 'boards');                                     // the sill
  // the false front: painted once as a whole, laid on in three pieces round the doorway
  const yG = Hf - doorH - FL;                                                                                      // (pixels from its top to the shop floor's line, as metres)
  const paint = (g, W, Hp) => {
    const lit = [];
    paintSiding(g, 0, 0, W, Hp, p.body);
    const corn = 0.62 * PXM; paintCornice(g, 0, 0, W, corn, p);
    const sy = corn + 0.2 * PXM, sh = 0.85 * PXM;
    if (o.sign) paintSign(g, W * 0.06, sy, W * 0.88, sh, o.sign, o.signBg ?? p.accent, o.signFg ?? 0xf3e9cf, p.trim);
    if (o.sub) paintLetters(g, o.sub, W / 2, sy + sh + 0.26 * PXM, W * 0.84, 0.28 * PXM, rgb(p.accent));
    if (floors > 1) { const n = w > 9 ? 4 : 3, ww = 0.95 * PXM, wh = 1.6 * PXM, wy = sy + sh + 0.6 * PXM; for (let i = 0; i < n; i++) { if (Math.abs(W * (i + 0.5) / n - W / 2) < door * PXM * 0.5) continue; const r = paintWindow(g, W * (i + 0.5) / n - ww / 2, wy, ww, wh, p); if (rng() < 0.7) lit.push(r); } }
    const yS = Hp - (doorH + FL) * PXM;                                                                            // the shop front band
    g.fillStyle = rgb(p.trim); g.fillRect(0, yS - 0.24 * PXM, W, 0.2 * PXM);
    const dw = (door + 0.3) * PXM, x0 = 0.3 * PXM, wl = (W - dw) / 2 - x0 - 0.12 * PXM, top = yS + 0.12 * PXM, bh = 0.66 * PXM, wh = Hp - top - bh - FL * PXM;
    for (const sx of [0, 1]) {
      const wx = sx ? W - x0 - wl : x0;
      g.fillStyle = rgb(p.trim); g.fillRect(wx - 5, top - 5, wl + 10, wh + bh + 8);
      const gr = g.createLinearGradient(wx, top, wx + wl, top + wh); gr.addColorStop(0, '#34434e'); gr.addColorStop(0.5, '#506272'); gr.addColorStop(1, '#232e36');
      g.fillStyle = gr; g.fillRect(wx, top, wl, wh);
      for (let k = 0; k < 7; k++) { const t = rng(); g.fillStyle = t < 0.33 ? 'rgba(200,160,90,0.55)' : t < 0.66 ? 'rgba(150,60,50,0.5)' : 'rgba(210,200,170,0.5)'; g.fillRect(wx + 6 + rng() * (wl - 30), top + wh - 8 - rng() * wh * 0.45, 8 + rng() * 22, 8 + rng() * wh * 0.3); }
      g.fillStyle = 'rgba(215,228,236,0.16)'; g.beginPath(); g.moveTo(wx + wl * 0.5, top); g.lineTo(wx + wl * 0.72, top); g.lineTo(wx + wl * 0.3, top + wh); g.lineTo(wx + wl * 0.08, top + wh); g.fill();
      g.fillStyle = rgb(p.trim); g.fillRect(wx + wl / 2 - 1.5, top, 3, wh);
      g.fillStyle = rgb(p.accent); g.fillRect(wx, top + wh + 4, wl, bh - 4);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; g.strokeRect(wx + 6, top + wh + 9, wl - 12, bh - 14);
      lit.push([wx, top, wl, wh]);
    }
    if (o.open !== false) paintLetters(g, 'OPEN', W / 2, yS - 0.5 * PXM, door * PXM * 0.8, 0.3 * PXM, rgb(0xf3e9cf));
    return lit;
  };
  const zF = z + 0.1, key = 'walkin|' + (o.sign || '') + '|' + w + '|' + Hf + '|' + p.body + '|' + (o.seed ?? 7);
  const piece = (x0, y0, x1, y1) => S.front(F, x0, y0, x1, y1, zF, (g, W, Hp) => {
    g.save(); g.translate(-(x0 + fw / 2) * PXM, -(Hf - y1) * PXM);
    const lit = paint(g, fw * PXM, Hf * PXM); g.restore();
    return lit.map(([lx, ly, lw, lh]) => [lx - (x0 + fw / 2) * PXM, ly - (Hf - y1) * PXM, lw, lh]).filter(([lx, ly, lw, lh]) => lx >= 0 && ly >= 0 && lx + lw <= (x1 - x0) * PXM + 1 && ly + lh <= (y1 - y0) * PXM + 1);
  }, FRONT_SCALE, key + '|' + x0.toFixed(2) + '|' + y0.toFixed(2));
  piece(-fw / 2, 0, -door / 2, Hf); piece(door / 2, 0, fw / 2, Hf); piece(-door / 2, FL + doorH, door / 2, Hf);
  void yG;
  S.wall('plank', F, x + 0.12, z - 0.02, -x - 0.12, z - 0.02, H - 0.2, Hf, 0x8a7a66);                                 // its back, above the roof
  for (const sx of [-1, 1]) S.wall('plank', F, sx * (x + 0.12), sx > 0 ? z + 0.1 : z - 0.02, sx * (x + 0.12), sx > 0 ? z - 0.02 : z + 0.1, 0, Hf, hexMix(p.body, 0x000000, 0.12));
  S.box(F, 0, Hf + 0.05, z + 0.06, w + 0.5, 0.12, 0.34, p.trim);
  if (o.top === 'step') { S.box(F, 0, Hf + 0.42, z + 0.05, w * 0.5, 0.72, 0.2, p.body); S.box(F, 0, Hf + 0.83, z + 0.06, w * 0.5 + 0.3, 0.1, 0.3, p.trim); }
  // side windows, a chimney, the porch
  const nSide = Math.max(1, Math.round(d / 4.5));
  for (let i = 0; i < nSide; i++) for (const sx of [-1, 1]) if ((i + (sx > 0 ? 1 : 0)) % 2 === 0) sideWindow(S, F, sx * (x + 0.005), 1.1, z - (i + 0.75) * d / (nSide + 0.5), sx * Math.PI / 2, 0.85, 1.6, p, true);
  chimney(S, F, x * 0.5, -z * 0.5, H + rise * 0.45, 1.6);
  porch(S, F, w + 0.6, z + 0.1, 2.5, { roofY: Math.min(3.6, FL + doorH + 0.75), roofCol: 0x75614f, post: p.trim, gap: door / 2 + 0.3 });
  // what is solid: the walls (with the doorway open), and what you stand on: the floor and the porch
  const seg = (w - door) / 2;
  S.blocker(F, 0, -z + T / 2, x, T / 2 + 0.05, Hf); for (const sx of [-1, 1]) S.blocker(F, sx * (x - T / 2), 0, T / 2 + 0.05, z, Hf);
  for (const sx of [-1, 1]) S.blocker(F, sx * (door / 2 + seg / 2), z - T / 2 + 0.03, seg / 2, T / 2 + 0.12, Hf);
  S.walkable(F, 0, 0, x, z, FL);
  S.walkable(F, 0, z + 0.1 + 1.25, (w + 0.6) / 2, 1.25, 0.22);
  return { FL, H, door, inner: { x0: -xi, x1: xi, z0: -zi, z1: zi } };
}

export { barrel, crate, bench, hitchRail, porch, chimney, stovepipe, gableRoof, shell, sideWindow, paintSign, paintLetters, paintSiding, paintWindow, paintDoor, rgb, PXM, tileTex };
