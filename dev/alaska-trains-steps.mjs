// dev/alaska-trains-steps.mjs — steps for dev/alaska-check.mjs: the Alaska Railroad's trains, loops and timetable.
//
//   python3 -m http.server 8926 --bind 127.0.0.1
//   node dev/alaska-check.mjs --url http://127.0.0.1:8926/ --debug-port 9486 --steps dev/alaska-trains-steps.mjs --shots /tmp/pics
//   ONLY=check,loops,night  limits what is run
//
// What it proves in the loaded game: the region builds with no error; every train of the timetable is on the
// rails with every car coupled to the next (no car off the track, none left behind, none overlapping); the
// trains have moved after a few minutes and after the player was "away"; only engines carry lights at night;
// and it takes a picture from the air of every turning loop and passing siding, with the land under it.
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !only || only.includes(k);

const HELP = `(() => {
  const T = window.TCNM;
  const st = document.createElement('style'); st.textContent = 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}'; document.head.appendChild(st);
  for (const c of document.querySelectorAll('canvas')) if (c !== T.renderer.domElement) c.style.setProperty('visibility', 'hidden', 'important');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const V = T.camera.position.clone();
  window.__ak2 = {
    wait,
    async run(frames, dt, blind) { window.__tcnmFreeze = false; window.__tcnmDt = dt || 1 / 30; window.__tcnmNoRender = !!blind; for (let i = 0; i < frames; i++) { if (blind) T.scene.updateMatrixWorld(true); T.step(); if (i % 20 === 19) await wait(5); } window.__tcnmNoRender = false; },
    // look at (x, z) from the air: the camera up metres above and back metres to the south-west
    async air(x, z, up, back, sky, frames) {
      T.weatherFx.setSky(sky || 'day');
      await T.alaska.goTo({ x, z });
      await this.run(frames || 40);
      window.__tcnmFreeze = true;
      const y = T.heightAt(x, z);
      T.camera.position.set(x - back * 0.6, y + up, z - back * 0.8); T.camera.lookAt(x, y, z);
      T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera);
      await wait(400);
      T.renderer.render(T.scene, T.camera);
      return { tris: T.renderer.info.render.triangles, y: +y.toFixed(1) };
    },
    // every Alaska train: is each car on its table's rails, and coupled to the next one?
    trains() {
      const out = [];
      for (const e of T.trains) {
        if (!e.alaska) continue;
        const tr = e.train, tab = tr.track || tr._track, row = { name: tr.name, cars: tr.cars.length, engines: tr.cars.filter((c) => c.isLoco).length, len: +tr.length.toFixed(1), v: +tr.v.toFixed(1) };
        let off = 0, gapMin = 1e9, gapMax = 0, bad = 0;
        tr.place();
        for (let i = 0; i < tr.cars.length; i++) {
          const c = tr.cars[i], g = c.group.position;
          if (!isFinite(g.x + g.y + g.z) || !c.group.parent || c.group.visible === false && false) { bad++; continue; }
          let s = tr.sFront - tr.carOffsets[i]; if (!tab.open) s = ((s % tab.L) + tab.L) % tab.L;
          tab.posAt(s, V); off = Math.max(off, Math.hypot(V.x - g.x, V.z - g.z), Math.abs(V.y - g.y));
          if (i) { const p = tr.cars[i - 1], d = g.distanceTo(p.group.position) - (c.length + p.length) / 2; gapMin = Math.min(gapMin, d); gapMax = Math.max(gapMax, d); }
        }
        row.worstOffRail = +off.toFixed(2); row.coupling = tr.cars.length > 1 ? [+gapMin.toFixed(2), +gapMax.toFixed(2)] : null; row.bad = bad;
        row.railAboveGround = +(tr.cars[0].group.position.y - T.heightAt(tr.cars[0].group.position.x, tr.cars[0].group.position.z)).toFixed(2);
        out.push(row);
      }
      return out;
    },
  };
  return 'ok';
})()`;

