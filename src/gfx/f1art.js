// f1art.js — flat pictures of grand prix cars, drawn on a canvas: for shirt prints (the TX Speedway store's tees) and
// for box art (the Brick Blocks store's sets). One drawing, so the tee and the box show the same car.
//
//   drawF1Side(g, x, y, L, { base, accent, helmet, number })   a side view, nose to the right; (x, y) is where the
//                                                               rear tyre meets the ground, L the car's length in px
//   cotaTeeTex(team)                                           the TX Speedway tee print for a team (cached), 512 x 320
//   legoBoxTex(set)                                            the front of a Brick Blocks box (cached), 512 x 320
import * as THREE from 'three';

const css = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const light = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 > 150;
const cache = new Map();

export function drawF1Side(g, x, y, L, o) {
  const base = css(o.base), acc = css(o.accent ?? 0xffffff), dark = '#16171a';
  const X = (f) => x + f * L, Y = (f) => y - f * L;
  g.save(); g.lineJoin = 'round';
  // floor and plank
  g.fillStyle = dark; g.fillRect(X(0.07), Y(0.05), 0.86 * L, 0.022 * L);
  // rear wing: endplate, main plane, beam wing
  g.fillStyle = dark; g.fillRect(X(0.0), Y(0.275), 0.085 * L, 0.2 * L);
  g.fillStyle = acc; g.fillRect(X(-0.012), Y(0.278), 0.1 * L, 0.03 * L);
  g.fillStyle = base; g.fillRect(X(-0.008), Y(0.236), 0.09 * L, 0.018 * L);
  // body: engine cover, airbox, cockpit, the long nose
  g.fillStyle = base; g.beginPath();
  g.moveTo(X(0.06), Y(0.06)); g.lineTo(X(0.06), Y(0.12)); g.quadraticCurveTo(X(0.2), Y(0.15), X(0.34), Y(0.205));
  g.lineTo(X(0.4), Y(0.238)); g.lineTo(X(0.45), Y(0.238)); g.lineTo(X(0.47), Y(0.19));
  g.lineTo(X(0.6), Y(0.17)); g.quadraticCurveTo(X(0.8), Y(0.135), X(0.975), Y(0.075));
  g.lineTo(X(0.985), Y(0.06)); g.closePath(); g.fill();
  // sidepod and the accent sweep along it
  g.fillStyle = acc; g.beginPath();
  g.moveTo(X(0.2), Y(0.07)); g.quadraticCurveTo(X(0.36), Y(0.15), X(0.55), Y(0.135)); g.lineTo(X(0.58), Y(0.115));
  g.quadraticCurveTo(X(0.4), Y(0.11), X(0.25), Y(0.065)); g.closePath(); g.fill();
  g.fillStyle = base; g.beginPath(); g.moveTo(X(0.62), Y(0.15)); g.quadraticCurveTo(X(0.8), Y(0.12), X(0.96), Y(0.075)); g.lineTo(X(0.96), Y(0.09)); g.quadraticCurveTo(X(0.8), Y(0.14), X(0.62), Y(0.17)); g.fill();
  // driver's helmet in the cockpit and the halo over it
  g.fillStyle = css(o.helmet ?? 0xf2c12e); g.beginPath(); g.arc(X(0.535), Y(0.192), 0.03 * L, Math.PI, 0); g.fill();
  g.strokeStyle = dark; g.lineWidth = Math.max(2, 0.012 * L); g.beginPath(); g.moveTo(X(0.48), Y(0.2)); g.quadraticCurveTo(X(0.53), Y(0.245), X(0.62), Y(0.19)); g.stroke();
  // front wing
  g.fillStyle = acc; g.fillRect(X(0.86), Y(0.045), 0.15 * L, 0.02 * L);
  g.fillStyle = dark; g.fillRect(X(0.985), Y(0.075), 0.02 * L, 0.05 * L);
  // the number on the engine cover
  if (o.number != null) {
    g.fillStyle = light(o.base) ? '#111' : '#fff'; g.font = `italic 900 ${Math.round(0.07 * L)}px "Segoe UI", Verdana, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(o.number), X(0.3), Y(0.145));
  }
  // wheels: tyre, sidewall band, rim
  for (const f of [0.17, 0.79]) {
    const cx = X(f), cy = Y(0.1), r = 0.1 * L;
    g.fillStyle = '#121214'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = css(o.tyre ?? 0xe8322b); g.lineWidth = Math.max(1.5, 0.01 * L); g.beginPath(); g.arc(cx, cy, r * 0.78, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#5c6068'; g.beginPath(); g.arc(cx, cy, r * 0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a2c30'; g.beginPath(); g.arc(cx, cy, r * 0.16, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

// The TX Speedway tee: the word TX Speedway, the team's car, the circuit's name. The background is the shirt's own colour, so the
// print sits on the shirt with no box round it. team: { name, car, c: [base, accent], helmet, number, shirt }
export function cotaTeeTex(t) {
  const key = 'tee|' + t.name + '|' + t.number;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d'), fg = light(t.shirt) ? '#17181b' : '#ffffff';
  g.fillStyle = css(t.shirt); g.fillRect(0, 0, 512, 320);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#c8102e'; g.font = 'italic 900 112px "Segoe UI", Verdana, sans-serif'; g.fillText('TX Speedway', 256, 70);
  g.fillStyle = fg; g.fillRect(96, 124, 320, 4);
  drawF1Side(g, 70, 262, 380, { base: t.c[0], accent: t.c[1], helmet: t.helmet, number: t.number });
  g.fillStyle = fg; g.font = 'bold 22px "Segoe UI", Verdana, sans-serif';
  g.fillText(`${t.name.toUpperCase()} ${t.car} · CIRCUIT OF THE AMERICAS`, 256, 296);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  cache.set(key, tex); return tex;
}

// The front of a Brick Blocks box: the red logo, the line's name, the car, the set number. set: { num, line, title, base,
// accent, helmet, number, bg }
export function legoBoxTex(s) {
  const key = 'lego|' + s.num;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, s.bg || '#10203a'); gr.addColorStop(1, '#05070c');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
  g.fillStyle = css(s.base); g.globalAlpha = 0.35; g.beginPath(); g.moveTo(0, 230); g.lineTo(512, 150); g.lineTo(512, 200); g.lineTo(0, 280); g.fill(); g.globalAlpha = 1;
  // the logo: a red square, black and yellow outline, white letters
  g.fillStyle = '#ffd500'; g.fillRect(14, 14, 92, 92); g.fillStyle = '#d01012'; g.fillRect(18, 18, 84, 84);
  g.fillStyle = '#ffffff'; g.font = 'italic 900 30px "Arial Black", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = '#000'; g.lineWidth = 4; g.strokeText('Brick Blocks', 60, 61); g.fillText('Brick Blocks', 60, 61);
  g.textAlign = 'left'; g.fillStyle = '#ffd500'; g.font = 'italic 900 34px "Segoe UI", Verdana, sans-serif'; g.fillText(s.line, 122, 42);
  g.fillStyle = '#ffffff'; g.font = 'bold 20px "Segoe UI", Verdana, sans-serif'; g.fillText(s.title, 122, 80);
  drawF1Side(g, 80, 268, 360, { base: s.base, accent: s.accent, helmet: s.helmet, number: s.number });
  g.fillStyle = '#ffffff'; g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.fillText(String(s.num), 16, 300);
  g.textAlign = 'right'; g.font = 'bold 18px "Segoe UI", Verdana, sans-serif'; g.fillText(s.age || '9+', 496, 300);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  cache.set(key, tex); return tex;
}
