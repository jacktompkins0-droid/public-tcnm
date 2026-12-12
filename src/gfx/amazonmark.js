// gfx/amazonmark.js — the River Shop name with its smile arrow, drawn on a canvas (vans, trailers, the buildings' signs).
//
//   drawAmazonMark(g, cx, cy, w, { color, smile, prime })   cx, cy: the middle of the word; w: how wide the word is
//   amazonSignTexture({ text, sub, bg, fg, w, h })          a whole sign (cached): the mark, and a line under it
import * as THREE from 'three';

export const AMZ = { navy: '#232f3e', ink: '#131921', orange: '#ff9900', blue: '#00a8e1', prime: '#1399ff' };

export function drawAmazonMark(g, cx, cy, w, { color = AMZ.ink, smile = AMZ.orange, prime = false } = {}) {
  g.save();
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let size = w * 0.3; const font = () => `700 ${size}px "Arial Rounded MT Bold", "Helvetica Neue", Arial, sans-serif`; g.font = font();
  while (g.measureText('amazon').width > w && size > 8) { size *= 0.95; g.font = font(); }
  const tw = g.measureText('amazon').width, base = cy + size * 0.2;
  g.fillStyle = color; g.fillText('amazon', cx, base);
  // the smile: from under the "a" to under the "z", turning up into an arrow head
  const x0 = cx - tw * 0.43, x1 = cx + tw * 0.2, y0 = base + size * 0.12, dip = size * 0.3;
  g.strokeStyle = smile; g.lineCap = 'round'; g.lineWidth = size * 0.11;
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, y0 + dip * 1.35, x1, y0 + dip * 0.15); g.stroke();
  const ah = size * 0.17;
  g.fillStyle = smile; g.beginPath(); g.moveTo(x1 + ah * 0.9, y0 - ah * 0.35); g.lineTo(x1 - ah * 0.55, y0 - ah * 0.2); g.lineTo(x1 + ah * 0.2, y0 + ah * 0.95); g.closePath(); g.fill();
  if (prime) { g.fillStyle = AMZ.prime; g.font = `italic 700 ${size * 0.62}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'left'; g.fillText('prime', cx + tw * 0.52, base - size * 0.02); }
  g.restore();
}

const _tex = new Map();
export function amazonSignTexture({ text = '', sub = '', bg = '#ffffff', fg = AMZ.ink, w = 1024, h = 256, prime = false } = {}) {
  const key = [text, sub, bg, fg, w, h, prime].join('|');
  if (_tex.has(key)) return _tex.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const markW = (text || sub) ? w * 0.42 : w * 0.8;
  drawAmazonMark(g, (text || sub) ? w * 0.27 : w * (prime ? 0.42 : 0.5), h * 0.5, markW, { color: fg, prime });
  if (text) { g.fillStyle = fg; g.textAlign = 'left'; g.textBaseline = 'middle'; let s = h * 0.36; g.font = `800 ${s}px "Helvetica Neue", Arial, sans-serif`; while (g.measureText(text).width > w * 0.46 && s > 10) { s *= 0.94; g.font = `800 ${s}px "Helvetica Neue", Arial, sans-serif`; } g.fillText(text, w * 0.52, sub ? h * 0.4 : h * 0.5); }
  if (sub) { g.fillStyle = fg; g.globalAlpha = 0.75; g.textAlign = 'left'; g.textBaseline = 'middle'; let s = h * 0.15; g.font = `600 ${s}px "Helvetica Neue", Arial, sans-serif`; while (g.measureText(sub).width > w * 0.46 && s > 8) { s *= 0.94; g.font = `600 ${s}px "Helvetica Neue", Arial, sans-serif`; } g.fillText(sub, w * 0.52, h * 0.7); g.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  _tex.set(key, t); return t;
}
