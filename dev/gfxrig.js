// dev/gfxrig.js — a test rig for graphics work. Not part of the game.
// In the game's console:   const rig = await import('/dev/gfxrig.js');
//   rig.boot()                            hide the panels, hold the picture, pin the drawing resolution
//   await rig.go(x, z)                    put the player there and let the world settle
//   rig.sky('day' | 'sunset' | 'night')   pin the hour
//   rig.look([x,y,z], [x,y,z], fov)       hold the picture and draw it from any viewpoint (full post-processing)
//   rig.car(i, c, [dx,dy,dz], [tx,ty,tz]) the same, relative to car c of TCNM.trains[i] (moves with the train)
//   await rig.view('steam')               one of the named VIEWS below
//   rig.bench(n)                          stopwatch: median / mean milliseconds a frame for the held view
//   rig.ab2(rounds, n)                    stopwatch, surface detail off against on, interleaved
//   await rig.gpuAB(rounds, n)            GPU timer queries, off against on, interleaved
//   await rig.gpuTime(n)                  GPU timer queries for the view as it stands
//   await rig.tour('tag')                 save every view, detail off and on, to a local saver on port 8432
// If the page is in a hidden pane the browser stops sending animation frames and the game never finishes
// loading; before starting the game, run:
//   window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
const T = () => window.TCNM;

let PIN = 0;      // the drawing resolution to hold (the game lowers its own when frames run slow)
function draw() {
  const t = T();
  if (PIN && Math.abs(t.renderer.getPixelRatio() - PIN) > 0.001) { t.renderer.setPixelRatio(PIN); window.dispatchEvent(new Event('resize')); }
  t.camera.updateMatrixWorld(true);
  t.gfx.composer.render(0);
}

// hide the page's panels, pin the drawing resolution
export function boot(ratio = 2) {
  const t = T();
  document.querySelectorAll('body > *').forEach((e) => { if (e.tagName !== 'CANVAS' && e.tagName !== 'SCRIPT') e.style.visibility = 'hidden'; });
  window.__tcnmFreeze = true;
  PIN = ratio;
  t.renderer.setPixelRatio(ratio);
  window.dispatchEvent(new Event('resize'));
  return t.renderer.getPixelRatio();
}

export function sky(mode) {
  const t = T();
  t.weatherFx.setSky(mode);          // note: the game remembers this (localStorage 'tcnm_sky'); set 'auto' when done
  window.__tcnmFreeze = false; window.__tcnmDt = 1 / 60;
  for (let i = 0; i < 8; i++) t.step();
  window.__tcnmFreeze = true;
}

export async function go(x, z, steps = 30) {
  const t = T();
  window.__tcnmFreeze = true; window.__tcnmDt = 1 / 60;
  const g = t.player.group;
  g.position.set(x, t.groundHeightAt(x, z, 1e4) + 0.1, z);
  for (let i = 0; i < steps; i++) { t.step(); if (i % 10 === 9) await new Promise((r) => setTimeout(r, 30)); }
  return g.position.toArray().map((v) => +v.toFixed(1));
}

export function look(p, q, fov = 45) {
  const t = T();
  window.__tcnmFreeze = true;
  t.camera.fov = fov; t.camera.updateProjectionMatrix();
  t.camera.position.set(p[0], p[1], p[2]);
  t.camera.lookAt(q[0], q[1], q[2]);
  draw(); draw();
}

export function carGroup(i, c = 0) {
  const car = T().trains[i].train.cars[c];
  return car.group || car.mesh;
}

export function car(i, c, off, tgt = [0, 1.8, 0], fov = 40) {
  const g = carGroup(i, c);
  g.updateMatrixWorld(true);
  const V = g.position.constructor;
  const p = g.localToWorld(new V(off[0], off[1], off[2]));
  const q = g.localToWorld(new V(tgt[0], tgt[1], tgt[2]));
  look(p.toArray(), q.toArray(), fov);
  return p.toArray().map((v) => +v.toFixed(1));
}

