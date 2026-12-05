// gfx/shopart.js — pictures drawn for the Shop Street stores (shopmore.js, shopstreet.js): the Formula 1 logo, the
// prints on the tees, the big wall graphics. All drawn on canvases, cached by their options.
//
//   f1LogoCanvas({ color, bg, words, w, h })    the F1 logo (the red speed "F" and the "1"), optionally "FORMULA 1" under it
//   teeCanvas({ base, title, sub, ink, accent, logo })   a tee's chest print (512 x 320, as storeplay.js's shirt prints)
//   canvasTex(key, draw)                         a cached sRGB CanvasTexture
import * as THREE from 'three';

const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
const texCache = new Map();
export function canvasTex(key, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const t = new THREE.CanvasTexture(draw()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t;
}

// The F1 logo, drawn in a box of height H at (x, y) (its top-left): a heavy italic "F" whose top arm runs out right
// and rounds down, a lower arm, and a separate slanted "1". Everything leans by the same slant.
export function drawF1Logo(g, x, y, H, color = '#e10600') {
  const k = 0.42, u = H / 330;                                       // slant, and the unit (the logo is 330 units tall)
  const P = (px, py) => [x + (px + (330 - py) * k) * u, y + py * u];
  const poly = (pts) => { g.beginPath(); pts.forEach(([px, py], i) => { const [X, Y] = P(px, py); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.fill(); };
  g.fillStyle = color;
  // the F's top arm: out to the right, its far end rounded down into a tail that runs back under itself
  g.beginPath();
  { const pts = [[0, 0], [470, 0]]; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI / 2; pts.push([470 + Math.cos(a) * 110, 110 + Math.sin(a) * 110]); }
    pts.push([580, 330], [470, 330], [470, 130], [455, 105], [120, 105], [0, 105]);
    pts.forEach(([px, py], i) => { const [X, Y] = P(px, py); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); }
  g.closePath(); g.fill();
  // the F's stem and lower arm, one piece
  poly([[0, 135], [360, 135], [360, 235], [110, 235], [110, 330], [0, 330]]);
  // the "1": a slanted bar to the right with a gap
  poly([[630, 0], [740, 0], [740, 330], [630, 330]]);
  return (740 + 330 * k) * u;                                        // how wide it came out
}
export function f1LogoCanvas({ color = '#e10600', bg = null, words = false, w = 1024, h = 512, ink = '#ffffff' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  const H = h * (words ? 0.52 : 0.7), wid = (740 + 330 * 0.42) * H / 330;
  drawF1Logo(g, (w - wid) / 2, h * (words ? 0.1 : 0.15), H, color);
  if (words) { g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 900 ${Math.round(h * 0.17)}px "Segoe UI", Verdana, sans-serif`; g.fillText(typeof words === 'string' ? words : 'FORMULA 1', w / 2, h * 0.82); }
  return c;
}

// A tee's chest print, the same 512 x 320 as storeplay.js's, so it fits the curved chest patch when worn.
export function teeCanvas({ base = 0x17181b, title = '', sub = '', ink, accent = null, logo = false, logoColor = '#e10600', star = false }) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const g = cv.getContext('2d');
  const lum = (((base >> 16) & 255) * 0.299 + ((base >> 8) & 255) * 0.587 + (base & 255) * 0.114) / 255;
  const fg = ink || (lum > 0.6 ? '#17181b' : '#ffffff');
  g.fillStyle = hex(base); g.fillRect(0, 0, 512, 320);
  if (accent != null) { g.fillStyle = hex(accent); g.fillRect(0, 232, 512, 18); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let top = 40;
  if (logo) { const H = title ? 120 : 170, wid = (740 + 330 * 0.42) * H / 330; drawF1Logo(g, 256 - wid / 2, title ? 24 : 50, H, logoColor); top = title ? 160 : 250; }
  if (star) {                                                       // a Texas star
    g.fillStyle = fg; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 26 : 62, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(256 + Math.cos(a) * r, 78 + Math.sin(a) * r); }
    g.closePath(); g.fill(); top = 160;
  }
  if (title) {
    g.fillStyle = fg; let fs = logo || star ? 64 : 96; g.font = `900 ${fs}px "Segoe UI", Verdana, sans-serif`;
    const words = title.toUpperCase();
    while (g.measureText(words).width > 480 && fs > 28) { fs -= 4; g.font = `900 ${fs}px "Segoe UI", Verdana, sans-serif`; }
    g.fillText(words, 256, logo || star ? top + 20 : 120);
  }
  if (sub) { g.fillStyle = fg; g.font = 'bold 28px "Segoe UI", Verdana, sans-serif'; g.fillText(sub.toUpperCase(), 256, 286); }
  return cv;
}
