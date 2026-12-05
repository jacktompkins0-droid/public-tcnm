// dev/ny/perf.mjs — frame time at a few New York spots (steps for shoot.mjs). Each spot: walk there, let the
// game settle, then time 150 whole frames (game step + draw, with gl.finish() so the GPU work is counted).
const SPOTS = [['times-square', 4, 48], ['penn', -81, 40], ['grand-central', 115, 76], ['harbour', 176, 20], ['north-el', 0, -90], ['subway-ug', 0, 115], ['penn-hall', -100, 35], ['statue-island', 254, 45]];
const T = (name, x, z) => ({ js: `
  NYS.go(${x}, ${z}, 90); window.__tcnmFreeze = false; window.__tcnmDt = 1 / 60;
  const gl = TCNM.renderer.getContext(); const ts = [];
  for (let i = 0; i < 150; i++) { const t0 = performance.now(); TCNM.step(); gl.finish(); ts.push(performance.now() - t0); }
  window.__tcnmDt = 0; ts.sort((a, b) => a - b);
  const r = TCNM.renderer.info, ar = r.autoReset; r.autoReset = false; r.reset(); TCNM.step(); const tri = r.render.triangles, calls = r.render.calls; r.autoReset = ar;
  return '${name}: median ' + ts[75].toFixed(2) + ' ms, p90 ' + ts[135].toFixed(2) + ' ms, worst ' + ts[149].toFixed(2) + ' ms; one frame draws ' + tri + ' triangles in ' + calls + ' calls; geometries ' + r.memory.geometries + ', textures ' + r.memory.textures;` });
export default [
  { gc: true, js: `NYS.sky('day'); TCNM.weatherFx.holdDry(true); const m = performance.memory, h0 = m.usedJSHeapSize, t0 = performance.now(); if (TCNM.newYorkFx && TCNM.newYorkFx.build) TCNM.newYorkFx.build(); return 'js heap before New York is built ' + Math.round(h0 / 1048576) + ' MB; building it on the first visit took ' + Math.round(performance.now() - t0) + ' ms';` },
  { gc: true, js: `const m = performance.memory; return 'js heap once New York is built ' + Math.round(m.usedJSHeapSize / 1048576) + ' MB (garbage collected first)';` },
  ...SPOTS.map((s) => T(...s)),
  { gc: true, js: `const m = performance.memory; return 'js heap after walking round New York ' + Math.round(m.usedJSHeapSize / 1048576) + ' MB (garbage collected first)';` },
];