// ---- timing -----------------------------------------------------------------------------------
export function bench(n = 90) {
  const t = T();
  const gl = t.renderer.getContext();
  const px = new Uint8Array(4);
  const ms = [];
  for (let i = 0; i < 8; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  for (let i = 0; i < n; i++) {
    const a = performance.now();
    draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // waits for the GPU
    ms.push(performance.now() - a);
  }
  ms.sort((a, b) => a - b);
  const info = t.renderer.info;
  return {
    median: +ms[n >> 1].toFixed(2), mean: +(ms.reduce((a, b) => a + b, 0) / n).toFixed(2), p10: +ms[Math.floor(n * 0.1)].toFixed(2),
    ratio: t.renderer.getPixelRatio(), size: [innerWidth, innerHeight], programs: info.programs.length, textures: info.memory.textures,
  };
}

// Stopwatch A/B for a busy machine: switch the surface detail off / on every few frames and compare each
// neighbouring pair, so slow drifts in load cancel. Returns the median of on/off over the rounds, in percent.
export function ab2(rounds = 12, n = 6) {
  const t = T(), S = window.TCNM_SURFACE, was = S.on, gl = t.renderer.getContext(), px = new Uint8Array(4);
  const run = (on) => {
    S.set(on); draw(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const ms = [];
    for (let i = 0; i < n; i++) { const a = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - a); }
    ms.sort((a, b) => a - b);
    return ms[n >> 1];
  };
  const off = [], on = [], ratio = [];
  for (let r = 0; r < rounds; r++) {
    const first = r % 2 === 0;                 // alternate which goes first
    const a = run(!first), b = run(first);
    const o = first ? a : b, w = first ? b : a;
    off.push(o); on.push(w); ratio.push(w / o);
  }
  S.set(was); draw();
  const med = (v) => v.slice().sort((a, b) => a - b)[v.length >> 1];
  return { off: +med(off).toFixed(1), on: +med(on).toFixed(1), pct: +((med(ratio) - 1) * 100).toFixed(1), minOff: +Math.min(...off).toFixed(1), minOn: +Math.min(...on).toFixed(1) };
}

// GPU time of one frame (EXT_disjoint_timer_query_webgl2), off against on, interleaved, frames sent back to back.
export async function gpuAB(rounds = 8, n = 4) {
  const t = T(), S = window.TCNM_SURFACE, was = S.on, gl = t.renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) return { error: 'no timer queries here' };
  const qs = { off: [], on: [] };
  for (let r = 0; r < rounds; r++) {
    for (const on of r % 2 ? [true, false] : [false, true]) {
      S.set(on); draw(); draw();
      for (let i = 0; i < n; i++) {
        const q = gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT, q); draw(); gl.endQuery(ext.TIME_ELAPSED_EXT);
        qs[on ? 'on' : 'off'].push(q);
      }
    }
    await new Promise((res) => setTimeout(res, 0));
  }
  S.set(was); draw(); gl.flush();
  const read = async (list) => {
    const out = [];
    for (const q of list) {
      for (let k = 0; k < 200 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k++) await new Promise((res) => setTimeout(res, 10));
      if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) out.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
    return out.sort((a, b) => a - b);
  };
  const off = await read(qs.off), on = await read(qs.on);
  const med = (v) => v[v.length >> 1], lo = (v) => v[Math.floor(v.length * 0.25)];
  return {
    offMs: +med(off).toFixed(2), onMs: +med(on).toFixed(2), pct: +((med(on) / med(off) - 1) * 100).toFixed(1),
    q1Off: +lo(off).toFixed(2), q1On: +lo(on).toFixed(2), pctQ1: +((lo(on) / lo(off) - 1) * 100).toFixed(1),
    minOff: +off[0].toFixed(2), minOn: +on[0].toFixed(2), pctMin: +((on[0] / off[0] - 1) * 100).toFixed(1),
    n: [off.length, on.length], disjoint: gl.getParameter(ext.GPU_DISJOINT_EXT),
  };
}

// GPU milliseconds for the held view as it stands (no switching, each frame's result waited for):
// [lowest, lower quartile, median] of n frames
export async function gpuTime(n = 30) {
  const t = T(), gl = t.renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) return { error: 'no timer queries here' };
  for (let i = 0; i < 4; i++) draw();
  const out = [];
  for (let i = 0; i < n; i++) {
    const q = gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q); draw(); gl.endQuery(ext.TIME_ELAPSED_EXT);
    gl.flush();
    for (let k = 0; k < 300 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k++) await new Promise((res) => setTimeout(res, 4));
    if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) out.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
    gl.deleteQuery(q);
  }
  out.sort((a, b) => a - b);
  return [+out[0].toFixed(2), +out[Math.floor(out.length / 4)].toFixed(2), +out[out.length >> 1].toFixed(2)];
}

// ---- pictures ---------------------------------------------------------------------------------
// the views used for the surface-detail before / after pictures (docs/gfx-surface-detail.md)
export const VIEWS = {
  steam:   { at: [-4500, -1140], car: [62, 0, [5, 2.6, 5], [0, 1.9, 0.5]] },
  diesel:  { at: [-4500, -1140], car: [60, 0, [5, 2.6, 7], [0, 1.9, 2]] },
  coach:   { at: [-4500, -1140], car: [66, 1, [3.2, 2.2, 3], [0, 1.6, 0.5]] },
  rails:   { at: [-4500, -1140], look: [[-4497, 46.9, -1139], [-4503, 45.6, -1143.5], 50] },
  brick:   { at: [-4800, -1235], look: [[-4782, 50, -1206], [-4797, 51, -1222], 50] },
  city:    { at: [1840, 530], look: [[1843, 3.9, 533], [1820, 6.2, 518], 60] },
  trestle: { at: [-1125, -310], look: [[-1115, 12, -330], [-1131, 13, -319], 60] },
};
let here = '';
export async function view(name) {
  const v = VIEWS[name];
  const key = v.at.join();
  if (key !== here) { await go(v.at[0], v.at[1], 50); here = key; }
  if (v.car) car(...v.car); else look(...v.look);
}

// Send the picture on screen to a local saver: any tiny server on 127.0.0.1:8432 that answers
// POST /save?name=x by writing the body to x.jpg (and allows this page's origin).
export async function save(name) {
  draw();
  const blob = await new Promise((r) => T().renderer.domElement.toBlob(r, 'image/jpeg', 0.92));
  const res = await fetch('http://127.0.0.1:8432/save?name=' + name, { method: 'POST', body: blob });
  return res.ok;
}

// every view, detail off then on, under the sky as it is
export async function tour(tag, names = Object.keys(VIEWS)) {
  const S = window.TCNM_SURFACE, done = [], base = S.on;       // on Medium (detail off) only the 'off' picture is taken
  for (const n of names) {
    await view(n);
    for (const on of [false, true]) {
      if (!base && on) continue;
      if (S.on !== on) S.set(on);
      await view(n);
      if (await save(`${n}_${tag}_${on ? 'on' : 'off'}`)) done.push(n + (on ? '+' : '-'));
    }
  }
  if (S.on !== base) S.set(base);
  return done;
}
