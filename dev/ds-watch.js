// dev/ds-watch.js — watches every Durango & Silverton train for anything that would make it "disappear".
// It runs INSIDE the loaded game: dev/ds-watch.mjs loads the game in a private headless Chrome and puts this
// file in the page. Nothing here changes how the game plays; it only listens and counts.
//
// What it records (window.DSW.report() hands it all back):
//   nan-set          a car was given a position that is not a number (with the call stack that did it)
//   nonfinite        a car's position or rotation is not a number at the end of a frame
//   jump             a car moved further in one frame than its speed allows
//   below-ground     a car's rail height is well under the ground at that spot (TCNM.heightAt): tunnels show up here
//   buried-in-drawn-ground   the rails are under the ground as it is drawn (meshHeightAt) though not under the true ground
//   not-in-scene     a car's model is not in the world
//   scene-remove     a car's model was taken out of its parent (with the stack); scene-readd: taken out and put straight back
//   group-hidden     a car's model, or something it hangs from, was switched off (with the stack)
//   mesh-hidden      one of a car's parts was switched off by game code (with the stack)
//   far-stuck        a car is still flagged "too far to draw" although the camera is well inside 1.7 km
//   trains-remove    a D&S train was taken off the game's list of trains (with the stack); trains-coupled: by a coupling
//   car-in-no-unit   a car belongs to no train at all
//   entry-no-unit    a D&S train is on the game's list but the dispatcher does not know it
//   warn / error     anything the game wrote to the console
(() => {
  if (window.DSW) return 'already installed';
  const T = window.TCNM, scene = T.scene, ops = T.dsFx.ops, rail = T.dsRail, cam = T.camera;
  const W = window.DSW = { counts: {}, frames: 0, sim: 0, console: [], worstFar: 0, where: '', checks: 0 };
  const now = () => Math.round(ops.now);
  const cut = (s) => String(s).split('\n').slice(1).map((l) => l.trim().replace(/https?:\/\/[^/]+\//g, '').replace(/^at /, ''))
    .filter((l) => !/ds-watch|<anonymous>:\d|^eval/.test(l)).slice(0, 9).join(' < ');
  const stack = () => cut(new Error().stack);
  const r1 = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : String(v));
  function ev(kind, key, data, st) {
    const k = kind + '|' + key;
    const c = W.counts[k] || (W.counts[k] = { kind, key, n: 0, first: null, last: null });
    c.n++;
    const rec = { t: now(), where: W.where, ...data };
    if (!c.first) { c.first = rec; if (st) c.stack = st; }
    c.last = rec;
  }

  // ---- the cars -------------------------------------------------------------------------------
  const reg = new Map();                                   // car -> { id, block }
  for (const b of Object.values(ops.blocks)) b.cars.forEach((car, i) => reg.set(car, { id: b.id + '#' + i, block: b.id, last: null, farNear: 0, baseHidden: new Set() }));
  const carOfGroup = new Map();
  for (const [car, info] of reg) carOfGroup.set(car.group, info);
  const trainOf = (car) => { const b = car.dsBlock; return b && b.unit ? b.unit.train : null; };
  const describe = (car) => {
    const tr = trainOf(car), i = tr ? tr.cars.indexOf(car) : -1;
    return tr ? { train: tr.name, car: i, cars: tr.cars.length, fx: tr.fx ? tr.fx.back.length : null, physOn: !!tr.physOn, v: r1(tr.v), track: tr.track && tr.track.name, s: r1(tr.sFront) } : { train: null };
  };

  // ---- traps: things that are done TO a train, caught with the stack that did them -------------
  // (1) a position that is not a number
  for (const [car, info] of reg) {
    const p = car.group.position, set = p.set;
    p.set = function (x, y, z) {
      if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))) ev('nan-set', stack().split(' < ').slice(0, 5).join(' < '), { id: info.id, ...describe(car) }, stack());
      return set.call(this, x, y, z);
    };
  }
  // (2) a model taken out of the world
  let proto = scene; while (proto && !Object.prototype.hasOwnProperty.call(proto, 'remove')) proto = Object.getPrototypeOf(proto);
  const remove0 = proto.remove;
  proto.remove = function (...objs) {
    for (const o of objs) {
      const info = o && carOfGroup.get(o); if (!info) continue;
      const st = stack();
      // (three.js takes a model out of its parent before adding it again: Train.addToScene does that every time
      // the dispatcher uncouples, and the model is back in the world in the same call. Counted apart.)
      ev(/addToScene/.test(st) ? 'scene-readd' : 'scene-remove', st.split(' < ').slice(0, 4).join(' < '), { id: info.id }, st);
    }
    return remove0.apply(this, objs);
  };
  // (3) a model, or one of its parts, switched off
  for (const [car, info] of reg) {
    const g = car.group; let v = g.visible;
    Object.defineProperty(g, 'visible', { configurable: true, enumerable: true, get() { return v; }, set(x) { if (v && !x) ev('group-hidden', stack().split(' < ').slice(0, 4).join(' < '), { id: info.id, ...describe(car) }, stack()); v = x; } });
  }
  const hiddenBy = (info, m) => { const st = stack(); ev('mesh-hidden', st.split(' < ').slice(0, 4).join(' < '), { id: info.id, mesh: m.name || m.type }, st); };
  // A part is either the game's own plain flag, or (once the far-object culler has taken it on) `__vis` behind
  // a getter. Whichever it is now, writes of "off" are caught; a part the culler takes on later is caught again
  // on the next sweep (trapParts is called from the sweep).
  function trapPart(info, m) {
    if (m.__dsw === 2) return;
    if ('__vis' in m) {
      const d = Object.getOwnPropertyDescriptor(m, '__vis');
      if (d && 'value' in d) { let v = d.value; Object.defineProperty(m, '__vis', { configurable: true, enumerable: false, get() { return v; }, set(x) { if (v && !x) hiddenBy(info, m); v = x; } }); }
      m.__dsw = 2;
    } else if (!m.__dsw) {
      const d = Object.getOwnPropertyDescriptor(m, 'visible');
      if (d && 'value' in d) { let v = d.value; Object.defineProperty(m, 'visible', { configurable: true, enumerable: true, get() { return v; }, set(x) { if (v && !x) hiddenBy(info, m); v = x; } }); }
      m.__dsw = 1;
    }
  }
  const raw = (m) => ('__vis' in m ? m.__vis : m.visible);
  for (const [car, info] of reg) car.group.traverse((m) => { if (m.isMesh) { if (!raw(m)) info.baseHidden.add(m); trapPart(info, m); } });
  // (4) a train taken off the list
  const list = T.trains, splice0 = list.splice;
  list.splice = function (...a) {
    const out = splice0.apply(this, a);
    // (the dispatcher coupling two trains into one takes the rear one off the list: its cars carry on in the front one)
    for (const e of out) if (e && e.dsAi) { const st = stack(); ev(/unspawn.*< couple/.test(st) ? 'trains-coupled' : 'trains-remove', st.split(' < ').slice(0, 4).join(' < '), { name: e.train.name }, st); }
    return out;
  };
  // (5) what the game says
  for (const k of ['warn', 'error']) {
    const f = console[k];
    console[k] = function (...a) {
      const text = a.map((x) => (x && x.stack) || String(x)).join(' ').slice(0, 600);
      ev(k, text.replace(/[\d.]+/g, '#').slice(0, 160), { text });
      return f.apply(this, a);
    };
  }
  window.addEventListener('error', (e) => ev('error', String(e.message).slice(0, 160), { text: String(e.message) + ' ' + (e.filename || '') + ':' + e.lineno }));

  // ---- the sweep: after every frame --------------------------------------------------------------
  let frame = 0;
  const seen = new Map(), unitEntries = new Set();
  function check(dt) {
    frame++; W.frames++; W.sim += dt; W.checks++;
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    unitEntries.clear();
    for (const u of ops.units) {
      const tr = u.train;
      unitEntries.add(u.entry);
      if (!list.includes(u.entry)) ev('unit-not-listed', tr.name, { name: tr.name });
      for (let i = 0; i < tr.cars.length; i++) {
        const car = tr.cars[i], info = reg.get(car);
        if (!info) { ev('unknown-car', tr.name, { name: tr.name, car: i }); continue; }
        seen.set(car, frame);
        const g = car.group, p = g.position, q = g.rotation;
        if (!(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z))) {
          ev('nonfinite', info.block, { id: info.id, pos: [r1(p.x), r1(p.y), r1(p.z)], rot: [r1(q.x), r1(q.y), r1(q.z)], ...describe(car), camDist: info.last ? r1(Math.hypot(info.last[0] - cx, info.last[2] - cz)) : null });
          info.nanFor = (info.nanFor || 0) + dt; if (info.nanFor > (W.worstNan || 0)) W.worstNan = info.nanFor;
          continue;
        }
        info.nanFor = 0;
        if (info.last) {
          const d = Math.hypot(p.x - info.last[0], p.y - info.last[1], p.z - info.last[2]);
          if (d > 2.5 + Math.abs(tr.v) * dt * 3 + 16 * dt) ev('jump', info.block, { id: info.id, moved: r1(d), from: info.last.map(r1), to: [r1(p.x), r1(p.y), r1(p.z)], ...describe(car) });
        }
        info.last = [p.x, p.y, p.z];
        let top = g, off = false;
        while (top.parent) { top = top.parent; if (top.visible === false) off = true; }
        if (top !== scene) ev('not-in-scene', info.block, { id: info.id, ...describe(car) });
        if (off || g.visible === false) ev('ancestor-hidden', info.block, { id: info.id, ...describe(car) });
        if (g.scale.x < 0.5 || g.scale.y < 0.5 || g.scale.z < 0.5) ev('scaled-away', info.block, { id: info.id, scale: [g.scale.x, g.scale.y, g.scale.z] });
        if ((frame + i) % 5 === 0) {
          const h = T.heightAt(p.x, p.z);
          if (p.y < h - 2.5) ev('below-ground', Math.round(p.x / 60) + ',' + Math.round(p.z / 60), { id: info.id, x: r1(p.x), y: r1(p.y), z: r1(p.z), ground: r1(h), under: r1(h - p.y), ...describe(car) });
          else if (W.meshH) {
            // the ground as it is DRAWN (a 9 m grid of flat triangles) can stand higher than the true ground on a narrow shelf
            const hm = W.meshH(p.x, p.z);
            if (p.y < hm - 0.8) { if (hm - p.y > (W.worstBuried || 0)) W.worstBuried = hm - p.y; ev('buried-in-drawn-ground', Math.round(p.x / 60) + ',' + Math.round(p.z / 60), { id: info.id, x: r1(p.x), y: r1(p.y), z: r1(p.z), drawn: r1(hm), true: r1(h), under: r1(hm - p.y), ...describe(car) }); }
          }
        }
        // the far-away flag: must be off once the camera is near
        if ((frame + i) % 3 === 0) {
          const d = Math.hypot(p.x - cx, p.y - cy, p.z - cz);
          let farParts = 0, offParts = 0;
          g.traverse((m) => {
            if (!m.isMesh) return;
            if (m.__dsw !== 2) trapPart(info, m);
            if (!raw(m)) { if (!info.baseHidden.has(m)) offParts++; } else if (!m.visible) farParts++;
          });
          info.offParts = offParts;
          if (d < 1700 && (farParts || g.__isFar)) {
            info.farNear += 3;
            if (info.farNear > W.worstFar) W.worstFar = info.farNear;
            if (info.farNear > 240) ev('far-stuck', info.block, { id: info.id, camDist: r1(d), farParts, isFar: !!g.__isFar, frames: info.farNear, ...describe(car) });
          } else info.farNear = 0;
        }
      }
    }
    for (const [car, info] of reg) if (seen.get(car) !== frame) ev('car-in-no-unit', info.block, { id: info.id });
    for (const e of list) if (e.dsAi && !unitEntries.has(e)) ev('entry-no-unit', e.train.name, { name: e.train.name });
  }

  // ---- where the player stands ----------------------------------------------------------------------
  const beside = (q, d, side) => ({ x: q[0] + d.z * side, z: q[2] - d.x * side });
  const spots = {
    durango: () => { const s = rail.platS.mid; return beside(rail.at(s), rail.dirAt(s), 7); },            // on the platform side of the line at Durango
    lead: () => { const q = rail.leadAt(150, 14); return { x: q[0], z: q[2] }; },                         // beside the yard lead, where trains are made up and taken apart
    yard: () => { const q = rail.leadAt(260, -30); return { x: q[0], z: q[2] }; },                        // in among the yard tracks
    rockwood: () => { const h = rail.HALTS[0]; return beside(rail.at(h.s), rail.dirAt(h.s), 12); },
    cascade: () => { const h = rail.HALTS[1]; return beside(rail.at(h.s), rail.dirAt(h.s), 12); },
    needleton: () => { const h = rail.HALTS[2]; return beside(rail.at(h.s), rail.dirAt(h.s), 12); },
    highline: () => { const s = (rail.highLine.s0 + rail.highLine.s1) / 2; return beside(rail.at(s), rail.dirAt(s), 5); },
    silverton: () => { const q = rail.place.silverton.town(0, -60); return { x: q[0], z: q[1] }; },
    wye: () => { const q = rail.silAt(rail.sil.A_S1 - 20); return { x: q[0] + 14, z: q[2] + 14 }; },
    far: () => ({ x: T.stations[0].x, z: T.stations[0].z }),
  };
  W.spots = Object.keys(spots);
  let follow = null;
  function leaveTrain() {
    follow = null;
    if (T.mode === 'ride' || T.mode === 'inside') { try { T.player.dismount(scene); } catch (e) { ev('error', 'dismount', { text: String(e) }); } }
    if (T.mode !== 'walk') T.setMode('walk');
  }
  // go('durango'), go('ride:steam'), go('beside:freight'), go('far') …
  W.go = (what) => {
    W.where = what;
    const [kind, arg] = what.split(':');
    leaveTrain();
    if (kind === 'ride' || kind === 'beside') {
      const t = ops.svc[arg || 'steam'], b = t && ops.blocks[t.engine];
      if (!b || !b.unit) return 'no such train: ' + arg;
      const cars = b.unit.train.cars, car = cars[Math.min(cars.length - 1, 3)];
      if (kind === 'ride') {                       // as the game does it when you press E beside a car
        if (car.interior) { T.player.boardInside(car); T.setMode('inside'); } else { T.player.board(car); T.setMode('ride'); }
        return 'riding ' + b.unit.train.name + ' (' + T.mode + ')';
      }
      follow = { block: b }; placeBeside();
      return 'beside ' + b.unit.train.name;
    }
    const p = spots[kind]();
    T.player.spawn(p.x, p.z);
    return 'at ' + kind + ' ' + Math.round(p.x) + ', ' + Math.round(p.z);
  };
  function placeBeside() {                       // keep the walker 40 m to the side of the train's engine (it stays inside the 350 m "near" rule)
    const tr = follow.block.unit && follow.block.unit.train; if (!tr) return;
    const p = tr.cars[0].group.position; if (!Number.isFinite(p.x)) return;
    const yaw = tr.cars[0].group.rotation.y;
    T.player.spawn(p.x + Math.cos(yaw) * 40, p.z - Math.sin(yaw) * 40);
  }

  // ---- running the game fast ----------------------------------------------------------------------------
  // advance(sim seconds, step, the most wall-clock ms to spend): returns how many sim seconds it really ran
  W.advance = (sec, dt = 0.1, budget = 6000) => {
    window.__tcnmFreeze = true; window.__tcnmDt = dt; window.__tcnmNoRender = true;
    const t0 = performance.now(); let ran = 0;
    while (ran < sec - 1e-6 && performance.now() - t0 < budget) {
      if (follow && frame % 20 === 0) placeBeside();
      scene.updateMatrixWorld(true);
      T.step();
      check(dt);
      ran += dt;
    }
    return { ran: Math.round(ran * 10) / 10, ms: Math.round(performance.now() - t0), now: now(), phase: ops.phase, day: ops.dayNo, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null };
  };
  // draw frames for real (for a picture, and so the culler and the level-of-detail settle as they do in play)
  // still = true: for a picture. The railroad is held where it is and the sky is set to day while the frames are
  // drawn, then both are put back, so taking a picture does not change what the dispatcher does next.
  W.draw = (n = 30, dt = 1 / 30, still = false) => {
    window.__tcnmFreeze = true; window.__tcnmDt = dt; window.__tcnmNoRender = false;
    const fx = T.dsFx, upd = fx.update, sky = T.weatherFx.state.skyMode;
    if (still) { fx.update = () => {}; T.weatherFx.setSky('day'); }
    try { for (let i = 0; i < n; i++) { T.step(); if (!still) check(dt); } } finally {
      if (still) { fx.update = upd; W.skyWas = sky; }
      window.__tcnmNoRender = true;
    }
    return true;
  };
  W.afterShot = () => { if (W.skyWas) { T.weatherFx.setSky(W.skyWas); W.skyWas = null; } return true; };
  // point the camera by hand and draw once more (the game's own camera is put back on the next frame)
  W.look = (from, at, fov) => {
    const keep = cam.fov;
    if (fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.set(from[0], from[1], from[2]); cam.lookAt(at[0], at[1], at[2]); cam.updateMatrixWorld(true);
    T.gfx.render(1 / 30);
    if (fov) { cam.fov = keep; cam.updateProjectionMatrix(); }
    return true;
  };
  // pictures: nothing but the game (no menus, no how-to-play card)
  W.hud = (on) => {
    let st = document.getElementById('dsw-nohud');
    if (!st) { st = document.createElement('style'); st.id = 'dsw-nohud'; document.head.appendChild(st); }
    st.textContent = on ? '' : 'body > *:not(canvas):not(script):not(style) { visibility: hidden !important; }';
    return true;
  };
  // a camera position looking along a train from beside and above its engine
  W.viewOf = (svcId, back = 50, side = 34, up = 24) => {
    const t = ops.svc[svcId], b = t && ops.blocks[t.engine]; if (!b || !b.unit) return null;
    const tr = b.unit.train, c0 = tr.cars[0].group.position, yaw = tr.cars[0].group.rotation.y;
    // (aimed at where the cars behind the engine should be, whether or not they are there)
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    // back < 0: from behind the engine, looking on up the line past it (a tunnel mouth ahead, say)
    const ahead = back < 0 ? 30 : -45;
    return { from: [c0.x + fx * back + fz * side, c0.y + up, c0.z + fz * back - fx * side], at: [c0.x + fx * ahead, c0.y + 2, c0.z + fz * ahead], name: tr.name, cars: tr.cars.length };
  };

  // where a train's engine is: { x, y, z, v, name } (for "run until…" in a plan)
  W.nose = (svcId) => {
    const t = ops.svc[svcId], b = t && ops.blocks[t.engine]; if (!b || !b.unit) return { x: NaN, y: NaN, z: NaN, v: 0 };
    const p = b.cars[0].group.position;
    return { x: p.x, y: p.y, z: p.z, v: b.unit.train.v, name: b.unit.train.name, where: t.where };
  };
  W.near = (svcId, x, z) => { const n = W.nose(svcId); return Math.hypot(n.x - x, n.z - z); };

  // ---- what was seen ----------------------------------------------------------------------------------------
  W.state = () => {
    const o = { now: now(), phase: ops.phase, day: ops.dayNo, night: ops.nightNo, rescues: ops.rescues, units: ops.units.size, listed: list.filter((e) => e.dsAi).length, mode: T.mode, where: W.where };
    for (const t of Object.values(ops.svc)) o[t.id] = t.where;
    return o;
  };
  // every D&S train now: is each car where a number says it is, drawn, and above the ground?
  W.census = () => {
    const out = [];
    for (const u of ops.units) {
      const tr = u.train; let bad = 0, far = 0, off = 0, parts = 0;
      for (const car of tr.cars) {
        const p = car.group.position;
        if (!Number.isFinite(p.x + p.y + p.z)) bad++;
        car.group.traverse((m) => { if (!m.isMesh) return; parts++; if (!raw(m)) { if (!reg.get(car).baseHidden.has(m)) off++; } else if (!m.visible) far++; });
      }
      const p = tr.cars[0].group.position;
      out.push({ name: tr.name, cars: tr.cars.length, fx: tr.fx ? tr.fx.back.length : null, notANumber: bad, partsFar: far, partsOff: off, parts, camDist: Math.round(Math.hypot(p.x - cam.position.x, p.z - cam.position.z)), v: r1(tr.v) });
    }
    return out;
  };
  W.report = () => ({
    frames: W.frames, sim: Math.round(W.sim), state: W.state(), worstFarFrames: W.worstFar, worstBuried: r1(W.worstBuried || 0), worstNanSeconds: r1(W.worstNan || 0),
    events: Object.values(W.counts).sort((a, b) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : b.n - a.n)),
  });
  W.summary = () => { const s = {}; for (const c of Object.values(W.counts)) s[c.kind] = (s[c.kind] || 0) + c.n; return s; };
  W.ready = import('./src/world.js').then((m) => { W.meshH = m.meshHeightAt; return 'drawn-ground heights ready'; }, (e) => 'no drawn-ground heights: ' + e);
  return 'installed: ' + reg.size + ' cars in ' + ops.units.size + ' trains';
})();
