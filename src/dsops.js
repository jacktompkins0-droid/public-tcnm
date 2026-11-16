// dsops.js — how the Durango & Silverton is run. Nobody drives these trains: this is the railroad's
// own staff. A dispatcher hands out the single line one stretch at a time, a yardmaster plans every
// move in the Durango yard, a second switcher works the freight tracks at Silverton, and each train
// follows a written-out routine.
//
// The pieces:
//   blocks   a group of vehicles that stay together: an engine with its tender, a set of coaches, one freight car
//   units    one or more blocks coupled up and standing on a route (each unit is a Train the game draws)
//   routes   paths over the rails (dsrail.js). A unit can be counted on any route that follows the rails it is on.
//   keys     one per stretch of track that only one train may use at a time; a routine waits for the keys it needs
//   routines generator functions: each `yield` waits for the next moment of time
//
// The railroad's day:
//   morning   the steam train leaves two minutes after the day begins (five on a new game's first morning); the diesel train 5 minutes behind it; every other day a second
//             steam train 5 minutes behind that. Each turns on the wye at Silverton and comes home.
//   evening   the trains are taken apart in the Durango yard and put on their tracks. The moment the last
//             one has pulled in, the night freight leaves: it sets a car of supplies out at one halt, picks
//             the empty up at another, and at Silverton its loads are swapped for last night's empties.
//   night     a passenger special runs up and back. The early train (a diesel and two coaches) leaves behind it,
//             waits in the passing track at Needleton for the special to come down past, and is home about daybreak.
//   all day   the Silverton train (steam, a coach, two freight cars and a caboose) lives at Silverton: down in the
//             morning through the day's trains, round the loop at Durango, and back up through them again. Tomorrow's trains are put together and
//             stand ready on the yard lead. The freight is home about five minutes before the first one leaves.
import * as THREE from 'three';

const GAP = 1.0;                                   // between coupled vehicles (as train.js lays them out)
const ACC = 0.5, BRK = 0.9;
const polyLen = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]); return L; };

