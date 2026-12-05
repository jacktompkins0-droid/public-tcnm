// dev/alaska-buildout-steps.mjs — steps for dev/alaska-check.mjs: go to each Alaska town, check it, picture it.
//
//   python3 -m http.server 8926 --bind 127.0.0.1
//   node dev/alaska-check.mjs --url http://127.0.0.1:8926/ --debug-port 9486 --steps dev/alaska-buildout-steps.mjs --shots /tmp/pics
//   ONLY=anchorage,healy  limits the pictures to some towns;  NIGHT=0 leaves the night pictures out;  CHECKS=0 the checks
//
// A view is [name, station, camera [along, out, height above the rail], target [along, out, height], sky].
// "along" and "out" are metres from the station along the track (north positive) and to its depot side.
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const night = process.env.NIGHT !== '0', checks = process.env.CHECKS !== '0';

const HELP = `(() => {
  const T = window.TCNM;
  const st = document.createElement('style'); st.textContent = 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}'; document.head.appendChild(st);
  for (const c of document.querySelectorAll('canvas')) if (c !== T.renderer.domElement) c.style.setProperty('visibility', 'hidden', 'important');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__ak = {
    P(id, al, out) { const a = T.alaska.fx.tracks.at[id], side = a.side || 1; return [a.x + a.dir.x * al + a.dir.z * side * out, a.z + a.dir.z * al - a.dir.x * side * out, a.y]; },
    async view(id, cam, tgt, sky, frames) {
      if (!T.alaska.fx) await T.alaska.goTo('anchorage');
      const c = this.P(id, cam[0], cam[1]), t = this.P(id, tgt[0], tgt[1]), sp = T.alaska.fx.spots[id];
      window.__tcnmFreeze = false; window.__tcnmDt = 1 / 60;
      T.weatherFx.setSky(sky || 'day');
      await T.alaska.goTo(sp);
      for (let i = 0; i < (frames || 240); i++) { T.step(); if (i % 20 === 19) await wait(20); }
      window.__tcnmFreeze = true;
      T.camera.position.set(c[0], c[2] + cam[2], c[1]); T.camera.lookAt(t[0], t[2] + tgt[2], t[1]);
      T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera);
      await wait(300);
      T.renderer.render(T.scene, T.camera);
      return { tris: T.renderer.info.render.triangles, calls: T.renderer.info.render.calls, night: +T.weatherFx.state.nightness.toFixed(2) };
    },
    // a port, in its own measure: metres along the quay from its middle, metres out toward the water, height above the quay
    async port(id, spot, cam, tgt, sky, frames) {
      if (!T.alaska.fx) await T.alaska.goTo('anchorage');
      const p = T.alaska.fx.ports[id], c = p.W(cam[0], cam[1]), t = p.W(tgt[0], tgt[1]);
      window.__tcnmFreeze = false; window.__tcnmDt = 1 / 60;
      T.weatherFx.setSky(sky || 'day');
      await T.alaska.goTo(T.alaska.fx.spots[spot]);
      for (let i = 0; i < (frames || 240); i++) { T.step(); if (i % 20 === 19) await wait(20); }
      window.__tcnmFreeze = true;
      T.camera.position.set(c[0], p.top + cam[2], c[1]); T.camera.lookAt(t[0], p.top + tgt[2], t[1]);
      T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera);
      await wait(300);
      T.renderer.render(T.scene, T.camera);
      const pl = T.player.group.position;
      return { tris: T.renderer.info.render.triangles, calls: T.renderer.info.render.calls, night: +T.weatherFx.state.nightness.toFixed(2), standsAboveQuay: +(pl.y - p.top).toFixed(2) };
    },
    // every built town: how near its solid things and its slabs come to any Alaska track, which solid things overlap, what floats
    check() {
      const fx = T.alaska.fx, tables = Object.entries(fx.tracks.lay), out = {};
      const P = new (T.camera.position.constructor)();
      const dTrack = (x, z) => { let best = 1e9, name = ''; for (const [n, tb] of tables) { const s = tb.closestS(x, z); tb.posAt(s, P); const d = Math.hypot(P.x - x, P.z - z); if (d < best) { best = d; name = n; } } return [best, name]; };
      const corners = (b, shrink = 0) => { const [x, z, yaw, hw, hd] = b, c = Math.cos(yaw), s = Math.sin(yaw), q = []; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]]) { const lx = u * (hw - shrink), lz = v * (hd - shrink); q.push([x + lx * c + lz * s, z - lx * s + lz * c]); } return q; };
      const overlap = (a, b) => {   // two turned rectangles (separating axes)
        const A = corners(a, 0.35).slice(0, 4), B = corners(b, 0.35).slice(0, 4);
        for (const R of [A, B]) for (let i = 0; i < 2; i++) { const ax = R[i + 1][0] - R[i][0], az = R[i + 1][1] - R[i][1]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A) { const d = p[0] * ax + p[1] * az; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const p of B) { const d = p[0] * ax + p[1] * az; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 < b0 || b1 < a0) return false; }
        return true;
      };
      for (const t of fx.towns.towns) {
        if (!t.built) continue;
        const S = t.built.S, r = { stats: t.built.stats, nearRail: [], overlaps: [] };
        let minB = 1e9, minW = 1e9;
        for (const b of S.blockers) { let m = 1e9, nm = ''; for (const q of corners(b)) { const [d, n] = dTrack(q[0], q[1]); if (d < m) { m = d; nm = n; } } minB = Math.min(minB, m); if (m < 2.0) r.nearRail.push(['blocker', +m.toFixed(2), nm, +b[3].toFixed(1), +b[4].toFixed(1)]); }
        for (const b of S.walkables) { let m = 1e9, nm = ''; for (const q of corners(b)) { const [d, n] = dTrack(q[0], q[1]); if (d < m) { m = d; nm = n; } } minW = Math.min(minW, m); if (m < 2.0) r.nearRail.push(['walkable', +m.toFixed(2), nm]); }
        const big = S.blockers.filter((b) => b[3] > 1.2 && b[4] > 1.2);
        for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) if (overlap(big[i], big[j])) r.overlaps.push([big[i].slice(0, 5).map((v) => +v.toFixed(1)), big[j].slice(0, 5).map((v) => +v.toFixed(1))]);
        r.minBlockerToRail = +minB.toFixed(2); r.minSlabToRail = +minW.toFixed(2);
        out[t.id] = r;
      }
      return out;
    },
    // stand the player on a platform and say how high they stand above the rail
    async standOn(id) {
      const fx = T.alaska.fx, sp = fx.spots[id], a = fx.tracks.at[id];
      window.__tcnmFreeze = false; window.__tcnmDt = 1 / 60;
      await T.alaska.goTo(sp);
      for (let i = 0; i < 90; i++) { T.step(); if (i % 30 === 29) await wait(20); }
      const p = T.player.group.position;
      return { id, aboveRail: +(p.y - a.y).toFixed(2), ground: +(T.heightAt(p.x, p.z) - a.y).toFixed(2) };
    },
  };
  return 'helpers ready';
})()`;

