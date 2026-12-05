// dev/alaska-port-steps.mjs — steps for dev/alaska-check.mjs: the Anchorage streetcar and the port of Whittier.
//
//   python3 -m http.server 8951 --bind 127.0.0.1
//   node dev/alaska-check.mjs --url http://127.0.0.1:8951/ --debug-port 9491 --steps dev/alaska-port-steps.mjs --shots progress-pics/alaska-port-yard
//   ONLY=tram,yard   only the steps whose name contains one of these words
//
// Views are in two frames:
//   'anch'  metres along the main line from Anchorage station (north positive), metres out to the depot side
//   'whit'  metres east of the end of the Whittier branch along the track, metres out to the south (the water)
// A view is [name, frame, camera [along, out, height above the rail], target [along, out, height], sky, setup js].
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;

const HELP = `(() => {
  const T = window.TCNM;
  const st = document.createElement('style'); st.textContent = 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}'; document.head.appendChild(st);
  for (const c of document.querySelectorAll('canvas')) if (c !== T.renderer.domElement) c.style.setProperty('visibility', 'hidden', 'important');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__pp = {
    wait,
    frame(f) {
      const fx = T.alaska.fx;
      if (f === 'anch') { const a = fx.tracks.at.anchorage, s = a.side || 1; return { x: a.x, y: a.y, z: a.z, ax: a.dir.x, az: a.dir.z, ox: a.dir.z * s, oz: -a.dir.x * s }; }
      const w = fx.tracks.lay.whittier, p = T.camera.position.clone(), t = p.clone();
      w.posAt(w.L, p); w.tanAt(w.L - 0.5, t); const l = Math.hypot(t.x, t.z), dx = t.x / l, dz = t.z / l;
      return { x: p.x, y: p.y, z: p.z, ax: dx, az: dz, ox: dz, oz: -dx };
    },
    P(f, al, out) { const q = this.frame(f); return [q.x + q.ax * al + q.ox * out, q.z + q.az * al + q.oz * out, q.y]; },
    async steps(n) { window.__tcnmFreeze = false; window.__tcnmDt = 1 / 60; for (let i = 0; i < n; i++) { T.step(); if (i % 20 === 19) await wait(10); } },
    look(f, cam, tgt) {
      const c = this.P(f, cam[0], cam[1]), t = this.P(f, tgt[0], tgt[1]);
      window.__tcnmFreeze = true;
      T.camera.position.set(c[0], c[2] + cam[2], c[1]); T.camera.lookAt(t[0], t[2] + tgt[2], t[1]);
      T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera);
    },
    async view(f, cam, tgt, sky, frames, setup) {
      if (!T.alaska.fx) await T.alaska.goTo('anchorage');
      const s = this.P(f, f === 'anch' ? 0 : -120, f === 'anch' ? 40 : 30);
      T.weatherFx.setSky(sky || 'day');
      await T.alaska.goTo({ x: s[0], z: s[1] });
      await this.steps(frames == null ? 240 : frames);
      let extra = null;
      if (setup) extra = await setup();
      this.look(f, cam, tgt);
      await wait(300);
      T.renderer.render(T.scene, T.camera);
      return { tris: T.renderer.info.render.triangles, calls: T.renderer.info.render.calls, night: +T.weatherFx.state.nightness.toFixed(2), extra };
    },
  };
  return 'ok';
})()`;

const V = [
  // ---- before (taken on origin/main: BEFORE=1 keeps only these) ----
  ['01-before-whittier-quay-no-yard', 'whit', [-330, -150, 85], [-120, 10, 0], 'day', null, 'before'],
  ['02-before-anchorage-first-avenue', 'anch', [-70, 66, 5], [40, 72, 1.5], 'day', null, 'before'],
  // ---- the Anchorage streetcar ----
  ['03-tram-at-depot-stop-street-level', 'anch', [-15, 67.5, 1.9], [0, 72.5, 1.5], 'day', `async () => { const t = T.alaska.fx.tram; t.hold('depot'); await __pp.steps(30); return t.state(); }`, 'tram'],
  ['04-tram-at-stop-from-above', 'anch', [-26, 52, 22], [0, 72, 0], 'day', `async () => { const t = T.alaska.fx.tram; t.hold('depot'); await __pp.steps(30); return t.state(); }`, 'tram'],
  ['05-tram-crossing-the-side-street', 'anch', [26, 82, 3.2], [44, 71.75, 1.6], 'day', `async () => { const t = T.alaska.fx.tram; t.hold(44.5); await __pp.steps(30); return t.state(); }`, 'tram'],
  ['06-tram-line-whole-from-above', 'anch', [-150, 30, 62], [0, 74, 0], 'day', `async () => { const t = T.alaska.fx.tram; t.hold('downtown'); await __pp.steps(30); return t.state(); }`, 'tram'],
  ['07-tram-at-night', 'anch', [-16, 80.5, 2.4], [3, 71.75, 1.8], 'night', `async () => { const t = T.alaska.fx.tram; t.hold('depot'); await __pp.steps(60); return t.state(); }`, 'tram'],
  ['08-tram-end-of-line-ship-creek', 'anch', [-92, 80, 3], [-114, 71.75, 1.6], 'day', `async () => { const t = T.alaska.fx.tram; t.hold('shipcreek'); await __pp.steps(30); return t.state(); }`, 'tram'],
];

const steps = [{ name: 'help', js: HELP }];
for (const [name, f, cam, tgt, sky, setup, tag] of V) {
  if (process.env.BEFORE === '1' ? tag !== 'before' : tag === 'before') continue;
  if (only && !only.some((w) => name.includes(w) || tag === w)) continue;
  steps.push({
    name,
    js: `(async () => { const T = window.TCNM; return __pp.view('${f}', ${JSON.stringify(cam)}, ${JSON.stringify(tgt)}, '${sky}', 240, ${setup || 'null'}); })()`,
    shot: name + '.png', wait: 200,
  });
}
export default steps;
