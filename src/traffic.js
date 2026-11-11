// traffic.js — what is in a train's way on the route it will actually take.
//
// Every stretch of rail belongs to a "table" (the main line, a branch, a yard track,
// a siding …). An autopilot that only looks along its own table is blind at every
// switch: the train ahead turns off and vanishes, a train from a side track appears
// out of nowhere, and the two drive through each other. lookAhead() closes those
// gaps. It reports the room a train has before the nearest thing in its way:
//
//   · the tail of a train ahead on the same table (also if the two already overlap)
//   · the tail of a train that has turned off but has not rolled clear of this table
//   · a train beyond the next switch or join on the route
//   · a join it must not foul: another train is across it, coming up to it on the
//     other track, or holds the join's lock (see "locks" below)
//   · a train of another table that is physically on the rails just ahead (two lines
//     that share a stretch of track), found by looking at where its cars really are
//
// Result: { gap, v, auto, hold }
//   gap   clear metres from the nose to the obstacle's tail (may be negative)
//   v     that obstacle's speed
//   auto  true if the obstacle is on autopilot (it never brakes harder than we can)
//   hold  metres to a spot the nose must not pass right now (Infinity = none)
// followCap() turns that into the fastest speed the train may run at.

import * as THREE from 'three';
import { wrap } from './util.js';

export const HOLD = 28;        // stop this far short of a join: the other track stays clear
export const STAND_GAP = 30;   // room left behind a standing train on the open line
const BRAKE = 0.8;             // braking the rule plans with (autopilots can manage 1.1)
const K_AUTO = 0.6;            // share of an autopilot leader's speed a follower may count on
const CLAIM_AFTER = 30;        // seconds held at a join before a train asks for a turn

// Locks. Two trains reaching a join at the same moment from its two tracks used to
// talk themselves into going together. So every join has a lock, like a signal box:
// a train may only run up to a join while it holds the lock, it takes the lock when
// it gets near (as long as nobody else has it), and it keeps it until its tail is
// clear. A train that is refused stops short of the join if it still can; if it can
// not stop any more it carries on, and the holder (who can see that) waits for it.
// The main line still comes first: a train on the joining track only asks for the
// lock when the main is clear, or after it has waited CLAIM_AFTER seconds. Refused
// trains queue, and the head of the queue gets the lock next.

// How far short of a join a train has to stop to leave the other track clear. It
// depends on how gently the two tracks come together, so it is measured: the
// distance back from the join at which they are 4.6 m apart, plus a little.
const _va = new THREE.Vector3(), _vb = new THREE.Vector3();
export function holdFor(jn) {
  if (jn._hold != null) return jn._hold;
  const A = jn.table, Bt = jn.target.table;
  let d = 8;
  for (; d <= 70; d += 2) {
    const sa = A.open ? jn.s - d : wrap(jn.s - d, A.L);
    const sb = Bt.open ? jn.target.s - d : wrap(jn.target.s - d, Bt.L);
    if (sa < 0 || sb < 0) break;
    A.posAt(sa, _va); Bt.posAt(sb, _vb);
    if (Math.hypot(_va.x - _vb.x, _va.z - _vb.z) >= 4.6) break;
  }
  jn._hold = Math.min(70, Math.max(HOLD - 6, d + 3));
  return jn._hold;
}

let serialSeq = 0;
const serial = (t) => t._serial || (t._serial = ++serialSeq);

// Where the tail of a train that has just left `table` through a switch still sits
// on it (Infinity = not on it at all, -Infinity = on it, position unknown).
export function tailOnTable(train, table) {
  const ln = train.link;
  if (!ln) return Infinity;
  for (let k = ln.prev; k; k = k.prev) if (k.table === table) return -Infinity;
  if (ln.table !== table) return Infinity;
  if (ln.side >= 0) return -Infinity;
  let rel = (train.sFront - train.length) - ln.sHere;          // negative while the tail is still behind the switch
  const tb = train.track;
  if (!tb.open) { const L = tb.L; rel = ((rel % L) + L * 1.5) % L - L / 2; }
  return rel < 0 ? ln.sThere + rel : Infinity;
}

export function followCap(r, stand = STAND_GAP) {
  let cap = Infinity;
  if (r.gap !== Infinity) {
    if (r.gap <= stand) cap = 0;
    else {
      const k = r.auto ? K_AUTO : 0;
      cap = Math.sqrt(k * r.v * r.v + 2 * BRAKE * (r.gap - stand));
    }
  }
  if (r.hold !== Infinity) cap = Math.min(cap, r.hold <= 0.5 ? 0 : Math.sqrt(2 * BRAKE * (r.hold - 0.5)));
  return cap;
}