const VIEWS = [
  ['anchorage-depot-platform', 'anchorage', [-58, -9, 7], [-6, 14, 5]],
  ['anchorage-depot-street-side', 'anchorage', [44, 66, 9], [-4, 20, 5]],
  ['anchorage-downtown-from-the-air', 'anchorage', [-150, -60, 70], [0, 60, 6]],
  ['anchorage-engine-shop', 'anchorage', [-236, 14, 9], [-284, -30, 3]],
  ['talkeetna-depot', 'talkeetna', [-34, -8, 4.5], [2, 10, 2.5]],
  ['talkeetna-main-street', 'talkeetna', [33, 14, 3.2], [33, 90, 2.5]],
  ['denali-park-depot-and-visitor-centre', 'denali', [58, -12, 11], [0, 28, 3]],
  ['denali-park-bus-yard', 'denali', [102, 4, 7], [40, 28, 2.5]],
  ['healy-coal-loadout', 'healy', [-12, 18, 7], [-62, -14, 8]],
  ['healy-loadout-from-the-west', 'healy', [-112, -40, 9], [-58, -8, 8]],
  ['fairbanks-depot-platform', 'fairbanks', [-52, -9, 7], [-4, 14, 4]],
  ['fairbanks-depot-car-park-side', 'fairbanks', [40, 70, 8], [-2, 24, 4]],
  ['fairbanks-freight-shed', 'fairbanks', [-262, 12, 8], [-300, -34, 3]],
  ['seward-depot', 'seward', [-36, -9, 5], [2, 10, 2.5]],
  ['seward-fourth-avenue', 'seward', [22.5, 18, 3.4], [22.5, 96, 3]],
];
const NIGHT_VIEWS = new Set(['anchorage-depot-platform', 'anchorage-depot-street-side', 'anchorage-engine-shop', 'talkeetna-depot', 'denali-park-depot-and-visitor-centre', 'healy-coal-loadout', 'fairbanks-depot-car-park-side', 'seward-depot']);

