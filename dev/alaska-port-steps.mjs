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
      if (T.alaska.port) { const L = T.alaska.port.lay; return { x: L.x0, y: L.endY, z: L.z0, ax: L.dx, az: L.dz, ox: L.dz, oz: -L.dx }; }
      const w = fx.tracks.lay.whittier, p = T.camera.position.clone(), t = p.clone();
      w.posAt(w.L, p); w.tanAt(w.L - 0.5, t); const l = Math.hypot(t.x, t.z), dx = t.x / l, dz = t.z / l;
      return { x: p.x, y: p.y, z: p.z, ax: dx, az: dz, ox: dz, oz: -dx };
    },
    F(x, z, f) { const q = this.frame(f || 'whit'); const dx = x - q.x, dz = z - q.z; return [Math.round((dx * q.ax + dz * q.az) * 10) / 10, Math.round((dx * q.ox + dz * q.oz) * 10) / 10]; },
    cars() { const o = {}; for (const c of T.alaska.port.cars()) (o[c.part] = o[c.part] || []).push(this.F(c.x, c.z)); return o; },
    brief() { const s = T.alaska.port.state(); return { t: s.t, clock: s.clock, moored: s.moored, lock: s.lock, ships: s.ships.map((x) => [x.name, x.st, x.al, x.out]), consists: s.consists.map((c) => [c.id, c.route, c.parts, c.s, c.v]), crane: s.crane, road: s.road.st, shunter: s.shunter.job, slots: s.slots, stackI: s.stackI, stackE: s.stackE, rack: s.rack, tank: s.tank, farm: s.farm, blk: s.blk, panel: s.panel }; },
    one(dt) { return T.alaska.port.until(() => false, dt || 0.5, dt || 0.5); },
    panel(on) { const p = T.alaska.port; p.showSchedule(on); const el = document.getElementById('alaska-port-schedule'); if (el) for (const e of [el, ...el.querySelectorAll('*')]) e.style.setProperty('visibility', on ? 'visible' : 'hidden', 'important'); return el ? el.innerText.slice(0, 600) : null; },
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
      if (extra && extra.cam) { cam = extra.cam; tgt = extra.tgt; }      // a setup may aim the camera at what it found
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
  // ---- the port of Whittier ----
  // ---- close looks, for checking the models (ONLY=dbg, to a scratch folder) ----
  ['d1-quay-crane-ship', 'whit', [-158, 58, 3.5], [-118, 72, 8], 'day', null, 'dbg'],
  ['d2-shunter-on-engine-track', 'whit', [-70, 11, 1.6], [-52, 5.5, 1.2], 'day', null, 'dbg'],
  ['d3-ladder', 'whit', [-356, 7, 4.5], [-262, -8, 2], 'day', null, 'dbg'],
  ['d4-bridge-barge', 'whit', [18, -16, 7], [70, 0, 1], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.ships.some((s) => s.berth === 1 && s.st === 'moored' && s.ramp >= 1), 2000); return { t, st: p.state() }; }`, 'dbg'],
  ['d5-pier-tanker', 'whit', [16, -44, 9], [100, -70, 3], 'day', null, 'dbg'],
  ['d6-rack-tank-farm', 'whit', [-134, -8, 4], [-100, -32, 2.5], 'day', null, 'dbg'],
  ['d7-yard-east-end', 'whit', [-22, -36, 5], [-48, -12, 0], 'day', null, 'dbg'],
  ['d8-anchorage-loop', 'anch', [-340, 40, 14], [-480, 4, 0], 'day', null, 'dbg'],
  ['d9-ship-deck-from-crane', 'whit', [-150, 100, 30], [-118, 88, 6], 'day', null, 'dbg'],
];

const CR = (d) => `const g = p.port.S.crane.g, al = -135.8 + g; return { t, b: __pp.brief(), cam: [al + 30, ${d ? 44 : 41}, ${d ? 16 : 13}], tgt: [al - 2, ${d ? 78 : 63}, ${d ? 8 : 5}] };`;
// ---- the port at work, in the order things happen (ONLY=tl; one page, the port's clock runs on from picture to picture) ----
V.push(
  ['14-rail-barge-arriving-from-canada', 'whit', [8, -22, 9], [120, 0, 3], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.ships.some((s) => s.berth === 1 && s.st === 'entering' && s.x < 150), 3000); const b = p.port.S.ships.find((s) => s.berth === 1 && s.st === 'entering'); return { t, b: __pp.brief(), cam: [8, -22, 9], tgt: [b ? b.x - 20 : 120, b ? b.y : 0, 3] }; }`, 'tl', null, 'fx2'],
  ['10-whole-port-from-above-two-ships-in', 'whit', [-330, -150, 85], [-120, 10, 0], 'day', `async () => __pp.brief()`, 'tl'],
  ['11-yard-from-above', 'whit', [-330, -70, 60], [-170, -8, 0], 'day', null, 'tl'],
  ['12-ship-board-at-the-port-office', 'whit', [-113, 24, 2.2], [-136, 30, 3.6], 'day', `async () => T.alaska.port.rows()`, 'tl'],
  ['13-berths-from-the-east', 'whit', [230, -160, 70], [40, 0, 0], 'day', null, 'tl'],
  ['15-whole-port-from-above-three-ships-in', 'whit', [-400, -200, 130], [-40, 10, 0], 'day', `async () => { const p = T.alaska.port; const t = p.threeIn(3000); return { t, b: __pp.brief() }; }`, 'tl'],
  ['16-three-ships-in-from-the-east', 'whit', [230, -160, 70], [40, 0, 0], 'day', `async () => __pp.brief()`, 'tl'],
  ['17-shunter-pulling-the-canada-cars-over-the-ramp', 'whit', [16, -15, 5.5], [42, 0, 2.5], 'day', `async () => { const p = T.alaska.port; let n = 0, c; for (; n < 4000; n++) { __pp.one(); c = __pp.cars(); const s = p.port.S.consists.S; if (s && s.route === 'B' && s.parts.length > 1 && ['X', 'Y', 'Z'].some((k) => c[k].some((q) => q[0] > 36 && q[0] < 47)) && c.S[0][0] < 30) break; } return { n, b: __pp.brief(), c }; }`, 'tl'],
  ['18-shunter-shoving-the-cars-into-the-yard', 'whit', [-200, -30, 10], [-150, -10, 1], 'day', `async () => { const p = T.alaska.port; let n = 0, c; for (; n < 6000; n++) { __pp.one(); const s = p.port.S.consists.S; if (!(s && s.route === 'Y2' && s.parts.length > 1 && Math.abs(s.v) > 0.3)) continue; c = __pp.cars(); if (c.S[0][0] > -235) break; } c = __pp.cars(); const q = c.S[0]; return { n, b: __pp.brief(), c, cam: [q[0] - 34, q[1] - 22, 9], tgt: [q[0] + 20, q[1], 1.5] }; }`, 'tl', null, 'redo'],
  ['19-road-freight-in-the-yard-on-track-1', 'whit', [-200, -30, 10], [-150, -10, 1], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.road.st === 'whittier', 4000); const c = __pp.cars(), q = c.E[0]; return { t, b: __pp.brief(), c, cam: [q[0] + 45, q[1] - 26, 11], tgt: [q[0] - 45, q[1], 1.5] }; }`, 'tl'],
  ['20-crane-lift-1-spreader-on-the-container', 'whit', [0, 0, 0], [0, 0, 0], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.crane.hold === 'Q' && S.crane.box && S.crane.x > 6, 4000, 0.1); ${CR(0)} }`, 'tl', 0],
  ['21-crane-lift-2-container-in-the-air', 'whit', [0, 0, 0], [0, 0, 0], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.crane.box && S.crane.y > 6.5, 60, 0.1); ${CR(0)} }`, 'tl', 0],
  ['22-crane-lift-3-container-crossing-to-the-car', 'whit', [0, 0, 0], [0, 0, 0], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.crane.box && S.crane.x < 4.5, 60, 0.1); ${CR(0)} }`, 'tl', 0],
  ['23-crane-lift-4-container-coming-down-on-the-car', 'whit', [0, 0, 0], [0, 0, 0], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.crane.box && S.crane.x < 0.01 && S.crane.y < 4.5, 60, 0.1); ${CR(0)} }`, 'tl', 0],
  ['24-crane-lift-5-container-landed-on-the-car', 'whit', [0, 0, 0], [0, 0, 0], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => !S.crane.box, 60, 0.1); ${CR(0)} }`, 'tl', 0],
  ['25-two-ships-passing-in-the-channel', 'whit', [600, 100, 70], [1000, 100, 0], 'day', `async () => { const p = T.alaska.port; const f = (S) => { const a = S.ships.find((s) => s.st === 'sailing'), b = S.ships.find((s) => s.st === 'inbound' || s.st === 'entering'); return a && b && Math.abs(a.x - b.x) < 60 ? [a, b] : null; }; const t = p.until((S) => f(S), 6000); const ab = f(p.port.S); if (!ab) return { t, b: __pp.brief() }; const m = (ab[0].x + ab[1].x) / 2; return { t, b: __pp.brief(), alpha: [ab[0].alpha, ab[1].alpha], gap: Math.abs(ab[0].y - ab[1].y), cam: [m + 300, 30, 60], tgt: [m - 60, 140, 0] }; }`, 'tl', null, 'fx2'],
  ['26-crane-lifting-a-container-off-the-ship', 'whit', [0, 0, 0], [0, 0, 0], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.crane.box && S.crane.x < -8 && S.crane.y > 8, 4000, 0.1); ${CR(1)} }`, 'tl', 0],
  ['27-shunter-held-at-the-red-signal-as-the-road-freight-leaves', 'whit', [-54, 10.5, 2.6], [-66, 6.5, 0.6], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.road.st === 'outbound', 4000); for (let i = 0; i < 16; i++) __pp.one(); return { t, b: __pp.brief(), c: __pp.cars() }; }`, 'tl', 0, 'redo'],
  ['28-road-freight-leaving-the-yard-with-cargo', 'whit', [-300, -40, 16], [-200, -8, 2], 'day', `async () => { const p = T.alaska.port; let c, n = 0; for (; n < 600; n++) { __pp.one(); c = __pp.cars(); if (Math.min(c.E[0][0], c.E[1][0]) < -215) break; } const q = c.E[0][0] < c.E[1][0] ? c.E[0] : c.E[1]; return { n, b: __pp.brief(), c, cam: [q[0] - 70, q[1] - 34, 16], tgt: [q[0] + 35, q[1], 2] }; }`, 'tl', 0],
  ['29-road-freight-running-round-at-anchorage', 'anch', [-350, 45, 14], [-470, 6, 1], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => S.road.st === 'running round at Anchorage', 4000); for (let i = 0; i < 30; i++) __pp.one(); return { t, b: __pp.brief(), c: T.alaska.port.cars().filter((c) => 'EF'.includes(c.part)).map((c) => [c.part, ...__pp.F(c.x, c.z, 'anch')]) }; }`, 'tl', null, 'redo'],
  ['30-tank-cars-at-the-loading-rack-tanker-alongside', 'whit', [-140, -14, 5], [-108, -31, 2.5], 'day', `async () => { const p = T.alaska.port; const t = p.until((S) => { const k = S.consists.K; return k && k.route === 'T' && k.v === 0 && S.rack > 0.6 && S.ships.some((s) => s.berth === 2 && s.st === 'moored'); }, 6000); return { t, b: __pp.brief(), c: __pp.cars().K }; }`, 'tl'],
  ['31-port-at-night', 'whit', [-250, 4, 30], [-110, 58, 4], 'night', `async () => { await __pp.steps(60); return __pp.brief(); }`, 'tl'],
  ['32-yard-at-night', 'whit', [-300, -45, 22], [-170, -8, 0], 'night', `async () => { await __pp.steps(60); return __pp.brief(); }`, 'tl'],
  ['33-schedule-board-close-up', 'whit', [-128.3, 30, 3.3], [-136, 30, 3.3], 'day', `async () => T.alaska.port.rows()`, 'tl'],
  ['34-port-schedule-on-screen', 'whit', [-215, 22, 10], [-125, 62, 6], 'day', `async () => ({ text: __pp.panel(true), b: __pp.brief() })`, 'tl'],
  ['35-ship-waiting-at-anchor-while-another-uses-the-channel', 'whit', [1050, 330, 50], [600, 100, 0], 'day', `async () => { __pp.panel(false); const p = T.alaska.port; const name = p.arrive(0, 0); const f = (S) => { const w = S.ships.find((s) => s.st === 'waiting'), o = S.lock && S.ships.find((s) => s.id === S.lock && s.v > 1); return w && o ? [w, o] : null; }; const t = p.until((S) => f(S), 6000); const wo = f(p.port.S); if (!wo) return { name, t, b: __pp.brief() }; const [w, o] = wo; return { name, t, b: __pp.brief(), cam: [w.x + 230, w.y + 110, 55], tgt: [(w.x + o.x) / 2, (w.y + o.y) / 2, 0] }; }`, 'tl'],
  ['06-tram-line-whole-from-above', 'anch', [-150, 30, 62], [0, 74, 0], 'day', `async () => { const t = T.alaska.fx.tram; t.hold('downtown'); await __pp.steps(30); return t.state(); }`, 'tl'],
);
const steps = [{ name: 'help', js: HELP }];
for (const [name, f, cam, tgt, sky, setup, tag, frames, tag2] of V) {
  if (process.env.BEFORE === '1' ? tag !== 'before' : tag === 'before') continue;
  if (only && !only.some((w) => name.includes(w) || tag === w || tag2 === w)) continue;
  steps.push({
    name,
    js: `(async () => { const T = window.TCNM; return __pp.view('${f}', ${JSON.stringify(cam)}, ${JSON.stringify(tgt)}, '${sky}', ${frames == null ? 240 : frames}, ${setup || 'null'}); })()`,
    shot: name + '.png', wait: 200,
  });
}
export default steps;