const steps = [{ name: 'help', js: HELP }];
if (!want('check')) steps.push({ name: 'go to Alaska', js: `(async () => { await window.TCNM.alaska.goTo('anchorage'); return !!window.TCNM.alaska.fx; })()` });
if (want('check')) steps.push(
  { name: 'go to Anchorage', js: `(async () => { await window.TCNM.alaska.goTo('anchorage'); await __ak2.run(40); const fx = window.TCNM.alaska.fx; return { built: !!fx, ms: fx && fx.buildMs, clock: Math.round(fx.ops.now), failed: String(window.TCNM.alaska.failed || ''), errors: fx.ops.errors }; })()` },
  { name: 'trains on the rails and coupled', js: `__ak2.trains()` },
  { name: 'where they are', js: `window.TCNM.alaska.fx.ops.rows().map((r) => [r.id, r.where, Math.round(r.s), +r.v.toFixed(1)])` },
  { name: 'three minutes later', js: `(async () => { await __ak2.run(720, 0.25, true); const fx = window.TCNM.alaska.fx; return { rows: fx.ops.rows().map((r) => [r.id, r.where, Math.round(r.s), +r.v.toFixed(1)]), errors: fx.ops.errors, trains: __ak2.trains().map((t) => [t.name, t.worstOffRail, t.coupling, t.bad]) }; })()` },
  { name: 'away for an hour (the clock runs on, the trains catch up)', js: `(async () => { const A = window.TCNM.alaska, before = A.fx.ops.rows().map((r) => r.trips); A.clock += 3600; await __ak2.run(5); return { clock: Math.round(A.fx.ops.now), tripsBefore: before, tripsAfter: A.fx.ops.rows().map((r) => r.trips), trains: __ak2.trains().map((t) => [t.name, t.worstOffRail, t.coupling, t.bad]), errors: A.fx.ops.errors }; })()` },
  { name: 'timetable', js: `window.TCNM.alaska.timetable(1200).slice(0, 12).map((r) => r.inSec + ' s  ' + r.train + '  ' + r.from + ' to ' + r.to)` },
);
if (want('loops')) {
  for (const id of ['anchorageNorth', 'anchorageSouth', 'fairbanks', 'nenana', 'healy', 'seward', 'whittier']) steps.push({
    name: 'loop ' + id, shot: 'loop-' + id + '.png',
    js: `(async () => { const q = window.TCNM.alaska.fx.tracks.loops['${id}'], t = q.track, P = window.TCNM.camera.position.clone(); let x = 0, z = 0, n = 0, worst = 0; for (let s = 0; s < t.L; s += 10) { t.posAt(s, P); x += P.x; z += P.z; n++; } const r = await __ak2.air(x / n, z / n, 190, 150); for (let s = 0; s < t.L; s += 5) { t.posAt(s, P); worst = Math.max(worst, Math.abs(window.TCNM.heightAt(P.x, P.z) - P.y + 0.6)); } return { ...r, length: Math.round(t.L), worstGroundToRail: +worst.toFixed(2) }; })()`,
  });
  for (const id of ['hurricane', 'twentymile', 'girdwood']) steps.push({
    name: 'siding ' + id, shot: 'siding-' + id + '.png',
    js: `(async () => { const a = window.TCNM.alaska.fx.tracks.at['${id}']; return __ak2.air(a.x, a.z, 120, 170); })()`,
  });
}
if (want('night')) steps.push(
  { name: 'night: the ship cars on the Seward dock carry no lights', shot: 'night-seward-dock.png',
    js: `(async () => { const T = window.TCNM, fx = T.alaska.fx, e = fx.ops.ships.seward && fx.ops.ships.seward.entry; if (!e) return 'no ship cars'; const g = e.train.cars[0].group.position; T.weatherFx.setSky('night'); await T.alaska.goTo({ x: g.x + 6, z: g.z }); await __ak2.run(120); window.__tcnmFreeze = true; T.camera.position.set(g.x + 14, g.y + 4, g.z + 40); T.camera.lookAt(g.x, g.y + 2, g.z); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); await __ak2.wait(400); T.renderer.render(T.scene, T.camera); return { noLights: !!e.noLights, firstCarIsLoco: e.train.cars[0].isLoco, cars: e.train.cars.length }; })()` },
  { name: 'night: a train (engine lit, cars not)', shot: 'night-train.png',
    js: `(async () => { const T = window.TCNM, u = T.alaska.fx.ops.units.find((q) => q.id === 'coastal'), g = u.train.cars[0].group.position; await T.alaska.goTo({ x: g.x + 8, z: g.z }); await __ak2.run(60); window.__tcnmFreeze = true; const p = u.train.cars[0].group.position, f = new T.camera.position.constructor(0, 0, 1).applyQuaternion(u.train.cars[0].group.quaternion); T.camera.position.set(p.x + f.x * 45 + f.z * 9, p.y + 3.5, p.z + f.z * 45 - f.x * 9); T.camera.lookAt(p.x - f.x * 30, p.y + 2, p.z - f.z * 30); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); await __ak2.wait(400); T.renderer.render(T.scene, T.camera); T.weatherFx.setSky('day'); return { carsMarkedEngine: u.train.cars.map((c) => !!c.isLoco) }; })()` },
);
if (want('works')) {
  steps.push({ name: 'track gangs found', js: `window.TCNM.alaska.fx.works.gangs.map((g) => [g.id, Math.round(g.x), Math.round(g.z), g.side])` });
  for (const [i, near] of [[0, 1], [3, 0.45]]) steps.push({ name: 'track gang ' + (i + 1), shot: 'gang-' + (i + 1) + '.png',
    js: `(async () => { const T = window.TCNM, g = T.alaska.fx.works.gangs[${i}]; if (!g) return 'none'; T.weatherFx.setSky('day'); await T.alaska.goTo({ x: g.x + 4 * g.side, z: g.z }); await __ak2.run(60); window.__tcnmFreeze = true; const y = T.heightAt(g.x, g.z); T.camera.position.set(g.x + (9 + 25 * ${near}) * g.side, y + 1 + 8 * ${near}, g.z - 6 - 24 * ${near}); T.camera.lookAt(g.x + 9 * g.side, y + 1.5, g.z - 6); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); await __ak2.wait(400); T.renderer.render(T.scene, T.camera); return { built: !!g.built }; })()` });
  steps.push({ name: 'power plant', shot: 'power-plant.png',
    js: `(async () => { const T = window.TCNM, q = T.alaska.fx.tracks.loops.nenana.track, P = T.camera.position.clone(); const pl0 = T.alaska.fx.works.sites[T.alaska.fx.works.sites.length - 1], x = pl0.x, z = pl0.z; await T.alaska.goTo({ x: x + 60, z }); await __ak2.run(60); window.__tcnmFreeze = true; const y = T.heightAt(x, z); T.camera.position.set(x - 110, y + 60, z - 130); T.camera.lookAt(x, y + 10, z); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); await __ak2.wait(400); T.renderer.render(T.scene, T.camera); return { plant: !!T.alaska.fx.works.plant }; })()` });
  steps.push({ name: 'power plant from the other side', shot: 'power-plant-2.png',
    js: `(async () => { const T = window.TCNM, q = T.alaska.fx.tracks.loops.nenana.track, P = T.camera.position.clone(); const pl0 = T.alaska.fx.works.sites[T.alaska.fx.works.sites.length - 1], x = pl0.x, z = pl0.z; await T.alaska.goTo({ x: x + 60, z }); await __ak2.run(60); window.__tcnmFreeze = true; const y = T.heightAt(x, z); T.camera.position.set(x + 70, y + 30, z + 95); T.camera.lookAt(x, y + 10, z); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); await __ak2.wait(400); T.renderer.render(T.scene, T.camera); return { plant: !!T.alaska.fx.works.plant }; })()` });
  steps.push({ name: 'Anchorage yard cars', shot: 'yard-anchorage.png',
    js: `(async () => { const T = window.TCNM, e = T.trains.find((q) => q.def && q.def.id === 'arr-yard-anchorageYard'); if (!e) return 'none'; const g = e.train.cars[4].group.position; await T.alaska.goTo({ x: g.x - 12, z: g.z }); await __ak2.run(60); window.__tcnmFreeze = true; T.camera.position.set(g.x - 45, g.y + 22, g.z - 70); T.camera.lookAt(g.x, g.y, g.z); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); await __ak2.wait(400); T.renderer.render(T.scene, T.camera); return { cars: e.train.cars.length, yards: T.trains.filter((q) => q.standing).length }; })()` });
}
// The port of Whittier's road freight shares the branch and the main line with the timetable: run the whole game
// (port and railway together) for two hours of railway time and measure how close its cars come to any other
// train's, and whether it holds the dispatcher's keys whenever it is out on the line.
if (want('whittier')) steps.push(
  { name: 'Whittier: go there', js: `(async () => { const T = window.TCNM; await T.alaska.goTo('Whittier dock'); await __ak2.run(40); const bp = T.alaska.fx.bigPort; return { port: !!bp, road: bp && bp.state().road.st, holding: bp && bp.state().holding }; })()` },
  { name: 'Whittier: port freight and timetable trains for two hours', js: `(async () => {
      const T = window.TCNM, fx = T.alaska.fx, bp = fx.bigPort, ops = fx.ops;
      window.__tcnmFreeze = false; window.__tcnmDt = 0.5; window.__tcnmNoRender = true;
      let closest = 1e9, at = '', unguarded = 0, samples = 0, maxHeld = 0; const sts = {}, glacier = {};
      for (let i = 0; i < (window.__akFrames || 14400); i++) {
        T.scene.updateMatrixWorld(true); T.step();
        if (i % 4) continue;
        samples++;
        const st = bp.state().road.st; sts[st] = (sts[st] || 0) + 1;
        const h = [...ops.keys].filter(([k, u]) => u.external).length; maxHeld = Math.max(maxHeld, h);
        if ((st === 'inbound' || st === 'outbound' || st.startsWith('held at')) && !h) unguarded++;
        const g = ops.units.find((u) => u.id === 'glacier'); glacier[g.where] = (glacier[g.where] || 0) + 1;
        const mine = T.trains.filter((e) => e.port), other = T.trains.filter((e) => e.alaska && !e.port && !e.standing);
        // (centre to centre: two cars side by side on a passing siding are 5.5 m apart; less than 4 m is two cars in one place)
        for (const a of mine) for (const ca of a.train.cars) { const pa = ca.group.position; for (const b of other) for (const cb of b.train.cars) { const d = pa.distanceTo(cb.group.position); if (d < closest) { closest = d; at = a.train.name + ' / ' + b.train.name + ' at ' + Math.round(ops.now); } } }
        if (i % 400 === 0) await __ak2.wait(5);
      }
      window.__tcnmNoRender = false;
      return { closestCentres: +closest.toFixed(1), at, unguarded, samples, maxPortKeys: maxHeld, roadStates: sts, glacier, trips: bp.state().stats.trainsIn + ' in / ' + bp.state().stats.trainsOut + ' out', errors: ops.errors };
    })()` },
  { name: 'Whittier: the loop, its platform and the port', shot: 'whittier-loop-port.png',
    js: `(async () => { const T = window.TCNM, a = T.alaska.fx.tracks.at.whittier; return __ak2.air(a.x + 120, a.z - 60, 260, 260); })()` },
  { name: 'Whittier: the platform', shot: 'whittier-platform.png',
    js: `(async () => { const T = window.TCNM, a = T.alaska.fx.tracks.at.whittier; await T.alaska.goTo({ x: a.x, z: a.z }); await __ak2.run(30); window.__tcnmFreeze = true; const nx = a.dir.z * a.side, nz = -a.dir.x * a.side; const y = T.heightAt(a.x, a.z); T.camera.position.set(a.x + nx * 40 + a.dir.x * 30, y + 9, a.z + nz * 40 + a.dir.z * 30); T.camera.lookAt(a.x, y + 2, a.z); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); await __ak2.wait(400); T.renderer.render(T.scene, T.camera); return 'ok'; })()` },
);
// the new things in the towns and at the ends of the line: pictures
const look = (name, shot, js) => steps.push({ name, shot, js: `(async () => { const T = window.TCNM; window.__tcnmFreeze = false; const r = await (${js})(T); await T.alaska.goTo({ x: r.x, z: r.z }); T.alaska.fx.towns.buildNow(); await __ak2.run(60); window.__tcnmFreeze = true; const y = T.heightAt(r.x, r.z); T.camera.position.set(r.cx, y + r.up, r.cz); T.camera.lookAt(r.x, y + (r.ly || 2), r.z); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); await __ak2.wait(500); T.renderer.render(T.scene, T.camera); return { stats: T.alaska.fx.towns.stats()[r.town] || null }; })()` });
const AT = (id, al, out, side) => `const a = T.alaska.fx.tracks.at['${id}'], sd = ${side} || a.side, P = T.camera.position.clone(), Q = P.clone(); a.table.posAt(Math.max(1, Math.min(a.table.L - 1, a.s + ${al})), P); a.table.tanAt(Math.max(1, Math.min(a.table.L - 1, a.s + ${al})), Q); const l = Math.hypot(Q.x, Q.z), tx = Q.x / l, tz = Q.z / l, nx = tz * sd, nz = -tx * sd; const pt = (al2, o) => ({ x: P.x + tx * al2 + nx * o, z: P.z + tz * al2 + nz * o });`;
if (want('towns')) {
  look('Fairbanks: Pioneer Park and the Nenana', 'fbk-pioneer.png', `async (T) => { ${AT('fairbanks', -60, 0, 0)} const c = pt(0, 100), e = pt(60, 40); return { town: 'fairbanks', x: c.x, z: c.z, cx: e.x, cz: e.z, up: 22 }; }`);
  look('Seward: Mile 0 and the SeaLife Center', 'seward-sealife.png', `async (T) => { ${AT('seward', 22, 0, -1)} const c = pt(0, 110), e = pt(-45, 55); return { town: 'seward', x: c.x, z: c.z, cx: e.x, cz: e.z, up: 20 }; }`);
  look('Seward: Mile 0', 'seward-mile0.png', `async (T) => { ${AT('seward', 40, 0, -1)} const c = pt(0, 9.5), e = pt(-12, 4); return { town: 'seward', x: c.x, z: c.z, cx: e.x, cz: e.z, up: 2.5, ly: 2.4 }; }`);
  look('Whittier: the platform and depot', 'whittier-station.png', `async (T) => { ${AT('whittier', 0, 0, 0)} const c = pt(0, 6), e = pt(40, -25); return { town: 'whittier', x: c.x, z: c.z, cx: e.x, cz: e.z, up: 14 }; }`);
  look('Ship Creek: the platform and depot', 'shipcreek-station.png', `async (T) => { ${AT('shipcreek', 0, 0, 0)} const c = pt(0, 6), e = pt(45, -28); return { town: 'shipcreek', x: c.x, z: c.z, cx: e.x, cz: e.z, up: 16 }; }`);
  look('Anchorage: the departure board', 'board-anchorage.png', `async (T) => { ${AT('anchorage', 25.9, 0, 0)} T.alaska.fx.boards.refresh(); const c = pt(0, 8.2), e = pt(9, 5.5); return { town: 'anchorage', x: c.x, z: c.z, cx: e.x, cz: e.z, up: 2.0, ly: 2.2 }; }`);
  look('Fairbanks: the departure board', 'board-fairbanks.png', `async (T) => { ${AT('fairbanks', 18.7, 0, 0)} T.alaska.fx.boards.refresh(); const c = pt(0, 8.0), e = pt(-8, 5.4); return { town: 'fairbanks', x: c.x, z: c.z, cx: e.x, cz: e.z, up: 2.0, ly: 2.2 }; }`);
  steps.push({ name: 'towns: stats', js: `window.TCNM.alaska.fx.towns.stats()` });
}
if (want('gang')) {
  steps.push({ name: 'a track gang, the new excavator', shot: 'gang-excavator.png',
    js: `(async () => { const T = window.TCNM, g = T.alaska.fx.works.gangs[1]; await T.alaska.goTo({ x: g.x + 4 * g.side, z: g.z }); await __ak2.run(200); window.__tcnmFreeze = true; const y = T.heightAt(g.x, g.z); T.camera.position.set(g.x + 26 * g.side, y + 7, g.z - 14); T.camera.lookAt(g.x + 12 * g.side, y + 2, g.z); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); await __ak2.wait(400); T.renderer.render(T.scene, T.camera); return 'ok'; })()` });
}
export default steps;
