// dev/perf/attr-trains.js — run in the loaded game by:  node dev/perf/measure.mjs --gfx ultra --eval dev/perf/attr-trains.js
// How much of the scene is rolling stock, and how much is the Durango & Silverton set, at first frame.
(() => {
  const T = window.TCNM, P = window.__perf, MB = (n) => Math.round(n / 1048576);
  const seen = { geo: new Set(), src: new Set(), mat: new Set() };
  const sum = { objects: 0, tris: 0, geoBytes: 0, texBytes: 0 };
  const add = (w) => { sum.objects += w.objects; sum.tris += w.tris; sum.geoBytes += w.geoBytes; sum.texBytes += w.texBytes; };
  let cars = 0; const far = { n: 0, tris: 0 };
  const cam = T.camera.position;
  for (const e of T.trains) for (const c of ((e.train && e.train.cars) || [])) {
    cars++; const w = P.walk(c.group, seen); add(w);
    c.group.updateWorldMatrix(true, false); const m = c.group.matrixWorld.elements;
    if (Math.hypot(m[12] - cam.x, m[14] - cam.z) > 1500) { far.n++; far.tris += w.tris; }
  }
  const trains = { trains: T.trains.length, cars, carsOver1500m: far.n, trisOver1500m: Math.round(far.tris), objects: sum.objects, tris: Math.round(sum.tris), geoMB: MB(sum.geoBytes), texMB: MB(sum.texBytes) };
  // everything west of x = -3900 that is not a train: the Durango & Silverton country (towns, depots, people, Jack's places)
  const ds = { objects: 0, tris: 0, geoBytes: 0, texBytes: 0, children: 0 };
  for (const c of T.scene.children) {
    const w = P.walk(c, seen); if (!w.geoBytes && !w.texBytes) continue;
    let x = c.position.x, z = c.position.z;
    if (x === 0 && z === 0) { let g = null; c.traverse((o) => { if (!g && o.geometry && o.geometry.attributes && o.geometry.attributes.position) g = o; });
      if (g) { if (!g.geometry.boundingSphere) g.geometry.computeBoundingSphere(); const s = g.geometry.boundingSphere.center.clone().applyMatrix4(g.matrixWorld); x = s.x; z = s.z; } }
    if (x < -3900 && x > -9500 && z < 0) { ds.children++; ds.objects += w.objects; ds.tris += w.tris; ds.geoBytes += w.geoBytes; ds.texBytes += w.texBytes; }
  }
  return { trains, durangoSilverton: { children: ds.children, objects: ds.objects, tris: Math.round(ds.tris), geoMB: MB(ds.geoBytes), texMB: MB(ds.texBytes) } };
})()
