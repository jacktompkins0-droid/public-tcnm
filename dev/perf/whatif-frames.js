// dev/perf/whatif-frames.js — run in the loaded game by:  node dev/perf/measure.mjs --gfx ultra --eval dev/perf/whatif-frames.js
// Stands at the first station and times frames while switching things off one after another, to see what each
// is worth. Nothing is changed on disk; it only hides objects in the running page.
(() => {
  const T = window.TCNM, P = window.__perf, out = [];
  window.__tcnmFreeze = true; window.__tcnmDt = 1 / 60;
  T.setMode('walk'); T.player.spawn(T.stations[0].x, T.stations[0].z);
  for (let i = 0; i < 90; i++) T.step();
  const run = (label, mode = 'full') => { const b = P.bench(90, 20, mode); out.push({ label, mode, ms: +b.totMed.toFixed(1), cpu: +b.cpuMed.toFixed(1), calls: b.calls, trisM: +(b.tris / 1e6).toFixed(2), buffer: b.buffer.join('x') }); };
  run('as it is');
  // 1. the Durango & Silverton townsfolk: one mesh, never culled (src/dstowns.js)
  let folk = null, best = 0;
  for (const c of T.scene.children) if (c.isMesh && c.geometry && c.frustumCulled === false) { const n = c.geometry.attributes.position.count; if (n > best) { best = n; folk = c; } }
  if (folk) { folk.visible = false; run(`hide the largest never-culled mesh (${Math.round(best / 3000)}k triangles)`); }
  // 2. the airport terminals that are more than 2.6 km away (they are meant to be hidden there)
  const cam = T.camera.position; let nTerm = 0;
  for (const c of T.scene.children) { let n = 0; c.traverse(() => n++); if (n === 197 && Math.hypot(c.position.x - cam.x, c.position.z - cam.z) > 2600) { c.visible = false; nTerm++; } }
  run(`+ hide ${nTerm} far terminals`);
  // 3. trains more than 1.5 km away
  let nTrain = 0;
  for (const e of T.trains) { const cars = e.train && e.train.cars || []; if (!cars.length) continue; const g = cars[0].group; g.updateWorldMatrix(true, false); const m = g.matrixWorld.elements;
    if (Math.hypot(m[12] - cam.x, m[14] - cam.z) > 1500) { for (const c of cars) c.group.visible = false; nTrain++; } }
  run(`+ hide ${nTrain} of ${T.trains.length} trains that are over 1.5 km away`);
  run('+ ambient occlusion off', 'noao');
  const sun = T.sun; const cast = sun.castShadow; sun.castShadow = false;
  run('+ sun shadow off', 'noao');
  sun.castShadow = cast;
  run('the governor\'s floor (0.6 resolution, occlusion off), shadows back on', 'floor');
  return out;
})()
