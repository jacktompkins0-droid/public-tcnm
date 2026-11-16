// dev/fxtest.js — test rig for smoke, steam and weather. In the browser console of a loaded game:
//   const fx = (await import('/dev/fxtest.js')).default;
//   fx.hideUI(); const e = fx.find('Grand Canyon'); fx.side(e, 14, 6, 3); fx.run(300); fx.time(120)
// Nothing in the game loads this file.
const T = () => window.TCNM;
// (kept on window so importing this file twice does not hook the camera twice)
function hook() {
  const rig = T().rig;
  if (window.__fxHooked) return;
  window.__fxHooked = true;
  const orig = rig.update.bind(rig);
  rig.update = (dt, focus, cab) => {
    orig(dt, focus, cab);
    if (window.__fxPin) window.__fxPin(T().camera);
  };
}

const fx = {
  hideUI(hide = true) {
    for (const el of document.body.children) {
      if (el.tagName === 'CANVAS' || el.tagName === 'SCRIPT') continue;
      el.style.visibility = hide ? 'hidden' : '';
    }
  },
  find(name) { return T().trains.find((e) => e.def && e.def.name && e.def.name.includes(name)); },
  // put the walking player somewhere (terrain, weather and culling follow the player)
  go(x, z) { T().player.spawn(x, z); },
  // fixed camera
  cam(px, py, pz, tx, ty, tz) { hook(); window.__fxPin = (c) => { c.position.set(px, py, pz); c.lookAt(tx, ty, tz); }; },
  // camera riding beside an engine: `side` m to its right, `ahead` m in front, `up` m above the rail,
  // looking at a point `lookBack` m behind the engine's front and `lookUp` m up
  side(e, side = 14, ahead = 6, up = 3, lookBack = 6, lookUp = 4) {
    hook();
    const g = e.train.loco.group;
    window.__fxPin = (c) => {
      const s = Math.sin(g.rotation.y), k = Math.cos(g.rotation.y);
      c.position.set(g.position.x + k * side + s * ahead, g.position.y + up, g.position.z - s * side + k * ahead);
      c.lookAt(g.position.x - s * lookBack, g.position.y + lookUp, g.position.z - k * lookBack);
    };
  },
  free() { window.__fxPin = null; },
  // draw one frame and send the picture (JPEG, `w` pixels wide) to a local upload server, for
  // screenshots from a tab that is not on screen: fx.shot('name', 'http://127.0.0.1:8769')
  async shot(name, to = 'http://127.0.0.1:8769', w = 960) {
    window.__tcnmDt = 1 / 60; T().step(); window.__tcnmDt = 0;
    const src = T().renderer.domElement;
    const c = document.createElement('canvas');
    c.width = w; c.height = Math.round(w * src.height / src.width);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    const b64 = c.toDataURL('image/jpeg', 0.86).split(',')[1];     // (toBlob never calls back in a hidden tab)
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: 'image/jpeg' });
    await fetch(to + '/' + name + '.jpg', { method: 'POST', body: blob });
    return blob.size;
  },
  // after editing src/gfx/smoke.js: swap the new code and shaders into the running game (no reload)
  async hot() {
    const P = await import('/src/gfx/particles.js');
    const old = P.FX.pool;
    const m = await import('/src/gfx/smoke.js?h=' + Date.now());
    const np = new m.SmokePool(new (T().scene.constructor)());
    P.FX.pool = old;
    old.mesh.material = old.mat = np.mat;
    Object.setPrototypeOf(old, m.SmokePool.prototype);
    return old;
  },
  // the same for src/gfx/precip.js (rain, snow, splashes, drops on the glass)
  async hotPrecip() {
    const m = await import('/src/gfx/precip.js?h=' + Date.now());
    const parts = T().weatherFx.parts, Scene = T().scene.constructor;
    const swap = (old, neu) => {
      for (const k in neu.u) if (old.u[k] && k !== 'uShift') neu.u[k].value = old.u[k].value;   // keep the live values
      old.mesh.material = neu.mesh.material; old.mat = neu.mesh.material; old.u = neu.u;
      Object.setPrototypeOf(old, Object.getPrototypeOf(neu));
    };
    const R = parts.rain, S = parts.snow;
    swap(R, new m.Precip(new Scene(), { count: 1, box: R.box.toArray(), width: R.u.uShape.value.x, minPx: R.u.uShape.value.y, shutter: R.shutter }));
    swap(S, new m.Precip(new Scene(), { count: 1, box: S.box.toArray(), width: S.u.uShape.value.x, minPx: S.u.uShape.value.y, sway: S.u.uShape.value.z, soft: true, shutter: S.shutter }));
    if (parts.splashes.n) swap(parts.splashes, new m.Splashes(new Scene(), 2));
    if (parts.glass.on) swap(parts.glass, new m.GlassDrops(new Scene(), parts.glass.mesh.material.defines.GLASS_LAYERS));
  },
  // ---- the standard pictures (the same set-up for "before" and "after") ----
  // fx.scene('steam') and so on puts a train to work and leaves it ready; then fx.view(...) and fx.shot(...)
  place(id, table, s) {
    const def = T().ROSTER.find((d) => d.id === id);
    T().placeConsist(def.name, T().makeTaggedCars(def), def, table, s);
    return T().trains[T().trains.length - 1];
  },
  work(e, v, sec = 8) {            // run the engine hard at about v m/s for sec seconds, without drawing
    T().enterDrive(e);
    fx.side(e, ...fx.views.close);        // engines only smoke within reach of the camera: stand it by this one first
    for (let i = 0; i < sec * 20; i++) { e.train.throttleNotch = 8; if (Math.abs(e.train.v) < v) e.train.v = v; fx.run(1, 1 / 20, false); }
    fx.cur = e;
    return e;
  },
  rain(on = true) {
    const W = T().weatherFx;
    if (W.force) { W.force({ rain: on ? 1 : 0 }); return true; }
    if (!on) { W.holdDry(true); return true; }
    const p = new (T().camera.position.constructor)(); T().player.worldPos(p);
    for (let i = 0; i < 9000 && !W.state.raining; i++) W.update(0.1, p);     // old weather: wait for the next shower
    return W.state.raining;
  },
  scene(name) {
    const W = T().weatherFx, tb = T().tableWB;
    fx.hideUI(); W.holdDry(true); if (W.force) W.force({ rain: null, snow: null });
    if (name === 'steam') { W.setSky('day'); return fx.work(fx.find('Grand Canyon'), 7, 9); }
    if (name === 'diesel') { W.setSky('day'); return fx.work(fx.find('Super Chief'), 9, 6); }
    if (name === 'rain') { W.setSky('day'); const e = fx.work(fx.find('Super Chief'), 9, 2); W.holdDry(false); fx.rain(true); return fx.work(e, 9, 6); }
    if (name === 'snow') { W.setSky('day'); return fx.work(fx.cannon || (fx.cannon = fx.place('cannonball', tb, 9990)), 7, 9); }
    if (name === 'dust') { W.setSky('day'); return fx.work(fx.duster || (fx.duster = fx.place('texasnorthern', tb, tb.closestS(250, -266) + 300)), 26, 8); }
    return null;
  },
  views: {
    wide: [30, -25, 9, 20, 6], close: [16, 10, 3.5, 6, 4], front: [14, 14, 2.5, 4, 3], tail: [14, -95, 3, 60, 2], far: [40, -50, 14, 40, 2],
  },
  // look at the working engine from a named view (or the cab: 'cab', 'cabL', 'cabR'), run a few drawn frames
  view(v, frames = 8) {
    const e = fx.cur, rig = T().rig;
    // (the test camera stands outside while the game still has you in the cab: no drops on a glass that is not there)
    const gl = T().weatherFx.parts && T().weatherFx.parts.glass;
    if (gl && gl.mesh) gl.mesh.layers.set(v.startsWith('cab') ? 0 : 5);
    if (v.startsWith('cab')) {
      fx.free();
      if (fx.yaw0 == null || fx.yawOf !== e) { fx.run(2); fx.yaw0 = rig.yaw; fx.yawOf = e; }
      rig.yaw = fx.yaw0 + (v === 'cabL' ? 0.75 : v === 'cabR' ? -0.75 : 0); rig.pitch = v === 'cab' ? 0.06 : -0.12;
    } else fx.side(e, ...fx.views[v]);
    for (let i = 0; i < frames; i++) { e.train.throttleNotch = 8; fx.run(1, 1 / 30); }
  },
  // CPU cost of the effects, in ms a frame, over n frames (wraps the calls; works on old and new code)
  cpu(n = 120) {
    const W = T().weatherFx, tr = T().trains;
    let tw = 0, ts = 0, te = 0;
    const wu = W.update;
    W.update = (...a) => { const t0 = performance.now(); wu(...a); tw += performance.now() - t0; };
    return import('/src/gfx/particles.js').then((P) => P.FX.pool, () => null).then((pool) => {
      let pu = null, pe = null;
      if (pool) {
        pu = pool.update; pe = pool.emitTrain;
        pool.update = function (dt) { const t0 = performance.now(); pu.call(this, dt); ts += performance.now() - t0; };
        pool.emitTrain = function (a, b, c) { const t0 = performance.now(); pe.call(this, a, b, c); te += performance.now() - t0; };
      }
      for (let i = 0; i < n; i++) { if (fx.cur) fx.cur.train.throttleNotch = 8; fx.run(1, 1 / 60); }
      W.update = wu;
      if (pool) { delete pool.update; delete pool.emitTrain; }
      return { weather: +(tw / n).toFixed(4), smokeUpdate: +(ts / n).toFixed(4), smokeEmit: +(te / n).toFixed(4), live: pool ? pool.live : null, trains: tr.length };
    });
  },
  // GPU + draw cost of the effect meshes: frame time with them drawn against hidden, turn about
  onOff(rounds = 6, n = 20) {
    const ms = [];
    T().scene.traverse((o) => {
      const m = o.material;
      if (!m) return;
      if ((m.uniforms && (m.uniforms.tPuff || m.uniforms.uStreak || m.uniforms.uSlip || m.uniforms.uAmount)) || (o.isPoints && m.map && o.geometry.attributes.position.count <= 800 && o.geometry.attributes.position.count >= 600)
        || (o.geometry && o.geometry.attributes.aKind)) ms.push(o);
    });
    // (this Mac is often busy with other work, which only ever makes a frame slower: so the fastest
    // tenth of the frames in each state is the fair figure to compare, and the median is given too)
    const on = [], off = [], onLo = [], offLo = [];
    for (let r = 0; r < rounds; r++) {
      for (const m of ms) m.layers.set(0);
      let t = fx.time(n); on.push(t.median); onLo.push(t.p10);
      for (const m of ms) m.layers.set(5);
      t = fx.time(n); off.push(t.median); offLo.push(t.p10);
    }
    for (const m of ms) m.layers.set(0);
    const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
    const lo = (a) => Math.min(...a);
    return { meshes: ms.length, onFast: lo(onLo), offFast: lo(offLo), diffFast: +(lo(onLo) - lo(offLo)).toFixed(2),
      onMedian: med(on), offMedian: med(off), perf: T().gfx.perf() };
  },
  // GPU time, measured by the graphics card itself (timer queries), so a busy processor does not
  // spoil it: ms a frame for the effect meshes alone, and for the whole frame.
  async gpu(frames = 24) {
    const gl = T().renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return null;
    const ms = fx.fxMeshes();
    const qs = []; let open = null;
    for (const m of ms) {
      const b = m.onBeforeRender, a = m.onAfterRender;
      m.__b = b; m.__a = a;
      m.onBeforeRender = function (...x) { b.apply(this, x); if (!open) { open = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, open); } };
      m.onAfterRender = function (...x) { if (open) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(open); open = null; } a.apply(this, x); };
    }
    for (let i = 0; i < frames; i++) { if (fx.cur) fx.cur.train.throttleNotch = 8; fx.run(1, 1 / 60); }
    for (const m of ms) { m.onBeforeRender = m.__b; m.onAfterRender = m.__a; }
    const whole = [];
    for (let i = 0; i < frames; i++) {
      if (fx.cur) fx.cur.train.throttleNotch = 8;
      const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      fx.run(1, 1 / 60);
      gl.endQuery(ext.TIME_ELAPSED_EXT); whole.push(q);
    }
    const read = async (list) => {
      let sum = 0, got = 0;
      for (const q of list) {
        for (let k = 0; k < 40 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k++) await new Promise((r) => setTimeout(r, 30));
        if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { sum += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; got++; }
        gl.deleteQuery(q);
      }
      return { sum, got };
    };
    const e = await read(qs), w = await read(whole);
    return { effectsMs: +(e.sum / frames).toFixed(3), frameMs: +(w.sum / Math.max(1, w.got)).toFixed(2), draws: +(e.got / frames).toFixed(1),
      disjoint: gl.getParameter(ext.GPU_DISJOINT_EXT), perf: T().gfx.perf() };
  },
  // Draw cost of the effects on a busy machine: every other frame is drawn with the effect meshes hidden,
  // so slow drift in the machine's load hits both sides alike. Returns the mean difference, its
  // standard error, and both as a share of the frame. (The effects' own update code runs either way;
  // fx.cpu() times that.)
  paired(pairs = 150, dt = 1 / 60) {
    const ms = fx.fxMeshes(), gl = T().renderer.getContext(), px = new Uint8Array(4);
    const one = (layer) => {
      for (const m of ms) m.layers.set(layer);
      if (fx.cur) fx.cur.train.throttleNotch = 8;
      const t0 = performance.now();
      window.__tcnmDt = dt; T().step(); window.__tcnmDt = 0;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return performance.now() - t0;
    };
    const before = T().gfx.perf();
    const on = [], off = [], d = [];
    for (let i = 0; i < pairs; i++) {
      const first = i & 1;                       // swap the order each pair
      let a, b;
      if (first) { b = one(5); a = one(0); } else { a = one(0); b = one(5); }
      on.push(a); off.push(b); d.push(a - b);
    }
    for (const m of ms) m.layers.set(0);
    const mean = (x) => x.reduce((p, q) => p + q, 0) / x.length;
    const med = (x) => x.slice().sort((p, q) => p - q)[x.length >> 1];
    const md = mean(d), sd = Math.sqrt(mean(d.map((v) => (v - md) * (v - md))));
    const frame = med(off);
    return { pairs, meshes: ms.length, onMedian: +med(on).toFixed(2), offMedian: +frame.toFixed(2),
      diffMean: +md.toFixed(2), diffMedian: +med(d).toFixed(2), stdErr: +(sd / Math.sqrt(pairs)).toFixed(2),
      sharePct: +(100 * med(d) / frame).toFixed(1), sum: +d.reduce((p, q) => p + q, 0).toFixed(1), sumSq: +d.reduce((p, q) => p + q * q, 0).toFixed(1),
      canvas: T().renderer.domElement.width, perfBefore: before, perfAfter: T().gfx.perf() };
  },
  // Hold the picture at the quality level's full resolution, with occlusion on where the level has
  // it: the game's own governor lowers both when frames run slow, which would flatter any effect.
  fullRes() {
    const g = T().gfx, r = T().renderer;
    if (!g.__render) { g.__render = g.render; g.render = (dt) => g.composer.render(dt); }
    const ratio = g.perf().ofMax;
    r.setPixelRatio(ratio); g.composer.setPixelRatio(ratio); g.composer.setSize(window.innerWidth, window.innerHeight);
    if (g.gtao) g.gtao.enabled = true;
    return { ratio, occlusion: !!g.gtao, size: [r.domElement.width, r.domElement.height] };
  },
  fxMeshes() {
    const ms = [];
    T().scene.traverse((o) => {
      const m = o.material;
      if (!m) return;
      if ((m.uniforms && (m.uniforms.tPuff || m.uniforms.uStreak || m.uniforms.uSlip || m.uniforms.uAmount)) || (o.isPoints && m.map && o.geometry.attributes.position.count <= 800 && o.geometry.attributes.position.count >= 600)
        || (o.geometry && o.geometry.attributes.aKind)) ms.push(o);
    });
    return ms;
  },
  fxState() { return import('/src/gfx/particles.js').then((P) => P.FX); },
  // run n frames at a fixed step (drawn unless draw = false)
  run(n = 60, dt = 1 / 60, draw = true) {
    window.__tcnmDt = dt; window.__tcnmNoRender = !draw;
    for (let i = 0; i < n; i++) { if (!draw) T().scene.updateMatrixWorld(true); T().step(); }
    window.__tcnmNoRender = false; window.__tcnmDt = 0;
  },
  // frame time in ms: whole frame (game logic + draw + the GPU finishing), n frames
  // (frames are driven by hand, not by requestAnimationFrame, so it also works in a hidden tab)
  time(n = 120, dt = 1 / 60) {
    const gl = T().renderer.getContext();
    const px = new Uint8Array(4);
    const all = [];
    window.__tcnmFreeze = true;      // stop the game's own loop so frames are not counted twice
    window.__tcnmDt = dt;
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      T().step();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // waits for the GPU
      all.push(performance.now() - t0);
    }
    window.__tcnmDt = 0; window.__tcnmFreeze = false;
    all.sort((a, b) => a - b);
    const mean = all.reduce((a, b) => a + b, 0) / n;
    return { min: +all[0].toFixed(2), p10: +all[Math.floor(n * 0.1)].toFixed(2), median: +all[n >> 1].toFixed(2), mean: +mean.toFixed(2), p90: +all[Math.floor(n * 0.9)].toFixed(2), n,
      perf: T().gfx.perf() };
  },
  // time one function over many calls (ms per call)
  cost(fn, n = 200) {
    const t0 = performance.now();
    for (let i = 0; i < n; i++) fn();
    return +((performance.now() - t0) / n).toFixed(4);
  },
};
export default fx;
window.fx = fx;
