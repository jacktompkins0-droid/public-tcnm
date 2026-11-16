// dev/gfxbench.js — a small test rig for graphics work. Not loaded by the game.
// In the console of a running game:  const B = (await import('/dev/gfxbench.js')).default;
//   B.look(px, py, pz, tx, ty, tz)   hold the camera at a spot (B.free() gives it back)
//   B.foot(x, z, yaw, pitch)         stand a camera at eye height on the ground there
//   B.ride(table, s, side, up)       sit at a train window at distance s along a track table
//   B.settle(n)                      run n frames so streaming and culling catch up
//   B.time(n)                        median milliseconds for a whole frame, GPU included (gl.finish)
//   B.timeRide(table, s0, speed, n)  the same while moving along a track at `speed` m/s
const T = window.TCNM;
const THREE_V = T.camera.position.constructor;
let hold = null;
const rigUpdate = T.rig.update.bind(T.rig);
T.rig.update = (...a) => {
  rigUpdate(...a);
  if (hold) { T.camera.position.set(hold[0], hold[1], hold[2]); T.camera.lookAt(hold[3], hold[4], hold[5]); T.camera.updateMatrixWorld(); }
};
const _p = new THREE_V(), _t = new THREE_V();
const gl = T.renderer.getContext();

function step() { T.step(); }
const B = {
  look(px, py, pz, tx, ty, tz) { hold = [px, py, pz, tx, ty, tz]; return hold; },
  free() { hold = null; },
  foot(x, z, yaw = 0, pitch = -0.08, eye = 1.7) {
    const y = T.groundHeightAt(x, z) + eye;
    return B.look(x, y, z, x + Math.sin(yaw) * Math.cos(pitch) * 10, y + Math.sin(pitch) * 10, z + Math.cos(yaw) * Math.cos(pitch) * 10);
  },
  // a seat by the window: `side` metres to the right of the track centre, `up` above the rail, looking
  // out at `ang` radians from straight ahead (1.0 is a natural glance out of the window)
  ride(table, s, side = 1.2, up = 2.6, ang = 1.0, pitch = -0.1) {
    table.posAt(s, _p); table.tanAt(s, _t);
    const l = Math.hypot(_t.x, _t.z) || 1, fx = _t.x / l, fz = _t.z / l, rx = -fz, rz = fx;
    const sg = Math.sign(side) || 1, c = Math.cos(ang), sn = Math.sin(ang) * sg;
    const dx = fx * c + rx * sn, dz = fz * c + rz * sn;
    const px = _p.x + rx * side, py = _p.y + up, pz = _p.z + rz * side;
    return B.look(px, py, pz, px + dx * 10, py + Math.sin(pitch) * 10, pz + dz * 10);
  },
  settle(n = 40) {
    const f = window.__tcnmFreeze; window.__tcnmFreeze = true;
    for (let i = 0; i < n; i++) step();
    window.__tcnmFreeze = f;
  },
  // n frames, each timed with the GPU's work included; `each(i)` may move the camera before frame i
  raw(n = 120, each = null) {
    const f = window.__tcnmFreeze, d = window.__tcnmDt;
    window.__tcnmFreeze = true; window.__tcnmDt = 1 / 60;
    B.noGovernor();
    for (let i = 0; i < 10; i++) { if (each) each(i - 10); step(); }
    gl.finish();
    const ms = [];
    for (let i = 0; i < n; i++) {
      if (each) each(i);
      const t0 = performance.now();
      step(); gl.finish();
      ms.push(performance.now() - t0);
    }
    window.__tcnmFreeze = f; window.__tcnmDt = d;
    return ms;
  },
  // the game lowers its own resolution when frames are slow; while timing, draw without that governor
  noGovernor() { if (!T.gfx.__plain) { T.gfx.__plain = true; T.gfx.render = (dt) => T.gfx.composer.render(dt); } },
  stats(ms) {
    ms = ms.slice().sort((a, b) => a - b);
    const n = ms.length, r = (v) => +v.toFixed(2);
    return { p10: r(ms[Math.floor(n * 0.1)]), median: r(ms[n >> 1]), mean: r(ms.reduce((a, b) => a + b, 0) / n), p95: r(ms[Math.floor(n * 0.95)]), max: r(ms[n - 1]) };
  },
  time(n = 120, each = null) { return { ...B.stats(B.raw(n, each)), ...T.gfx.perf() }; },
  // Other programs share this GPU, so two timings a minute apart cannot be compared. This switches the
  // thing under test off and on every other frame, and compares the two sets of frames: what it adds at
  // the 10th percentile (the least disturbed frames) and at the median.
  pair(set, each = null, n = 300) {
    const f = window.__tcnmFreeze, d = window.__tcnmDt;
    window.__tcnmFreeze = true; window.__tcnmDt = 1 / 60;
    B.noGovernor();
    const off = [], on = [];
    for (let i = -12; i < n; i++) {
      const isOn = (i & 1) === 1;
      set(isOn);
      if (each) each(i >> 1);
      const t0 = performance.now();
      step(); gl.finish();
      if (i >= 0) (isOn ? on : off).push(performance.now() - t0);
    }
    set(true);
    window.__tcnmFreeze = f; window.__tcnmDt = d;
    const a = B.stats(off), b = B.stats(on), r = (v) => +v.toFixed(2);
    return { off_p10: a.p10, on_p10: b.p10, adds_p10: r(b.p10 - a.p10), off_med: a.median, on_med: b.median, adds_med: r(b.median - a.median), pct_p10: r(100 * (b.p10 - a.p10) / a.p10), pct_med: r(100 * (b.median - a.median) / a.median) };
  },
  water(show) { for (const o of B.waters()) o.visible = show; },
  waters() {
    if (!B._waters) { B._waters = []; T.scene.traverse((o) => { if (o.material && o.material.userData && o.material.userData.isWater && o.visible) B._waters.push(o); }); }
    return B._waters;
  },
  // What the ground cover costs: drawing it (on against off, frame about), the work of keeping it filled
  // (the update call, timed), and redrawing the two ground maps (how often, how long).
  // What the water costs: drawn against not drawn. Run on the old code too and compare.
  bench(modes = ['full', 'floor']) {
    T.weatherFx.holdDry(true); T.weatherFx.setSky('day');
    const out = {}, gf = window.__groundFx, cover = gf && gf.cover;
    const ride = (table, s0, v, side) => (i) => B.ride(table, s0 + (i + 10) * v / 60, side);
    let upd = [];
    if (gf && !gf.__timed) {
      gf.__timed = true;
      const u = gf.update;
      gf.update = (c, dt) => { const t0 = performance.now(); u(c, dt); upd.push(performance.now() - t0); };
    }
    const show = (v) => { if (cover) cover.plants.visible = cover.stones.visible = v; };
    const coverRun = (each, n) => {
      upd = [];
      const m0 = gf ? { ...gf.maps.stats } : null;
      const r = B.pair(show, each, n);
      if (gf) {
        const u = B.stats(upd), frames = upd.length;
        r.update_med = u.median; r.update_mean = u.mean; r.update_max = u.max;
        r.maps = `${gf.maps.stats.height - m0.height} height, ${gf.maps.stats.mask - m0.mask} mask redraws in ${frames} frames`;
      }
      return r;
    };
    for (const mode of modes) {
      const o = out[mode] = { pin: B.pin(mode) };
      const full = mode === 'full';
      if (cover) {
        B.VIEWS.tx_foot(); B.settle(60); B.pin(mode); o.cover_tx_foot = coverRun(null, 240);
        B.ride(T.tableWB, 500, 1.3); B.settle(30); B.pin(mode); o.cover_tx_ride40 = coverRun(ride(T.tableWB, 500, 40, 1.3), 300);
        if (full) {
          B.ride(T.tableWB, 1300, -1.3); B.settle(30); B.pin(mode); o.cover_desert_ride40 = coverRun(ride(T.tableWB, 1300, 40, -1.3), 300);
          B.ride(B.ds, 2800, -1.2); B.settle(30); B.pin(mode); o.cover_meadow_ride15 = coverRun(ride(B.ds, 2800, 15, -1.2), 300);
        }
      } else if (gf) {
        B.ride(T.tableWB, 500, 1.3); B.settle(30); B.pin(mode); o.maps_tx_ride40 = coverRun(ride(T.tableWB, 500, 40, 1.3), 300);
      }
      B.VIEWS.river_tx(); B.settle(60); B.pin(mode); B._waters = null; o.water_river_tx = B.pair(B.water, null, 240);
      B.VIEWS.river_ds(); B.settle(60); B.pin(mode); B._waters = null; o.water_river_ds = B.pair(B.water, null, 240);
      o.pinEnd = { ratio: T.renderer.getPixelRatio(), ao: T.gfx.gtao ? T.gfx.gtao.enabled : false };
    }
    out.heapMB = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null;
    const m = T.renderer.info.memory; out.geometries = m.geometries; out.textures = m.textures;
    if (gf) out.groundFx = { memoryMB: gf.memoryMB, maps: gf.maps.stats, cover: cover ? cover.stats : null };
    return out;
  },
  // save the picture on screen (dev server with a POST handler only): B.shot('name.jpg')
  async shot(name, q = 0.86, maxW = 1280) {
    B.settle(1);
    const src = T.renderer.domElement, k = Math.min(1, maxW / src.width);
    const cv = document.createElement('canvas');
    cv.width = Math.round(src.width * k); cv.height = Math.round(src.height * k);
    const c = cv.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(src, 0, 0, cv.width, cv.height);
    await fetch('/shot/' + name, { method: 'POST', body: cv.toDataURL('image/jpeg', q) });
    return name;
  },
  // save a result as a file beside the pictures (dev server with a POST handler only)
  async post(name, obj) { await fetch('/shot/' + name, { method: 'POST', body: 'x,' + btoa(unescape(encodeURIComponent(JSON.stringify(obj, null, 1)))) }); return name; },
  // the Durango & Silverton as a table the rig can ride (s = metres from Durango)
  ds: { posAt(s, o) { const p = T.dsRail.at(s); return o.set(p[0], p[1], p[2]); }, tanAt(s, o) { const d = T.dsRail.dirAt(s); return o.set(d.x, 0, d.z); } },
  // the standard pictures: grassland, desert, badlands, the canyon, two rivers
  VIEWS: {
    tx_ride: () => B.ride(T.tableWB, 700, 1.3),
    tx_foot: () => B.foot(1100, -120, 1.0),
    desert_ride: () => B.ride(T.tableWB, 1500, -1.3),
    badlands_foot: () => B.foot(-420, 1230, 2.2),
    canyon_ride: () => B.ride(B.ds, 4600, 1.2, 2.6, 0.7),
    meadow_ride: () => B.ride(B.ds, 3000, -1.2, 2.6, 0.9, -0.12),
    river_tx: () => B.look(640, 7.5, -522, 700, 3, -548),
    river_ds: () => B.ride(B.ds, 5700, 1.2, 2.6, 0.9, -0.25),
  },
  async shootAll(prefix, skies = ['day', 'sunset']) {
    T.weatherFx.holdDry(true);
    for (const sky of skies) {
      T.weatherFx.setSky(sky);
      for (const k of Object.keys(B.VIEWS)) { B.VIEWS[k](); B.settle(100); B.pin('full'); await B.shot(`${prefix}_${sky}_${k}.jpg`); }
    }
    return 'done';
  },
  // The game lowers its own resolution and drops occlusion when frames are slow, so a timing depends
  // on what happened before it. pin('full') puts both at the tier's full setting, pin('floor') at the
  // lowest the governor goes; time with both so before and after are like for like.
  pin(mode) {
    const g = T.gfx, full = mode === 'full';
    T.renderer.setPixelRatio(full ? Math.min(window.devicePixelRatio || 1, g.perf().ofMax) : 0.6);
    if (g.gtao) g.gtao.enabled = full;
    window.dispatchEvent(new Event('resize'));
    return { ratio: T.renderer.getPixelRatio(), ao: g.gtao ? g.gtao.enabled : false };
  },
};
window.B = B;
export default B;
