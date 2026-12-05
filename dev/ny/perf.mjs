// dev/ny/perf.mjs — frame time at a few New York spots (steps for shoot.mjs). Each spot: walk there, let the
// game settle, then time 150 whole frames (game step + draw, with gl.finish() so the GPU work is counted).
const SPOTS = [['times-square', 4, 48], ['penn', -81, 40], ['grand-central', 115, 76], ['harbour', 176, 20], ['north-el', 0, -90], ['subway-ug', 0, 115]];
const T = (name, x, z) => ({ js: `
  NYS.go(${x}, ${z}, 90); window.__tcnmFreeze = false; window.__tcnmDt = 1 / 60;
  const gl = TCNM.renderer.getContext(); const ts = [];
  for (let i = 0; i < 150; i++) { const t0 = performance.now(); TCNM.step(); gl.finish(); ts.push(performance.now() - t0); }
  window.__tcnmDt = 0; ts.sort((a, b) => a - b);
  const r = TCNM.renderer.info;
  return '${name}: median ' + ts[75].toFixed(2) + ' ms, p90 ' + ts[135].toFixed(2) + ' ms, worst ' + ts[149].toFixed(2) + ' ms; geometries ' + r.memory.geometries + ', textures ' + r.memory.textures;` });
export default [
  { js: `NYS.sky('day'); TCNM.weatherFx.holdDry(true);` },
  ...SPOTS.map((s) => T(...s)),
  { js: `const m = performance.memory; return 'js heap ' + Math.round(m.usedJSHeapSize / 1048576) + ' MB';` },
];