// [name, port, the spot to go to, camera [along, out, height above the quay], target]
const PORT_VIEWS = [
  ['seward-port-from-the-water', 'seward', 'Seward dock', [-95, 150, 26], [0, 74, 8]],
  ['seward-port-quay-and-ship', 'seward', 'Seward dock', [-70, 62, 5], [10, 76, 9]],
  ['seward-port-dock-tracks', 'seward', 'Seward dock', [-60, -2, 9], [10, 30, 3]],
  ['whittier-port-from-the-water', 'whittier', 'Whittier dock', [-100, 150, 28], [-10, 60, 10]],
  ['whittier-port-and-begich-towers', 'whittier', 'Whittier dock', [70, 60, 14], [-30, -30, 14]],
];
const PORT_NIGHT = new Set(['seward-port-from-the-water', 'whittier-port-and-begich-towers']);

const steps = [{ name: 'helpers', js: HELP }, { name: 'go', js: `window.TCNM.alaska.goTo('anchorage').then((ok) => ({ ok, stations: window.TCNM.alaska.fx.towns.stations, failed: String(window.TCNM.alaska.failed || '') }))`, wait: 500 }];
for (const [name, id, cam, tgt] of VIEWS) {
  if (only && !only.includes(id)) continue;
  steps.push({ name, js: `window.__ak.view('${id}', ${JSON.stringify(cam)}, ${JSON.stringify(tgt)}, 'day')`, shot: name + '.png', wait: 400 });
  if (night && NIGHT_VIEWS.has(name)) steps.push({ name: name + '-night', js: `window.__ak.view('${id}', ${JSON.stringify(cam)}, ${JSON.stringify(tgt)}, 'night', 120)`, shot: name + '-night.png', wait: 400 });
}
for (const [name, id, spot, cam, tgt] of PORT_VIEWS) {
  if (only && !only.includes(id + '-port')) continue;
  steps.push({ name, js: `window.__ak.port('${id}', '${spot}', ${JSON.stringify(cam)}, ${JSON.stringify(tgt)}, 'day')`, shot: name + '.png', wait: 400 });
  if (night && PORT_NIGHT.has(name)) steps.push({ name: name + '-night', js: `window.__ak.port('${id}', '${spot}', ${JSON.stringify(cam)}, ${JSON.stringify(tgt)}, 'night', 120)`, shot: name + '-night.png', wait: 400 });
}
if (checks) {
  steps.push({ name: 'checks', js: `JSON.stringify(window.__ak.check())` });
  for (const id of ['anchorage', 'talkeetna', 'denali', 'healy', 'fairbanks', 'seward']) if (!only || only.includes(id)) steps.push({ name: 'stand-' + id, js: `window.__ak.standOn('${id}')` });
}
export default steps;