export function createTraffic({ junctions, alwaysJoins, byTable }) {
  const transfersOn = new Map();   // table -> forward transfer points on it
  const joinsInto = new Map();     // table -> joins that land on it
  const push = (m, k, v) => { let a = m.get(k); if (!a) { a = []; m.set(k, a); } a.push(v); };
  for (const jn of alwaysJoins) {
    push(transfersOn, jn.table, { s: jn.s, jn });
    push(joinsInto, jn.target.table, jn);
  }
  for (const j of junctions) for (const en of j.entries) push(transfersOn, en.table, { s: en.s, j, en });

  let linked = [];
  let time = 0;
  // where every car really is, in 16 m squares, for the look at the rails ahead
  const CELL = 16;
  const carGrid = new Map();          // cell number -> cars in it (arrays and records are reused every frame)
  const cellsUsed = [], carPool = [];
  let carCount = 0;
  const cellKey = (gx, gz) => (gx + 8192) * 16384 + (gz + 8192);
  const PROBES = [10, 24, 38, 52, 66, 80, 96, 114, 134];
  const _pp = new THREE.Vector3(), _pt = new THREE.Vector3(), _dt = new THREE.Vector3();
  const res = { gap: Infinity, v: 0, auto: true, hold: Infinity };
  const near = { gap: Infinity, v: 0, auto: true, who: null };

  function enqueue(jn, train) {
    const q = jn.queue || (jn.queue = []);
    for (const w of q) if (w.train === train) { w.t = time; return; }
    q.push({ train, t: time });
  }
  // true: this train holds the join's lock (and may run up to it)
  function wantJoin(jn, train) {
    if (jn.lock === train) { jn.lockT = time; return true; }
    const q = jn.queue;
    if (jn.lock || (q && q.length && q[0].train !== train)) { enqueue(jn, train); return false; }
    if (q && q.length) q.shift();
    jn.lock = train; jn.lockT = time;
    return true;
  }
  const canStopFor = (v, room) => room - 0.5 >= v * v / (2 * BRAKE);

  // call once a frame, before the autopilots run
  function refresh(trains, dt) {
    time += dt;
    // locks: a holder keeps its lock while it is in the join (from the stopping point
    // before it until its tail is clear) or still asking; otherwise it lapses
    for (const jn of alwaysJoins) {
      const h = jn.lock;
      if (h) {
        const H = holdFor(jn), Tt = jn.target.table, Ts = jn.table;
        let inside = false;
        if (h.track === Tt) {
          let past = h.sFront - (jn.target.s - H);
          if (!Tt.open) past = wrap(past, Tt.L);
          inside = past >= 0 && past < H + h.length + 8;
        }
        if (!inside && h.track === Ts) {
          let tj = jn.s - h.sFront;
          if (!Ts.open) tj = wrap(tj, Ts.L);
          inside = tj >= 0 && tj < H + 2;
        }
        if (inside) jn.lockT = time;
        else if (time - jn.lockT > 1) jn.lock = null;
      }
      const q = jn.queue;
      if (q && q.length) for (let i = q.length - 1; i >= 0; i--) if (time - q[i].t > 1.5) q.splice(i, 1);
    }
    linked = [];
    for (const a of cellsUsed) a.length = 0;
    cellsUsed.length = 0;
    carCount = 0;
    for (const e of trains) {
      const t = e.train;
      t._auto = !!(e.controller || e.dsAi);      // hand-driven and runaway trains can stop much harder
      if (t.link) linked.push(t);
      // which way it is heading (autopilots only ever run forwards along their track)
      t.track.tanAt(t.track.open ? Math.min(Math.max(t.sFront, 0), t.track.L) : wrap(t.sFront, t.track.L), _dt);
      const dl = Math.hypot(_dt.x, _dt.z) || 1;
      t._dx = _dt.x / dl; t._dz = _dt.z / dl;
      for (const car of t.cars) {
        const p = car.group.position;
        const k = cellKey(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
        let a = carGrid.get(k);
        if (!a) { a = []; carGrid.set(k, a); }
        if (!a.length) cellsUsed.push(a);
        const c = carPool[carCount] || (carPool[carCount] = { x: 0, y: 0, z: 0, half: 6, train: null });
        carCount++;
        c.x = p.x; c.y = p.y; c.z = p.z; c.half = (car.length || 12) / 2; c.train = t;
        a.push(c);
      }
    }
  }

  // Is a train from ANOTHER table standing or running on the rails ahead of this one?
  // Walks a few points up the track and looks for cars within a body's width of it.
  function railsAhead(train, table, s, maxD, out) {
    const L = table.L, open = !!table.open;
    out.gap = Infinity; out.v = 0; out.auto = true;
    for (const d of PROBES) {
      if (d > maxD) break;
      let sp = s + d;
      if (open) { if (sp > L - 1) break; } else sp = wrap(sp, L);
      table.posAt(sp, _pp); table.tanAt(sp, _pt);
      const tl = Math.hypot(_pt.x, _pt.z) || 1, tx = _pt.x / tl, tz = _pt.z / tl;
      const gx = Math.floor(_pp.x / CELL), gz = Math.floor(_pp.z / CELL);
      for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
        const a = carGrid.get(cellKey(gx + ix, gz + iz));
        if (!a || !a.length) continue;
        for (const c of a) {
          const o = c.train;
          if (o === train || o.track === table) continue;          // same-table trains are measured exactly elsewhere
          if (Math.abs(c.y - _pp.y) > 3) continue;                 // on a bridge above, or in a tunnel below
          if (o._dx * tx + o._dz * tz < 0.2) continue;             // not going my way: not something to follow
          const rx = c.x - _pp.x, rz = c.z - _pp.z;
          const along = rx * tx + rz * tz, lat = Math.abs(rx * tz - rz * tx);
          if (lat > 2.3 || Math.abs(along) > c.half + 8) continue;
          const g = d + along - c.half;
          if (g < out.gap) { out.gap = g; out.v = o.v; out.auto = o._auto !== false; }
        }
      }
      if (out.gap < d) break;                                       // nothing further on can be nearer
    }
    return out;
  }
  const _ra = { gap: Infinity, v: 0, auto: true };

  // nearest train whose body is at or ahead of position s on `table`
  function nearestAhead(table, s, me, sameSpotRule) {
    const L = table.L, open = !!table.open;
    let gap = Infinity, v = 0, auto = true, who = null;
    const arr = byTable.get(table);
    if (arr) {
      for (const o of arr) {
        if (o === me) continue;
        let lead = o.sFront - s;
        if (open) { if (lead < 0) continue; } else lead = wrap(lead, L);
        // two trains on exactly the same spot: the older one goes, the newer one waits
        if (sameSpotRule && lead < 0.05 && serial(me) < serial(o)) continue;
        const g = lead - o.length;
        if (g < gap) { gap = g; v = o.v; auto = o._auto !== false; who = o; }
      }
    }
    for (const o of linked) {
      if (o === me) continue;
      const ln = o.link;
      if (!ln || ln.table !== table) continue;
      let toSwitch = ln.sThere - s;
      if (open) { if (toSwitch < 0) continue; } else { toSwitch = wrap(toSwitch, L); if (toSwitch > L / 2) continue; }
      const tail = tailOnTable(o, table);
      if (tail === Infinity) continue;
      let g = tail === -Infinity ? 0 : tail - s;
      if (!open && tail !== -Infinity) g = wrap(g + L / 2, L) - L / 2;
      if (g < gap) { gap = g; v = o.v; auto = o._auto !== false; who = o; }
    }
    near.gap = gap; near.v = v; near.auto = auto; near.who = who;
    return near;
  }

  // May a train waiting at a join go? Trains already on the other track come first:
  // one coming up to the join, one standing in it, or one waiting its own turn at it.
  // A train that has asked for a turn (hasClaim) no longer gives way to waiting trains.
  // haveLock: I hold the join's lock, so autopilot trains on the other track will stop
  // for me if they can; only the ones in the join or too close to stop are in my way.
  function mergeClear(tt, ts, me, haveLock, H) {
    const L = tt.L, open = !!tt.open;
    const arr = byTable.get(tt);
    if (!arr) return true;
    for (const o of arr) {
      if (o === me) continue;
      let short = ts - o.sFront;                         // its nose is this far short of the merge
      if (open) { if (short < 0) continue; } else short = wrap(short, L);
      if (short < H - 1.5) return false;                 // in the join itself
      if (haveLock && o._auto !== false) {
        if (o.v > 0.3 && !canStopFor(o.v, short - H - 4)) return false;
      } else if (o.v > 0.3) {
        if (short < Math.max(70 + o.v * 9, o.v * o.v / (2 * BRAKE) + H + 15)) return false;
      } else if (short < 70 && !haveLock) return false;  // waiting at the join: its turn first
    }
    return true;
  }

  function lookAhead(train) {
    const table = train.track, L = table.L, open = !!table.open, s = train.sFront;
    const range = Math.max(240, 60 + train.v * train.v / 1.2);
    const a = nearestAhead(table, s, train, true);
    let gap = a.gap, v = a.v, auto = a.auto, hold = Infinity;

    // the next switch or join on my route
    let hopD = Infinity, hop = null, hopTarget = null;
    const list = transfersOn.get(table);
    if (list) {
      for (const t of list) {
        let target;
        if (t.jn) target = t.jn.target;
        else {
          // (a train with an order may have its own idea about a switch: train._routeJ)
          const state = (train._routeJ && train._routeJ.get(t.j)) || train._routeDefault || t.j.state;
          target = state === 'branch' ? t.en.branch : t.en.straight;
          if (!target || target.table === table) continue;
        }
        let d = t.s - s;
        if (open) { if (d < 0) continue; } else d = wrap(d, L);
        if (d < hopD && d < range) { hopD = d; hop = t; hopTarget = target; }
      }
    }
    // its own switch into a special yard (train._hop = { table, s, target })
    const own = train._hop;
    if (own && own.table === table) {
      let d = own.s - s;
      if (open) { if (d < 0) d = Infinity; } else d = wrap(d, L);
      if (d < hopD && d < range) { hopD = d; hop = own; hopTarget = own.target; }
    }
    let waitingAtJoin = false;
    if (hop) {
      const tt = hopTarget.table, ts = hopTarget.s;
      const H = hop.jn ? holdFor(hop.jn) : HOLD;
      if (hopD < gap) {
        const b = nearestAhead(tt, ts, train, false);
        if (b.gap < 0) {
          // A train lies across the far side of the switch. If it came off my own track I am
          // simply following it (its tail was found above); otherwise keep clear of the switch.
          const mine = b.who && b.who.link && b.who.link.table === table;
          if (!mine) hold = Math.min(hold, hopD - H);
        } else if (hopD + b.gap < gap) { gap = hopD + b.gap; v = b.v; auto = b.auto; }
      }
      // A join is checked by every train for itself, also one that is following another
      // train up to it: the train ahead getting a clear run says nothing about mine.
      if (hop.jn && hopD > H - 3) {
        const jn = hop.jn;
        const waited = train._joinSince != null ? time - train._joinSince : 0;
        let go = false;
        if (jn.lock === train) {
          jn.lockT = time;
          go = mergeClear(tt, ts, train, true, H);
        } else if (hopD - H < train.v * train.v / (2 * BRAKE) + 25) {
          // near enough to need an answer: ask if the main is clear, or if I have waited long
          if ((mergeClear(tt, ts, train, false, H) || waited > CLAIM_AFTER) && wantJoin(jn, train)) go = mergeClear(tt, ts, train, true, H);
        } else go = true;                                  // still far off: nothing to decide yet
        if (!go) {
          hold = Math.min(hold, hopD - H);
          if (hopD - H < 6 && train.v < 0.5) {
            waitingAtJoin = true;
            if (train._joinSince == null) train._joinSince = time;
          }
        }
      }
    }
    if (!waitingAtJoin) train._joinSince = null;

    // the rails themselves, as far as the next switch: another line's train sharing them
    const ra = railsAhead(train, table, s, Math.min(140, hopD, gap), _ra);
    if (ra.gap < gap) { gap = Math.max(ra.gap, -1); v = ra.v; auto = ra.auto; }

    // joins that come into my track ahead: let a train that has started through finish,
    // and stop for one that has waited a long time (if I still can)
    const ins = joinsInto.get(table);
    if (ins) {
      for (const jn of ins) {
        let d = jn.target.s - s;
        if (open) { if (d < 0) continue; } else d = wrap(d, L);
        const H = holdFor(jn);
        if (d > range || d < H || d - H >= gap) continue;
        // the lock: ask for it when near; if refused, stop short while that is still possible
        if (d - H < train.v * train.v / (2 * BRAKE) + 25 && !wantJoin(jn, train) && canStopFor(train.v, d - H)) {
          hold = Math.min(hold, d - H);
          continue;
        }
        const arr = byTable.get(jn.table);
        if (!arr) continue;
        const Lj = jn.table.L, openJ = !!jn.table.open;
        for (const o of arr) {
          if (o === train) continue;
          let tj = jn.s - o.sFront;                       // its nose is this far short of the join
          if (openJ) { if (tj < 0) continue; } else tj = wrap(tj, Lj);
          // in the join already (a parked train with nobody driving it is scenery, not traffic)
          if (tj < H - 3 && (o.v > 0.2 || o._auto !== false)) { hold = Math.min(hold, d - H); break; }
        }
      }
    }
    res.gap = gap; res.v = v; res.auto = auto; res.hold = hold;
    return res;
  }

  return { refresh, lookAhead, nearestAhead, get time() { return time; } };
}