export function createDsOps(host) {
  const { rail } = host;
  const HALTS = rail.HALTS, HALF = rail.PASS_HALF, sil = rail.sil;
  const ST = ['durango', ...HALTS.map((h) => h.id), 'silverton'];
  const haltOf = Object.fromEntries(HALTS.map((h) => [h.id, h]));
  const V = { line: host.cruise || 11.5, yard: 6, loop: 8, wye: 5, plat: 6 };
  const HOME_D = rail.SWITCH_BACK + 440;           // where a train coming down waits if Durango is not ready for it
  const T_DEP = 120, T_FIRST = 300, T_FOLLOW = 300, T_SIL_BACK = 360, T_SIL_LEAVE = 600, T_HALT = 25, T_UNLOAD = 40, T_JACK = 20;
  const T_AHEAD = 300;                             // the night freight is home this long before the first morning train leaves
  const T_STAY = 600;                              // (the sky held still) how long the freight is unloaded at Silverton
  const T_ASM = 250;                               // putting the freight together again at Silverton takes about this long
  const T_HOME = (rail.sA + sil.A_S2 - rail.platS.mid) / V.line + 50;   // …and the run home about this long
  const rnd = host.random || Math.random;
  const layLen = {};
  for (const [k, pts] of Object.entries(rail.lay)) layLen[k] = polyLen(pts);
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();
  let now = 0, DT = 0.25, rescues = 0;
  const units = new Set(), blocks = {}, scripts = [], keys = new Map(), radio = [], notes = [];
  const say = (who, text) => { const line = { t: now, who, text }; radio.push(line); if (radio.length > 60) radio.shift(); if (host.onRadio) host.onRadio(line); };
  const note = (text) => { notes.push({ t: now, text }); if (notes.length > 40) notes.shift(); if (host.onNote) host.onNote(text); };
  const warn = (text) => { if (host.warn) host.warn(text); };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  // ---------------------------------------------------------------- units
  function relayout(tr) {
    tr.carOffsets = [];
    let off = 0;
    for (const c of tr.cars) { tr.carOffsets.push(off + c.length / 2); off += c.length + GAP; }
    tr.length = off - GAP;
    tr.place();
  }
  function label(bl) {
    const eng = bl.filter((b) => b.kind !== 'rake' && b.kind !== 'car');
    return (eng.length ? eng : bl).map((b) => b.name).join(' + ');
  }
  function mkBlock(id, name, kind, cars, extra = {}) {
    const b = { id, name, kind, cars, unit: null, ...extra };
    blocks[id] = b;
    for (const c of cars) c.dsBlock = b;
    return b;
  }
  function mkUnit(bl, P, s) {
    const cars = bl.flatMap((b) => b.cars);
    const entry = host.spawn(label(bl), cars, P, s, bl);
    const tr = entry.train;
    // a vehicle keeps facing the way it faces when its unit is counted on a route that runs the other way
    const place = tr.place;
    tr.place = function () {
      place.call(this);
      for (const c of this.cars) if (c.dsFlip) { c.group.rotation.y += Math.PI; c.group.rotation.x = -c.group.rotation.x; }
    };
    const u = { blocks: bl, entry, train: tr, moved: false };
    for (const b of bl) b.unit = u;
    units.add(u);
    tr.place();
    return u;
  }
  const rename = (u) => { const n = label(u.blocks); u.train.name = n; if (u.entry.def) u.entry.def.name = n; if (host.renamed) host.renamed(u.entry, u.blocks); };
  // uncouple: the first i blocks stay as this unit, the rest become a new one where they stand
  function split(u, i) {
    const tr = u.train, rearBlocks = u.blocks.slice(i), keep = u.blocks.slice(0, i);
    const nKeep = keep.reduce((n, b) => n + b.cars.length, 0);
    const rearCars = tr.cars.slice(nKeep);
    const sRear = tr.sFront - (tr.carOffsets[nKeep] - rearCars[0].length / 2);
    tr.cars = tr.cars.slice(0, nKeep);
    u.blocks = keep;
    relayout(tr); rename(u);
    const r = mkUnit(rearBlocks, tr.track, sRear);
    for (const c of rearCars) c.dsBlock.unit = r;
    return r;
  }
  // count this unit on another route that follows the same rails the same way
  function onto(u, P, near) {
    const tr = u.train;
    if (tr.track === P) return;
    tr.track.posAt(tr.sFront, _a); tr.track.tanAt(tr.sFront, _t1);
    const s = near ? P.closestSIn(_a.x, _a.z, near[0], near[1]) : P.closestS(_a.x, _a.z);
    P.posAt(s, _b); P.tanAt(s, _t2);
    const off = Math.hypot(_a.x - _b.x, _a.z - _b.z), dot = (_t1.x * _t2.x + _t1.z * _t2.z) / ((Math.hypot(_t1.x, _t1.z) || 1) * (Math.hypot(_t2.x, _t2.z) || 1));
    if (off > 0.9 || dot < 0.6) warn(`route change off the rails: ${tr.name} ${tr.track.name} -> ${P.name} (${off.toFixed(1)} m, ${dot.toFixed(2)})`);
    if (s - tr.length < -0.5) warn(`route too short behind ${tr.name} on ${P.name}`);
    tr.track = P; tr.sFront = s; tr.place();
  }
  // count this unit on a route that runs the OTHER way along the rails it is on (its tail becomes its nose)
  function turnAbout(u, P, near) {
    const tr = u.train;
    tr.track.posAt(tr.sFront - tr.length, _a);
    const s = near ? P.closestSIn(_a.x, _a.z, near[0], near[1]) : P.closestS(_a.x, _a.z);
    P.posAt(s, _b);
    if (Math.hypot(_a.x - _b.x, _a.z - _b.z) > 0.9) warn(`turn-about off the rails: ${tr.name} -> ${P.name}`);
    tr.cars.reverse(); u.blocks.reverse();
    for (const b of u.blocks) b.cars.reverse();
    for (const c of tr.cars) c.dsFlip = !c.dsFlip;
    tr.track = P; tr.sFront = s; relayout(tr); rename(u);
  }
  // where another unit's ends are, measured along route P
  const endOn = (o, P, which, near) => {
    const tr = o.train;
    tr.track.posAt(which === 'nose' ? tr.sFront : tr.sFront - tr.length, _a);
    return near ? P.closestSIn(_a.x, _a.z, near[0], near[1]) : P.closestS(_a.x, _a.z);
  };
  // couple: `rear` stands right behind `front` (on rails they share)
  function couple(front, rear) {
    if (rear.train.track !== front.train.track) onto(rear, front.train.track);
    const tr = front.train, miss = (tr.sFront - tr.length - GAP) - rear.train.sFront;
    if (Math.abs(miss) > 1.5) warn(`coupling ${front.train.name} + ${rear.train.name}: ${miss.toFixed(1)} m apart`);
    tr.cars = [...tr.cars, ...rear.train.cars];
    front.blocks = [...front.blocks, ...rear.blocks];
    for (const b of rear.blocks) b.unit = front;
    units.delete(rear);
    host.unspawn(rear.entry);
    relayout(tr); rename(front);
    return front;
  }
  const unitOf = (id) => blocks[id].unit;

  // ---------------------------------------------------------------- moving
  // how far ahead (dir +1) or behind (dir -1) the nearest other vehicle is on this unit's rails
  function gapAhead(u, dir, ignore) {
    const tr = u.train, P = tr.track, s0 = dir > 0 ? tr.sFront : tr.sFront - tr.length;
    const me = tr.cars[dir > 0 ? 0 : tr.cars.length - 1].group.position;
    let best = 1e9;
    for (const o of units) {
      if (o === u || o === ignore || o.off) continue;
      const cars = o.train.cars, h = cars[0].group.position;
      if (Math.abs(h.x - me.x) + Math.abs(h.z - me.z) > 700) continue;
      for (const car of cars) {
        const c = car.group.position;
        if (Math.abs(c.x - me.x) + Math.abs(c.z - me.z) > 420) continue;
        const sc = P.closestSIn(c.x, c.z, Math.max(0, dir > 0 ? s0 - 6 : s0 - 300), Math.min(P.L, dir > 0 ? s0 + 300 : s0 + 6));
        P.posAt(sc, _b);
        if (Math.hypot(_b.x - c.x, _b.z - c.z) > 2.9) continue;                  // on other rails
        const g = dir > 0 ? (sc - car.length / 2) - s0 : s0 - (sc + car.length / 2);
        if (g > -car.length - 1 && g < best) best = Math.max(0, g);
      }
    }
    return best;
  }
  // run to `target` (metres along the unit's own route), forward or back, stopping short of anything in the way.
  //   o.ignore  a unit to run right up to (for coupling)
  //   o.pass    do not stop, just get there
  //   o.gap     how short to stop of things
  //   o.thru    asked once the stopping place is near: if it says yes the train need not stop (returns 'thru', still rolling)
  function* drive(u, target, vmax, o = {}) {
    const tr = u.train, keep = o.gap ?? 12;
    let stuck = 0, told = 0;
    for (;;) {
      const d = target - tr.sFront, far = Math.abs(d), dir = d >= 0 ? 1 : -1, sp = Math.abs(tr.v);
      if (far < 0.35 && sp < 1.0) { tr.sFront = target; tr.v = 0; tr.place(); u.moved = true; return true; }
      if (o.thru && far < 260 && o.thru()) { u.moved = true; return 'thru'; }
      let want = o.pass ? vmax : Math.min(vmax, Math.sqrt(2 * BRK * 0.8 * far) + 0.3);
      const gap = stuck > 150 ? 1e9 : gapAhead(u, dir, o.ignore);      // (held 2.5 minutes: it is let by, so nothing can jam for good)
      if (stuck > 150 && !told) { told = 1; rescues++; warn(`${tr.name} was held on ${tr.track.name}: let by`); }
      if (gap < 240) want = Math.min(want, gap > keep ? Math.sqrt(2 * BRK * 0.8 * (gap - keep)) : 0);
      if (want < 0.05 && sp < 0.05) {
        if (o.gap != null && gap <= keep + 0.6) { tr.v = 0; u.moved = true; return false; }   // as close as asked to what is there
        stuck += DT;
      } else if (stuck <= 150) { stuck = 0; told = 0; }
      const nv = want > sp ? Math.min(want, sp + ACC * DT) : Math.max(want, sp - BRK * DT);
      tr.v = dir * nv; tr.update(DT); u.moved = true;
      yield;
      if (o.pass && (dir > 0 ? tr.sFront >= target : tr.sFront <= target)) return true;
    }
  }
  function* wait(sec) { const t = now + sec; while (now < t) yield; }
  function* until(fn) { while (!fn()) yield; }
  // several things at once: each goes on at its own pace, and this is over when they all are
  function* all(...gens) { let live = gens; for (;;) { live = live.filter((g) => !g.next().done); if (!live.length) return; yield; } }
  const free = (owner, names) => names.every((n) => !keys.has(n) || keys.get(n) === owner);
  const tryTake = (owner, names) => free(owner, names) && (names.forEach((n) => keys.set(n, owner)), true);
  function* take(owner, names) { while (!tryTake(owner, names)) yield; }
  // The Durango platform track, for a train about to go up. Not while a train is already on its way down the last
  // stretch: that one needs the platform to arrive at, and this one would need the stretch it is on to leave by.
  // A train that has come down as far as Rockwood goes in first, when there is room for it: the one waiting to
  // leave stays on the yard lead until it is in and clear of the platform.
  const leadFull = () => svc.third.madeUp || Object.values(svc).filter((o) => o.madeUp).length >= 3;   // no room on the lead behind the third train's place
  // (When the lead is full the trains waiting to leave go first: that is what makes the room.)
  const downWaiting = (t) => !leadFull() && Object.values(svc).some((o) => o !== t && o.onLine && o.dir < 0 && o.at === 1);
  function* takePlat(t) { yield* until(() => { const o = keys.get('blk0'); return !(o && o !== t && o.dir < 0) && !downWaiting(t) && tryTake(t, ['D:plat', 'D:foot']); }); }
  const give = (owner, names) => { for (const n of names) if (keys.get(n) === owner) keys.delete(n); };
  const pass = (from, to, names) => { for (const n of names) if (keys.get(n) === from) keys.set(n, to); };
  const sPt = (P, q) => P.closestS(q[0], q[2]);

  // ---------------------------------------------------------------- the sky
  const sky = () => host.sky();
  const isNight = () => sky().night > 0.55;
  const dayOK = () => !isNight();
  const skyHeld = () => { const m = sky().mode; return m && m !== 'auto' ? m : null; };

  // ---------------------------------------------------------------- the line
  // services: the trains that run the line. `at` is the place a service is standing at or last left (index into ST).
  const svc = {};
  const mkSvc = (o) => (svc[o.id] = { at: 0, left: {}, where: '', onLine: false, stored: true, go: false, madeUp: false, active: false, v: V.line, ...o });
  const unitT = (t) => unitOf(t.engine);
  const lineCount = () => Object.values(svc).filter((t) => t.onLine && !t.holdDown).length;
  const pickTrack = (t, h) => {
    if (t.work && t.work[h]) return free(t, [h + ':main']) ? 'main' : null;      // a train with work to do at a halt needs its main track
    for (const k of ['main', 'pass']) if (free(t, [h + ':' + k])) return k;
    return null;
  };
  let silFreight = null;                            // the freight, from the moment it is given the line into Silverton until it has left again
  // may this train be let up the last stretch into Silverton now?
  function silvertonCanTake(t) {
    if (t.kind === 'freight') {
      // every passenger train up there has finished turning, and nothing is moving on the wye
      for (const o of Object.values(svc)) if (o !== t && o.kind === 'pass' && o.at === 4 && o.active && !o.turned) return false;
      return free(t, ['S:throat', 'S:tail', 'S:st3']);
    }
    return !silFreight || silFreight.parked;        // a freight being switched has the place to itself
  }
  // The dispatcher: hand a train the stretch from place i to the next one (d = +1 up, -1 down), if it can have it now.
  function grant(t, i, d) {
    const j = i + d, b = ST[j], need = ['blk' + Math.min(i, j)];
    if (t.holdUp && d > 0 && j === 4 && t.holdUp()) return null;        // (the early train waits at Needleton for the special to come down past it)
    // Into Durango only when the platform track is free: a train standing there to go up needs this stretch to
    // leave by, so one coming down waits at Rockwood, not out on the line above the town.
    if (d < 0 && j === 0) {
      const o = keys.get('D:plat');
      if (o && o !== t) return null;
      // ...and only when it can get right through to somewhere to stand: the loop's arriving leg free, and room on
      // the yard lead (a train stopped part-way would shut the platform, and nothing could leave to make room)
      if (!free(t, ['D:leg'])) return null;
      if (t.kind === 'freight' ? !free(t, ['D:loop', 'D:lead']) : leadFull()) return null;
    }
    if (t.holdDown && d < 0 && j === 0 && t.holdDown()) return null;   // (the early train waits at the last halt while the morning's trains come out)
    let trk = null;
    if (haltOf[b]) {
      if ((i === 0 || i === 4) && !t.onLine && lineCount() >= 5) return null;
      // A halt has two tracks. Two trains bound the same way may share one only while the next halt on has no train
      // coming the other way: otherwise one halt could fill with up trains and the next with down trains, and nobody
      // could ever move again. So a train always finds a track to pull into, wait on, and let the others by.
      {
        const mate = ['main', 'pass'].map((k) => keys.get(b + ':' + k)).find((o) => o && o !== t && o.dir === d), same = !!mate;
        if (mate && mate.holdDown && d < 0 && mate.holdDown()) return null;   // (it is waiting there for trains coming up: leave them the other track)
        const nb = ST[j + d];
        if (same && (!nb || !haltOf[nb])) return null;                        // the halt next to a terminus: never two trains waiting to get into it
        if (same && ['main', 'pass'].some((k) => { const o = keys.get(nb + ':' + k); return o && o !== t && o.dir === -d; })) return null;
      }
      trk = pickTrack(t, b);
      if (trk == null) return null;
      need.push(b + ':' + trk);
    } else if (b === 'silverton') {
      if (!silvertonCanTake(t)) return null;
      // only when there is a station track for it: a train waiting outside for one would be standing on the
      // stretch that the trains inside need to leave by
      if (t.kind === 'freight' ? !free(t, ['S:st3']) : ![1, 2, 3].some((k) => free(t, ['S:st' + k]))) return null;
    }
    if (i === 4) need.push('S:throat');             // leaving Silverton: the way out through its switches
    if (!tryTake(t, need)) return null;
    if (b === 'silverton' && t.kind === 'freight') silFreight = t;
    return { j, trk };
  }
  // one stretch of the line: from the place this service is at to the next one up (d = 1) or down (-1).
  // Returns true if the train stopped at the end of it, false if it was handed the next stretch on the move.
  // Jack's Station, between Durango and Rockwood: every passenger train stops there, its middle at the platform
  function* jackStop(t, u, P) {
    if (t.kind !== 'pass' || rail.jackS == null) return;
    const s = sPt(P, rail.at(rail.jackS)) + u.train.length / 2;
    if (s <= u.train.sFront + 5) return;
    yield* drive(u, s, t.v);
    const w = t.where; t.where = "at Jack's Station"; t.atJack = true;
    yield* wait(T_JACK);
    t.atJack = false; t.where = w;
  }
  function* hop(t, d) {
    const i = t.at, j = i + d, a = ST[i], b = ST[j], u = unitT(t);
    const blk = 'blk' + Math.min(i, j), Ha = haltOf[a], Hb = haltOf[b];
    let g = t.pre && t.pre.j === j ? t.pre : null;
    t.pre = null; t.next = b;
    if (!g) yield* until(() => (g = grant(t, i, d)) != null);
    const trk = g.trk;
    if (Hb) {
      const via = { [b]: trk };
      if (Ha) via[a] = t.trk;
      const P = Ha ? rail.line(Ha.s - d * HALF, Hb.s + d * HALF, via) : d > 0 ? rail.durangoOut(Hb.s + HALF, via) : rail.silvertonOut(t.st || 1, Hb.s - HALF, via);
      onto(u, P);
      if (!Ha) { t.onLine = true; t.trip = (t.trip || 0) + 1; t.dir = d; t.left[a] = now; say(t.name, `leaving ${cap(a)} for ${cap(ST[d > 0 ? 4 : 0])}.`); }
      t.where = (d > 0 ? 'going up to ' : 'coming down to ') + cap(b);
      if (!Ha) {
        // clear of the town (or of Silverton's switches): the next train may use them
        const clear = d > 0 ? sPt(P, rail.at(HOME_D)) : sPt(P, rail.silAt(-70));
        yield* drive(u, clear + u.train.length + 12, t.v, { pass: true });
        if (d > 0) give(t, ['D:plat', 'D:foot']);
        else { give(t, ['S:throat', 'S:tail', 'S:st1', 'S:st2', 'S:st3']); if (silFreight === t) silFreight = null; }
      }
      if (blk === 'blk0' && d > 0) yield* jackStop(t, u, P);
      const job = d > 0 && t.work ? t.work[b] : null, L = u.train.length;
      const stop = job === 'setout' ? sPt(P, rail.at(Hb.sw - 8)) : job === 'pickup' ? sPt(P, rail.at(Hb.sw + 8)) + L : sPt(P, rail.at(Hb.s + d * 62));
      let g2 = null;
      const r = yield* drive(u, stop, t.v, t.nonstop && !job ? { thru: () => (g2 = grant(t, j, d)) != null } : {});
      if (r === 'thru') yield* drive(u, stop, t.v, { pass: true });
      give(t, [blk]);
      if (Ha) give(t, [a + ':' + t.trk]);
      t.at = j; t.trk = trk;
      if (r === 'thru') { t.pre = g2; t.where = 'passing ' + cap(b); return false; }
      t.where = 'at ' + cap(b) + (trk === 'pass' ? ' (passing track)' : '');
      return true;
    }
    if (d > 0) {                                     // into Silverton
      const via = { [a]: t.trk };
      let P = rail.silvertonIn(Ha.s - HALF, 1, via);
      onto(u, P);
      t.where = 'going up to Silverton';
      const home = sPt(P, rail.silAt(-70));
      yield* drive(u, home - 240, t.v, { pass: true });
      let st = null;
      const want = t.kind === 'freight'
        ? () => tryTake(t, ['S:throat', 'S:tail', 'S:st3'])
        : () => { for (const k of [1, 2, 3]) if (tryTake(t, ['S:throat', 'S:st' + k])) { st = k; return true; } return false; };
      if (!want()) { yield* drive(u, home, t.v); say('Silverton', `${t.name}, hold at the yard board.`); yield* until(want); }
      if (st > 1) { P = rail.silvertonIn(Ha.s - HALF, st, via); onto(u, P); }
      // a passenger train runs up its street track to the end; the freight stops short of the wye
      yield* drive(u, st ? P.L - 8 : sPt(P, rail.silAt(sil.A_S1 - 10)), t.v);
      give(t, [blk, a + ':' + t.trk]);
      if (st) give(t, ['S:throat']);
      t.at = j; t.trk = null; t.st = st; t.onLine = false; t.arr = now; t.turned = false; t.where = 'at Silverton';
      say(t.name, 'in at Silverton.');
      return true;
    }
    // into Durango
    const P = rail.durangoIn(Ha.s + HALF, { [a]: t.trk });
    onto(u, P);
    t.where = 'coming down to Durango';
    const home = sPt(P, rail.at(HOME_D));
    yield* jackStop(t, u, P);
    t.where = 'coming down to Durango';
    yield* drive(u, home - 240, t.v, { pass: true });
    if (t.kind === 'pass') {
      if (!tryTake(t, ['D:plat'])) { yield* drive(u, home, t.v); say('Durango', `${t.name}, hold above the town.`); yield* take(t, ['D:plat']); }
      yield* drive(u, sPt(P, rail.at(rail.platS.in)), t.v);
      give(t, [blk, a + ':' + t.trk]);
      t.onLine = false; t.arr = now; t.inAt = now; t.where = 'at the Durango platform, letting people off';
      say(t.name, 'in at Durango.');
      yield* wait(T_UNLOAD);
      // off the line and onto the loop's arriving leg: the platform track is free again as soon as the last
      // coach is clear. If the yard is still busy with the train before, this one waits there, out of the way.
      yield* take(t, ['D:leg']);
      t.where = 'running round the loop into the Durango yard';
      const off = sPt(P, rail.place.durango.legIn) + u.train.length + 25;
      const full = leadFull;
      if (!full() && tryTake(t, ['D:loop', 'D:lead'])) { yield* drive(u, off, V.loop, { pass: true }); give(t, ['D:plat']); }
      else {
        yield* drive(u, off, V.loop);
        give(t, ['D:plat']);
        t.where = 'waiting on the loop for the yard to be ready';
        yield* until(() => !full() && tryTake(t, ['D:loop', 'D:lead']));
        t.where = 'running round the loop into the Durango yard';
      }
      // (with three trains made up for the morning the lead is full that far back: it stops close behind the last of them)
      yield* drive(u, P.L - ((leadBusy() ? X_SPOT_BEHIND : X_SPOT) - 20), V.loop, { gap: 8 });
      give(t, ['D:leg']);
      t.at = j; t.trk = null; t.where = 'in the Durango yard';
      return true;
    }
    // the freight: through the platform track without stopping, round the circle and straight into its own track
    const need = ['D:plat', 'D:leg', 'D:loop', 'D:lead'];
    if (!tryTake(t, need)) { yield* drive(u, home, t.v); say('Durango', `${t.name}, hold above the town.`); yield* take(t, need); }
    yield* drive(u, sPt(P, rail.at(rail.platS.mid)), t.v * 0.7, { pass: true });
    give(t, [blk, a + ':' + t.trk]);
    t.onLine = false; t.arr = now; t.inAt = now; t.where = 'running round the loop into the Durango yard';
    say(t.name, 'in at Durango.');
    yield* drive(u, sPt(P, rail.place.durango.circleIn), V.loop, { pass: true });
    const K = yardP(TRACK_OF.freight);
    onto(u, K);
    yield* drive(u, K.L - 3, V.loop, { gap: 1.5 });
    give(t, need);
    t.at = j; t.trk = null; t.stored = true; t.storedAt = now; t.where = 'in the Durango yard on track 1';
    note('The night freight is back in the Durango yard.');
    return true;
  }

  // Silverton: back out of town to the wye, turn on it in three moves, wait on its tail, back into town.
  function* silvertonTurn(t, backAt) {
    const u = unitT(t), P = u.train.track;
    yield* take(t, ['S:throat', 'S:tail']);
    t.where = 'backing out of Silverton to the wye';
    say(t.name, 'backing to the wye.');
    yield* drive(u, sPt(P, rail.silAt(sil.A_S1 - 8)), V.wye);
    const W1 = rail.wyeSouth();
    onto(u, W1);
    t.where = 'turning on the Silverton wye';
    yield* drive(u, W1.L - 6, V.wye);
    give(t, ['S:throat', 'S:st' + t.st]);
    t.where = 'turned, waiting on the tail of the wye';
    yield* until(() => now >= backAt() - 80);
    // a train coming up the last stretch is let in first, and a train due to leave goes first
    const others = () => Object.values(svc).some((o) => o !== t && o.active && (keys.get('blk3') === o && o.next === 'silverton' || o.kind === 'pass' && o.at === 4 && !o.onLine && o.turned && now >= o.leaveAt() - 100));
    let st = null;
    yield* until(() => { if (others()) return false; for (const k of [1, 2, 3]) if (tryTake(t, ['S:throat', 'S:st' + k])) { st = k; return true; } return false; });
    const W2 = rail.wyeNorth(st);
    onto(u, W2);
    t.where = 'backing into Silverton';
    say(t.name, 'backing into town.');
    yield* drive(u, 8 + u.train.length, V.wye);
    give(t, ['S:throat', 'S:tail']);
    t.st = st; t.turned = true; t.turnedAt = now; t.where = 'at Silverton, loading';
  }

  // ---------------------------------------------------------------- the Durango yard
  // Lead positions: x = metres from the loop switch toward the circle. On a "coming in" route the lead ends at x = 20.
  const Y = rail.yard;
  const X_SPOT = 150, X_SPOT_BEHIND = 176;         // where a train stands on the lead to be taken apart (the second: behind trains already made up)
  const X_FOOT = 28;                               // the foot of the lead: where a train that is ready to go stands
  const TRACK_OF = { freight: 'k1', steamRake: 'k2', thirdRake: 'k3', diesel: 'k4', repair: 'k3', early: 'k5', switcher: 'e4' };
  // (The repair train stands at the far end of track 3, with the third set of coaches outside it. Track 5 is the
  // early train's: the tracks only run clear of each other for their last stretch, and track 5's is about 60 m.)
  const yardP = (id) => rail.yardTrack(id);
  const throatS = (id) => yardP(id).L - layLen['d-' + id];
  const dOut = () => rail.durangoOut(HOME_D + 60, {});
  const dIn = () => rail.durangoIn(HOME_D + 60, {});
  const sOnOut = (x) => sPt(dOut(), rail.leadAt(x));
  const leadBusy = () => Object.values(svc).some((t) => t.madeUp);
  const yardJobs = [];
  let yardBusy = null;
  const SW = () => unitOf('SW1');
  // the switcher comes out of its track and stands on the lead beyond the yard's switches, counted on route P
  function* switcherOut(P) {
    const sw = SW(), home = yardP(TRACK_OF.switcher);
    if (sw.train.track !== home) onto(sw, home);
    yield* drive(sw, throatS(TRACK_OF.switcher) - 8, V.yard);
    onto(sw, P);
  }
  function* switcherHome() {
    const sw = SW(), home = yardP(TRACK_OF.switcher), P = sw.train.track;
    // back (or forward) to just beyond the switches, then into its own track
    const here = rail.leadAt(Y.xOut + 8), s = P.closestS(here[0], here[2]);
    yield* drive(sw, s, V.yard);
    onto(sw, home);
    yield* drive(sw, home.L - 3, V.yard, { gap: 1.5 });
  }
  const carsOf = (t) => (t.kind === 'freight' ? 'cars' : 'coaches');
  // put a train away: it stands on the lead. The engine cuts off; the switcher draws the cars back round the
  // curve and shoves them into their track; the engine backs round and runs into its own.
  function* putAway(t) {
    let uT = unitT(t);
    const P = uT.train.track, sLead = (x) => P.L - (x - 20);
    const rakeTrack = t.rakeTrack, stall = t.stall, same = stall === rakeTrack;
    say('Yardmaster', `${t.name}: cut off from your ${carsOf(t)}. Switcher, they go to track ${rakeTrack.slice(1)}.`);
    yield* wait(4);
    const uK = split(uT, 1);
    note(`${t.engineName} uncoupled from its ${carsOf(t)}.`);
    yield* drive(uT, uT.train.sFront + 6, V.yard * 0.5, { gap: 4 }); // the engine draws ahead a few metres (less, if a train stands close in front)
    yield* switcherOut(P);
    const sw = SW();
    say('Switcher 1', `coming down onto the ${carsOf(t)}.`);
    yield* drive(sw, endOn(uK, P, 'tail') - GAP, V.yard, { ignore: uK });
    yield* wait(3);
    const m = couple(uK, sw);
    note(`Switcher 1 coupled onto the ${carsOf(t)}.`);
    yield* drive(m, sLead(Y.xIn) - 8, V.yard);                        // draw back until the cars are clear of the yard switches
    const Kr = yardP(rakeTrack);
    onto(m, Kr);
    let engineIn = false;
    const carsIn = function* () {
      yield* drive(m, Kr.L - 3, V.yard, { gap: 1.5 });                // shove in
      yield* wait(3);
      split(m, m.blocks.length - 1);
      note(`${cap(carsOf(t))} set on track ${rakeTrack.slice(1)}.`);
      if (!same) yield* until(() => engineIn);
      yield* switcherHome();
    };
    const engineHome = function* () {
      uT = unitOf(t.engine);
      say('Yardmaster', `${t.engineName}: back round and into ${stall[0] === 'e' ? 'the engine house, stall ' : 'track '}${stall.slice(1)}.`);
      yield* drive(uT, sLead(stall[0] === 'e' ? Y.xOut : Y.xIn) - 8, V.yard);
      const Er = yardP(stall);
      onto(uT, Er);
      yield* drive(uT, Er.L - 3, V.yard, { gap: 1.5 });
      engineIn = true;
      note(`${t.engineName} is in ${stall[0] === 'e' ? 'the engine house' : 'track ' + stall.slice(1)}.`);
    };
    // an engine that lives in the engine house sets off for it as soon as its cars are off the lead
    if (same) { yield* carsIn(); yield* engineHome(); }
    else yield* all(carsIn(), (function* () { yield* until(() => m.train.sFront - m.train.length > throatS(rakeTrack) + 32); yield* engineHome(); })());
    const eb = blocks[t.engine];
    eb.rested = now; eb.duty = null;
    t.stored = true; t.madeUp = false; t.where = 'put away in the Durango yard';
  }
  // make a train up: the engine comes out and stands on the lead; the switcher fetches the cars and shoves them onto it
  function* makeUp(t) {
    const stall = t.stall, rakeTrack = t.rakeTrack, D = dOut(), xMake = t.xMake;
    const uE = unitOf(t.engine), Er = yardP(stall), Kr = yardP(rakeTrack);
    yield* take('yard', ['D:foot']);
    say('Yardmaster', `${t.engineName}: come out and stand on the lead for the ${t.name.toLowerCase()}.`);
    let m = null;
    yield* all(
      (function* () {
        if (uE.train.track !== Er) onto(uE, Er);
        yield* drive(uE, throatS(stall) - 8, V.yard);
        onto(uE, D);
        yield* drive(uE, sOnOut(xMake), V.yard, { gap: 4 });      // (the trains stand 7 m apart on the lead now they are longer)
      })(),
      (function* () {
        // the switcher follows the engine out once it is clear of the switches, and goes for the cars
        yield* until(() => uE.train.track === D && uE.train.sFront - uE.train.length > sOnOut(Y.xOut - 34));
        yield* switcherOut(Kr);
        const sw = SW(), uK = unitOf(t.rake);
        say('Switcher 1', `fetching the ${carsOf(t)} from track ${rakeTrack.slice(1)}.`);
        yield* drive(sw, endOn(uK, Kr, 'tail') - GAP, V.yard, { ignore: uK });
        yield* wait(3);
        m = couple(uK, sw);
        yield* drive(m, throatS(rakeTrack) - 8, V.yard);
        onto(m, D);
      })(),
    );
    yield* drive(m, endOn(uE, D, 'tail') - GAP, V.yard, { ignore: uE });
    yield* wait(3);
    const uT = couple(uE, m);
    note(`${t.engineName} coupled onto its ${carsOf(t)}.`);
    yield* wait(3);
    split(uT, uT.blocks.length - 1);
    yield* switcherHome();
    give('yard', ['D:foot']);
    t.stored = false; t.madeUp = true; t.where = 'made up, standing on the yard lead';
    say('Yardmaster', `${t.name} is made up.`);
  }
  // a made-up train goes back to its tracks (only when the sky is held at night and the freight needs the lead again)
  function* putBack(t) {
    onto(unitT(t), dIn());
    yield* putAway(t);
  }
  // the night freight lives on track 1 as a whole train. To be ready it backs out round the circle and
  // runs down the lead to its foot, where it waits for the last train of the day to pull in.
  function* freightReady() {
    const t = svc.freight, u = unitT(t), K = yardP(TRACK_OF.freight), D = dOut();
    yield* take('yard', ['D:foot']);
    say('Yardmaster', 'Night freight: back out of track 1 and stand at the foot of the lead.');
    if (u.train.track !== K) onto(u, K);
    t.stored = false; t.where = 'backing out of track 1';
    yield* drive(u, throatS(TRACK_OF.freight) - 8, V.yard);
    onto(u, D);
    yield* drive(u, sOnOut(X_FOOT), V.yard);
    give('yard', ['D:foot']);
    t.ready = true; t.where = 'ready at the foot of the yard lead, waiting for the last train to come in';
  }
  // the yard does one job at a time; it holds the lead and the loop while it works
  function* yardmaster() {
    for (;;) {
      if (!yardJobs.length) { yield; continue; }
      // A train already standing on the lead is dealt with first (its job holds the lead). Any other job waits,
      // still in the list, until the lead and loop are free: taking a job off the list and then waiting for the
      // lead let an arriving train slip onto it, and then neither could go on.
      let k = yardJobs.findIndex((j) => j.holder && keys.get('D:lead') === j.holder);
      if (k < 0) { if (!free('yard', ['D:lead', 'D:loop'])) { yield; continue; } k = 0; }
      const job = yardJobs.splice(k, 1)[0];
      yardBusy = job.text;
      note(job.text);
      if (job.holder) pass(job.holder, 'yard', ['D:lead', 'D:loop']);
      yield* take('yard', ['D:lead', 'D:loop']);
      yield* job.run();
      give('yard', ['D:lead', 'D:loop']);
      if (job.done) job.done();
      yardBusy = null;
    }
  }
  const queueMakeUp = (t) => yardJobs.push({ text: `Make up the ${t.name.toLowerCase()}.`, svc: t.id, run: () => makeUp(t) });

  // ---------------------------------------------------------------- a passenger train's routine
  function* passService(t) {
    for (;;) {
      const lead = t.lead ? svc[t.lead] : null;
      yield* until(() => t.go && (!lead || !lead.go && (lead.left.durango != null || !lead.active)));
      t.go = false; t.active = true;
      const u = unitT(t);
      // from the lead up to the platform
      yield* takePlat(t);
      const P = dOut();
      onto(u, P);
      t.madeUp = false; t.stored = false;
      t.where = 'pulling up to the Durango platform';
      yield* drive(u, sPt(P, rail.at(rail.platS.out)), V.plat);
      give(t, ['D:foot']);
      t.at = 0; t.atPlat = now; t.where = 'at the Durango platform, loading';
      yield* until(() => now >= t.departAt());
      for (let k = 0; k < 4; k++) { const stopped = yield* hop(t, 1); if (stopped && t.at < 4) yield* wait(T_HALT); }
      yield* wait(T_UNLOAD);
      yield* silvertonTurn(t, t.backAt);
      yield* until(() => now >= t.leaveAt());
      for (let k = 0; k < 4; k++) { const stopped = yield* hop(t, -1); if (stopped && t.at > 0) yield* wait(T_HALT); }
      yardJobs.push({ text: `Put the ${t.name.toLowerCase()} away.`, svc: t.id, holder: t, run: () => putAway(t) });
      yield* until(() => t.stored);
      t.active = false;
    }
  }

  // ---------------------------------------------------------------- the Silverton train
  // It lives at Silverton, on a station track. In the morning it comes down through the day's trains, meeting
  // them at the halts; at Durango the loop turns it and it goes straight back up, meeting them again on their
  // way home; then it turns on the wye and stands at Silverton for the night.
  function* silvertonService(t) {
    for (;;) {
      yield* until(() => t.go);
      t.go = false; t.active = true; t.stored = false; t.turned = true; t.at = 4;
      const u = unitT(t);
      t.where = 'at Silverton, loading';
      yield* wait(90);
      for (let k = 0; k < 4; k++) { const stopped = yield* hop(t, -1); if (stopped && t.at > 0) yield* wait(T_HALT); }
      t.where = 'on the yard lead at Durango, turned round by the loop';
      yield* wait(120);
      yield* takePlat(t);
      const P = dOut();
      onto(u, P);
      t.where = 'pulling up to the Durango platform';
      yield* drive(u, sPt(P, rail.at(rail.platS.out)), V.plat);
      give(t, ['D:foot', 'D:loop', 'D:lead']);
      t.at = 0; t.atPlat = now; t.where = 'at the Durango platform, loading';
      yield* wait(75);
      for (let k = 0; k < 4; k++) { const stopped = yield* hop(t, 1); if (stopped && t.at < 4) yield* wait(T_HALT); }
      yield* wait(T_UNLOAD);
      yield* silvertonTurn(t, () => now);
      t.where = 'at Silverton for the night'; t.active = false; t.stored = true;
    }
  }

  // ---------------------------------------------------------------- the night freight
  const siding = {};                                // halt id -> the block standing in its siding (or null)
  for (const h of HALTS) siding[h.id] = null;
  const silRake = { 1: null, 2: null };             // Silverton freight track -> the blocks standing on it, from the buffer stop outward
  const thrS = (k) => rail.freightTrack(k).L - layLen['s-f' + k];
  const silSouth = () => rail.silvertonOut(1, rail.sA - 300, {});
  const SW2_PARK = 90;                              // how far into the extra siding the Silverton switcher stands
  // A halt's siding has its switch at the upper end, so a train going up works it by pulling past and backing in.
  //   setting out: the engine and the car behind it pull ahead, back the car in, and come back for the train
  //   picking up:  the whole train, already past the switch, backs in onto the car and takes it away at the rear
  function* haltWork(t, h) {
    const job = t.work[h.id], u = unitT(t), P = u.train.track, SP = rail.spur(h.id);
    const past = (R) => sPt(R, rail.at(h.sw + 8));
    if (job === 'setout') {
      t.where = `at ${h.name}, setting out a car of supplies`;
      say(t.name, `at ${h.name}, setting out the supplies car.`);
      yield* wait(3);
      const rest = split(u, 2);                       // the engine keeps the car right behind it
      yield* drive(u, past(P) + u.train.length, V.yard);
      onto(u, SP);
      yield* drive(u, 3 + u.train.length, V.yard, { gap: 1.5 });
      yield* wait(3);
      const car = split(u, 1);
      siding[h.id] = car.blocks[0].id;
      note(`A car of supplies was left in the ${h.name} siding.`);
      yield* drive(u, past(SP) + u.train.length, V.yard);
      onto(u, P);
      yield* drive(u, endOn(rest, P, 'nose') + GAP + u.train.length, V.yard, { ignore: rest });
      yield* wait(3);
      couple(u, rest);
    } else {
      const carU = unitOf(siding[h.id]);
      t.where = `at ${h.name}, picking up the empty car`;
      say(t.name, `at ${h.name}, backing in for the empty.`);
      yield* wait(3);
      onto(u, SP);
      yield* drive(u, endOn(carU, SP, 'nose') + GAP + u.train.length, V.yard, { ignore: carU });
      yield* wait(3);
      couple(u, carU);
      siding[h.id] = null;
      note(`The empty car was picked up at ${h.name}.`);
      yield* drive(u, past(SP) + u.train.length, V.yard);
      onto(u, P);
    }
    delete t.work[h.id];
    t.where = 'at ' + h.name;
  }
  // Silverton, arriving: the train stops short of the wye. Its engine cuts off, turns on the wye and waits in the
  // street. The switcher comes down for the cars and sets them on a freight track to be unloaded.
  function* silvertonFreightIn(t) {
    const uE = unitT(t), kIn = t.inTrack, Fin = rail.freightTrack(kIn), SO = silSouth(), sw = unitOf('SW2'), F3 = rail.freightTrack(3);
    t.where = 'at Silverton, being taken apart';
    say('Silverton', `${t.name}: cut off, turn on the wye and wait in the street. Switcher 2, the loads go to freight track ${kIn}.`);
    yield* wait(4);
    const uC = split(uE, 1);
    note('The freight engine uncoupled at Silverton.');
    let carsIn = false;
    yield* all(
      (function* () {                                 // the engine: up the south leg and out onto the tail…
        const W1 = rail.wyeSouth();
        onto(uE, W1);
        yield* drive(uE, W1.L - 6, V.wye);
        yield* until(() => carsIn);
        const W2 = rail.wyeNorth(3);                  // …then back down the north leg, up the main and into street track 3
        onto(uE, W2);
        yield* drive(uE, 100, V.wye);
      })(),
      (function* () {                                 // the switcher: out of its siding, down the main onto the cars, away with them
        if (sw.train.track !== F3) onto(sw, F3);
        yield* drive(sw, thrS(3) - 8, V.yard);
        onto(sw, SO);
        say('Switcher 2', 'coming down for the loads.');
        yield* drive(sw, endOn(uC, SO, 'nose') - GAP, V.yard, { ignore: uC });
        yield* wait(3);
        turnAbout(uC, SO);
        const m = couple(uC, sw);
        note('Switcher 2 coupled onto the loaded cars.');
        yield* drive(m, sPt(SO, rail.silAt(sil.A_THROAT + 8)), V.yard);
        onto(m, Fin);
        yield* drive(m, Fin.L - 3, V.yard, { gap: 1.5 });
        yield* wait(3);
        silRake[kIn] = m.blocks.slice(0, -1).map((b) => b.id);
        split(m, m.blocks.length - 1);
        note(`The loads are on freight track ${kIn} at Silverton, being unloaded.`);
        carsIn = true;
      })(),
    );
    give(t, ['S:throat', 'S:tail']);
    t.st = 3; t.parked = true; t.where = 'at Silverton: cars being unloaded, engine waiting in the street';
  }
  // Silverton, leaving: the engine comes down out of the street; the switcher brings last night's empties out of the
  // other freight track and shoves them onto it.
  function* silvertonFreightOut(t) {
    const kIn = t.inTrack, kOut = 3 - kIn, Fin = rail.freightTrack(kIn), Fout = rail.freightTrack(kOut), F3 = rail.freightTrack(3);
    const SO = silSouth(), W = rail.wyeNorth(3), sw = unitOf('SW2'), uE = unitT(t);
    // the way home first, so that nothing is sent up the line while the train is being put together
    let g = null;
    yield* until(() => (g = grant(t, 4, -1)) != null);
    t.pre = g; t.parked = false; t.asmAt = now;
    t.where = 'at Silverton, being put together for the run home';
    say('Silverton', `${t.name}: come down out of the street. Switcher 2, bring the empties out of track ${kOut}.`);
    if (uE.train.track !== W) onto(uE, W);
    yield* drive(uE, sPt(W, rail.silAt(sil.A_S2 + 6)), V.wye);
    const uOut = unitOf(silRake[kOut][0]);
    if (sw.train.track !== Fin) onto(sw, Fin);
    yield* drive(sw, thrS(kIn) - 8, V.yard);
    onto(sw, Fout);
    yield* drive(sw, endOn(uOut, Fout, 'tail') - GAP, V.yard, { ignore: uOut });
    yield* wait(3);
    const m = couple(uOut, sw);
    yield* drive(m, thrS(kOut) - 8, V.yard);
    onto(m, SO);
    yield* drive(m, endOn(uE, SO, 'tail') - GAP, V.yard, { ignore: uE });
    yield* wait(3);
    const uT = couple(uE, m);
    silRake[kOut] = null;
    note('The night freight is together again with the empties.');
    yield* wait(3);
    const swU = split(uT, uT.blocks.length - 1);
    // the train draws ahead clear of the freight tracks, and the switcher goes back to its siding
    onto(uT, SO);
    yield* drive(uT, uT.train.sFront + 34, V.wye);
    onto(swU, F3);
    yield* drive(swU, thrS(3) - 8, V.yard);
    yield* drive(swU, thrS(3) + SW2_PARK, V.yard, { gap: 1.5 });
    give(t, ['S:st3']);
    t.inTrack = kOut;                                 // tomorrow's loads go where tonight's empties stood
    t.st = 1;
  }
  // when must the freight start for home? So that it is in about five minutes before the first morning train leaves.
  function freightDue(t) {
    if (now < t.arr + 200) return false;
    const s = sky();
    if (s.toDawn == null) return now >= t.arr + T_STAY;             // the sky is held still: a set stay
    if (s.cycle && s.toDawn > s.cycle * 0.75) return true;          // dawn has already come: it is late, go
    return s.toDawn <= T_AHEAD - T_DEP + T_HOME + T_ASM;
  }
  function* freightService(t) {
    for (;;) {
      yield* until(() => t.go && t.ready);
      t.go = false; t.ready = false; t.active = true;
      yield* takePlat(t);
      t.at = 0;
      for (let k = 0; k < 4; k++) { yield* hop(t, 1); const h = haltOf[ST[t.at]]; if (h && t.work[h.id]) yield* haltWork(t, h); }
      yield* silvertonFreightIn(t);
      yield* until(() => freightDue(t));
      yield* silvertonFreightOut(t);
      for (let k = 0; k < 4; k++) yield* hop(t, -1);
      t.active = false;
    }
  }

  // ---------------------------------------------------------------- setting the railroad up
  const mk = host.make;
  const steamKinds = ['473', '481', '493'];
  steamKinds.forEach((n, i) => mkBlock('E' + n, 'No. ' + n, 'steam', mk.steam(n), { stall: 'e' + (i + 1), rested: -i, duty: null }));
  mkBlock('D101', 'Diesel 101', 'diesel', mk.diesel('101'));
  mkBlock('E478', 'No. 478', 'steam', mk.steam('478'));                // the freight's own engine: it lives on track 1 with its train
  mkBlock('D103', 'Diesel 103', 'diesel', mk.diesel('103'));
  mkBlock('SW1', 'Switcher 1', 'switcher', mk.switcher('1'));
  mkBlock('SW2', 'Switcher 2', 'switcher', mk.switcher('2'));
  // Ten cars each, like the real trains: nine coaches with the concession car among them (the steam train's last
  // car is the open-air one). An engine and tender with ten cars is 140 m, a diesel with ten 134 m. What has to
  // hold them: the tail of the Silverton wye (175 m), the yard lead (three trains nose to tail between its foot
  // and the yard switches: 465 m), each yard track's clear stretch (200 m and more), the passing tracks (231 m).
  mkBlock('K1', 'coaches', 'rake', mk.coaches(10, true));              // the steam train
  mkBlock('K2', 'coaches', 'rake', mk.coaches(10, false));             // the diesel train
  mkBlock('K3', 'coaches', 'rake', mk.coaches(10, false));             // the second steam train and the night special
  mkBlock('K4', 'coaches', 'rake', mk.coaches(10, false));             // the early train (Diesel 103)
  for (let i = 1; i <= 4; i++) mkBlock('P' + i, 'supplies car', 'car', mk.freightCars('supplies', 1, i));
  mkBlock('FA', 'freight cars', 'rake', mk.freightCars('mixed', 3, 0));
  mkBlock('FB', 'freight cars', 'rake', mk.freightCars('mixed', 3, 1));
  const setEngine = (t, b) => { b.duty = t.id; Object.assign(t, { engine: b.id, engineName: b.name, stall: b.stall }); };
  // the steam engine that has rested longest and is not spoken for
  function pickSteam() {
    const home = steamKinds.map((n) => blocks['E' + n]).filter((b) => !b.duty && b.unit.blocks.length === 1);
    home.sort((p, q) => p.rested - q.rested);
    return home[0];
  }
  mkSvc({ id: 'steam', name: 'Steam train', kind: 'pass', rake: 'K1', rakeTrack: TRACK_OF.steamRake, xMake: X_FOOT, lead: null });
  mkSvc({ id: 'diesel', name: 'Diesel train', kind: 'pass', engine: 'D101', engineName: 'Diesel 101', rake: 'K2', rakeTrack: TRACK_OF.diesel, stall: TRACK_OF.diesel, xMake: 175, lead: 'steam' });
  mkSvc({ id: 'third', name: 'Second steam train', kind: 'pass', rake: 'K3', rakeTrack: TRACK_OF.thirdRake, xMake: 316, lead: 'diesel' });
  mkSvc({ id: 'special', name: 'Night special', kind: 'pass', rake: 'K3', rakeTrack: TRACK_OF.thirdRake, xMake: X_FOOT, lead: null, night: true, nonstop: true });
  // the fourth passenger train: it goes up in the night, meets the special (or the freight) coming down, and is home by morning
  mkSvc({ id: 'early', name: 'Early train', kind: 'pass', engine: 'D103', engineName: 'Diesel 103', rake: 'K4', rakeTrack: TRACK_OF.early, stall: TRACK_OF.early, xMake: X_FOOT, lead: null, night: true });
  mkSvc({ id: 'freight', name: 'Night freight', kind: 'freight', engine: 'E478', engineName: 'No. 478', nonstop: true, work: {}, inTrack: 1 });
  setEngine(svc.steam, blocks.E481);
  let dayStart = 0;
  const tDep = () => (dayNo <= 1 ? T_FIRST : T_DEP);              // (a new game: five minutes to find the station before the first train goes)
  svc.steam.departAt = () => dayStart + tDep();
  svc.steam.leaveAt = () => svc.steam.arr + T_SIL_LEAVE;
  for (const t of [svc.diesel, svc.third]) {
    const lead = svc[t.lead];
    t.departAt = () => Math.max(dayStart + tDep(), (lead.left.durango ?? 1e12) + T_FOLLOW);
    t.leaveAt = () => Math.max(t.arr + 240, (lead.left.silverton ?? 1e12) + T_FOLLOW);
  }
  for (const t of [svc.steam, svc.diesel, svc.third]) t.backAt = () => t.arr + T_SIL_BACK;
  svc.special.departAt = () => svc.special.atPlat + 75;
  svc.special.backAt = () => now;
  svc.special.leaveAt = () => svc.special.turnedAt + 60;
  svc.early.departAt = () => svc.early.atPlat + 75;
  svc.early.backAt = () => now;
  svc.early.leaveAt = () => svc.early.turnedAt + 90;
  // (A train still out when the day begins is let in first: see takePlat.)
  // The early train, following the special up, waits at Needleton until the special has come back down past it.
  svc.early.holdUp = () => { const S = svc.special; return S.active && (S.onLine || S.at === 4) && (S.dir > 0 || S.at === 4); };
  // where everything stands when the game starts: early morning, both trains made up on the yard lead, the
  // freight home on track 1, a car of supplies in two of the three sidings, last night's empties at Silverton
  {
    const D = dOut();
    mkUnit([blocks.E481, blocks.K1], D, sOnOut(svc.steam.xMake));
    mkUnit([blocks.D101, blocks.K2], D, sOnOut(svc.diesel.xMake));
    svc.steam.madeUp = svc.diesel.madeUp = true; svc.steam.stored = svc.diesel.stored = false;
    svc.steam.where = svc.diesel.where = 'made up, standing on the yard lead';
    for (const n of ['473', '493']) { const b = blocks['E' + n], P = yardP(b.stall); mkUnit([b], P, P.L - 3); }
    const at = (id, bl) => { const P = yardP(id); return mkUnit(bl, P, P.L - 3); };
    at(TRACK_OF.switcher, [blocks.SW1]);
    at(TRACK_OF.freight, [blocks.E478, blocks.P1, blocks.FA]);
    svc.freight.where = 'in the Durango yard on track 1';
    if (mk.repair) at(TRACK_OF.repair, [mkBlock('RPR', 'Repair train', 'repair', mk.repair())]);
    { const P = yardP(TRACK_OF.thirdRake); mkUnit([blocks.K3], P, P.L - 3 - (blocks.RPR ? blocks.RPR.unit.train.length + 1.5 : 0)); }
    {                                                    // the early train, put away on track 5: its coaches, then its engine nearest the switches
      const P = yardP(TRACK_OF.early);
      const uK = mkUnit([blocks.K4], P, P.L - 3);
      mkUnit([blocks.D103], P, P.L - 3 - uK.train.length - 1.5);
      svc.early.where = 'put away in the Durango yard';
    }
    for (const [hid, b] of [[HALTS[1].id, blocks.P2], [HALTS[2].id, blocks.P3]]) { mkUnit([b], rail.spur(hid), 3 + b.cars[0].length); siding[hid] = b.id; }
    const F2 = rail.freightTrack(2), F3 = rail.freightTrack(3);
    mkUnit([blocks.P4, blocks.FB], F2, F2.L - 3);
    silRake[2] = ['P4', 'FB'];
    if (mk.spare) {                                     // the Silverton train: No. 486 with a coach, two freight cars and a caboose
      const cars = mk.spare();
      mkBlock('E486', 'No. 486', 'steam', cars.slice(0, 2));
      mkBlock('M1', 'mixed train cars', 'rake', cars.slice(2));
      const W = rail.wyeNorth(1), len = cars.reduce((a, c) => a + c.length + GAP, -GAP);
      mkUnit([blocks.E486, blocks.M1], W, 8 + len);
      mkSvc({ id: 'mixed', name: 'Silverton train', kind: 'pass', engine: 'E486', engineName: 'No. 486', at: 4, st: 1, turned: true, where: 'at Silverton for the night' });
      keys.set('S:st1', svc.mixed);
      svc.mixed.leaveAt = () => now; svc.mixed.backAt = () => now; svc.mixed.departAt = () => now;
      run('mixed', silvertonService(svc.mixed));
    }
    mkUnit([blocks.SW2], F3, thrS(3) + SW2_PARK);
  }

  // ---------------------------------------------------------------- the plan
  let phase = 'morning', dayNo = 0, nightNo = 0, askSpecial = false, askThird = false;
  const nightIdle = () => svc.freight.stored && !svc.freight.go && !svc.special.active && !svc.special.go && !svc.early.go && !svc.early.madeUp && !yardJobs.length && !yardBusy;
  const thirdOn = (n) => !!(host.third ? host.third(n) : n % 2 === 0);
  function* day() {
    dayNo++;
    const todays = thirdOn(dayNo) || askThird ? [svc.steam, svc.diesel, svc.third] : [svc.steam, svc.diesel];
    askThird = false;
    phase = 'morning';
    // normally they were all made up in the night; if not (the sky was held, or the night ran late), now
    for (const t of todays) if (!t.madeUp) { if (t !== svc.diesel) setEngine(t, pickSteam()); queueMakeUp(t); }
    yield* until(() => todays.every((t) => t.madeUp));
    if (todays.length > 2) note('Today the second steam train runs as well.');
    dayStart = Math.max(now, (svc.freight.inAt ?? -1e9) + T_AHEAD - T_DEP);
    for (const t of todays) { t.left = {}; t.arr = null; t.inAt = null; t.go = true; }
    const M = svc.mixed;
    if (M && M.stored && !M.active && !skyHeld()) { M.left = {}; M.go = true; }
    phase = 'day';
    // afternoon: once the first train has started for home the freight is got ready
    yield* until(() => todays[0].left.silverton != null && (!M || !(M.go || M.active) || M.left.durango != null));   // (the Silverton train needs the foot of the lead to get to the platform)
    yardJobs.push({ text: 'Get the night freight ready.', svc: 'freight', run: freightReady });
    // evening: the moment the last train pulls in, the night's work begins
    const last = todays[todays.length - 1];
    yield* until(() => last.inAt != null);
    yield* night(todays);
  }
  function* night(todays) {
    nightNo++;
    const n = nightNo - 1, F = svc.freight;
    F.work = { [HALTS[n % 3].id]: 'setout', [HALTS[(n + 1) % 3].id]: 'pickup' };
    F.left = {}; F.go = true;
    phase = 'evening';
    yield* until(() => todays.every((t) => t.stored) && F.left.durango != null);    // the day's trains are away, the freight has gone
    phase = 'night';
    // Is there night enough left? (Each takes most of an hour. On a night that began late they stay home, and
    // the railroad is back on time by morning.)
    const left = () => { const k = sky(); return k.toDawn == null ? 1e9 : k.cycle && k.toDawn > k.cycle * 0.75 ? 0 : k.toDawn; };
    const E = svc.early, S = svc.special, cyc = sky().cycle || 7680;
    // the special goes first: up to Silverton, round the wye and straight home
    const special = (askSpecial || !!(host.special ? host.special(nightNo) : true)) && left() > cyc * 0.36;
    askSpecial = false;
    if (special) {
      setEngine(S, pickSteam());
      note(`Tonight a special runs to Silverton and back behind ${S.engineName}.`);
      queueMakeUp(S);
      yield* until(() => S.madeUp);
      S.left = {}; S.go = true;
      yield* until(() => !S.go && !S.madeUp && S.where.startsWith('at the Durango platform'));
    }
    // the early train leaves behind it, long before the special is back. It pulls into the passing track at
    // Needleton and waits there until the special has come down past it, then goes on to Silverton and home.
    const early = skyHeld() !== 'night' && E.stored && !E.active && left() > cyc * 0.3;
    if (early) {
      queueMakeUp(E);
      yield* until(() => E.madeUp);
      E.left = {}; E.go = true;
      yield* until(() => !E.go && !E.madeUp);                 // it has pulled up to the platform: the lead is free again
    }
    // tomorrow's trains are put together in the night and stand ready on the lead
    // (not while the sky is held at night: there is no morning coming, and the freight will need the lead)
    if (skyHeld() !== 'night') {
      setEngine(svc.steam, pickSteam());
      note(`Tomorrow ${svc.steam.engineName} takes the steam train.`);
      queueMakeUp(svc.steam);
      queueMakeUp(svc.diesel);
      if (thirdOn(dayNo + 1) || askThird) {
        if (special) yield* until(() => S.stored && !S.active);       // it uses the special's coaches
        setEngine(svc.third, pickSteam());
        queueMakeUp(svc.third);
      }
    }
    yield* until(nightIdle);
  }
  // the sky held at night: no day trains, so one night's work follows another
  function* heldNight() {
    for (const t of [svc.third, svc.diesel, svc.steam]) {
      if (!t.madeUp) continue;
      const tt = t;
      yardJobs.push({ text: `Put the ${tt.name.toLowerCase()} back on its tracks.`, svc: tt.id, run: () => putBack(tt) });
      yield* until(() => tt.stored);
    }
    yardJobs.push({ text: 'Get the night freight ready.', svc: 'freight', run: freightReady });
    yield* until(() => svc.freight.ready);
    yield* night([]);
  }
  function* planner() {
    for (;;) {
      yield* until(nightIdle);
      if (isNight() && skyHeld() === 'night') {
        yield* wait(150);
        if (isNight() && skyHeld() === 'night' && nightIdle()) yield* heldNight();
        continue;
      }
      if (!dayOK()) { yield; continue; }
      yield* day();
    }
  }

  function run(name, gen) { scripts.push({ name, gen }); }
  run('yardmaster', yardmaster());
  run('steam', passService(svc.steam));
  run('diesel', passService(svc.diesel));
  run('third', passService(svc.third));
  run('special', passService(svc.special));
  run('early', passService(svc.early));
  run('freight', freightService(svc.freight));
  run('planner', planner());

  function tick(dt) {
    DT = dt; now += dt;
    for (const u of units) u.moved = false;
    for (let i = 0; i < scripts.length; i++) {
      const sc = scripts[i];
      try { if (sc.gen.next().done) scripts.splice(i--, 1); } catch (e) { warn(`routine "${sc.name}" stopped: ${e && e.stack ? e.stack : e}`); scripts.splice(i--, 1); }
    }
    for (const u of units) if (!u.moved && u.train.v !== 0) u.train.v = 0;
  }

  // seconds until a train standing at a platform leaves it (null if it is not at one)
  function leavesIn(t) {
    if (!t.where || t.kind !== 'pass') return null;
    if (t.where.startsWith('at the Durango platform, loading')) return Math.max(0, t.departAt() - now);
    if (t.where.startsWith('at Silverton, loading')) return Math.max(0, t.leaveAt() - now);
    return null;
  }
  // what stands where: for the yard office's board
  function inventory() {
    const out = {};
    const put = (key, u) => { (out[key] = out[key] || []).push(u.blocks.map((b) => b.name).join(' + ')); };
    for (const u of units) {
      const c = u.train.cars[Math.floor(u.train.cars.length / 2)].group.position;
      let best = null, bd = 6.25;
      for (const [name, pts] of Object.entries(rail.lay)) {
        if (name === 'main' && bd < 6.25) continue;
        const step = name === 'main' ? 6 : 2;
        for (let i = 0; i < pts.length; i += step) { const dx = pts[i][0] - c.x, dz = pts[i][2] - c.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = name; } }
      }
      put(best || 'line', u);
    }
    return out;
  }
  return {
    tick, units, blocks, svc, keys, radio, notes, leavesIn, yardJobs, scripts, siding, silRake, inventory,
    get now() { return now; }, get phase() { return phase; }, get yardBusy() { return yardBusy; },
    get dayNo() { return dayNo; }, get rescues() { return rescues; }, get nightNo() { return nightNo; }, get dayStart() { return dayStart; },
    // the yard office's tools: ask for a night special tonight, or for the second steam train tomorrow
    ask(what) { if (what === 'special') askSpecial = true; else if (what === 'third') askThird = true; return what; },
    asked: () => ({ special: askSpecial, third: askThird }),
    times: { T_HOME, T_ASM, T_AHEAD },
  };
}
