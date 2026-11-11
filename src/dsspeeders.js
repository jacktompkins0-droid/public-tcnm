// dsspeeders.js — the one-man track cars of the Durango & Silverton.
// Every train that sets off has two of them: a patrol car that runs about a minute ahead looking for
// anything wrong with the track, and a fire-patrol car (with a water trailer) that follows about a
// minute behind. At each end of the line they have a short spur with a very small turntable and a fan
// of stub tracks to stand on. They get out of the way of everything: when a train or another track car
// comes toward one, its driver lifts it off the rails to the side, waits, and sets it back on.
//
// The cars are scenery with manners, not trains: the dispatcher never counts them, they do the avoiding.
import * as THREE from 'three';

const LEAD = 690;                      // about a minute's run at the line's speed
const V_MAX = 13.5, ACC = 1.3, BRK = 2.2;
const SIDE = 2.9;                      // how far to the side a car is lifted off
const STALL_DEG = [0, 28, 56, 84, 112, 140];   // the stub tracks round the turntable, measured from straight ahead toward the outside
const STALL_AT = 7.0;                  // where a car stands on its stub, from the middle of the turntable
export const TURNTABLE_R = 2.4, STALL_FROM = 4.2, STALL_TO = 9.5;

export function createSpeeders(host) {
  const { rail, ops } = host;
  const sA = rail.sA, v3 = new THREE.Vector3();
  const lenAt = (pts) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2])); return c; };
  // ---- the two ends: spur, turntable, stubs ----
  const term = {};
  for (const name of ['durango', 'silverton']) {
    const T = rail.speeder[name], pts = T.spur, n = pts.length, C = pts[n - 1], B = pts[n - 2];
    let ux = C[0] - B[0], uz = C[2] - B[2];
    const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;
    let ox = -uz, oz = ux;                                             // outward: away from the main
    if (ox * (C[0] - T.beside[0]) + oz * (C[2] - T.beside[2]) < 0) { ox = -ox; oz = -oz; }
    const u0 = Math.atan2(ux, uz);                                     // heading of a car arriving on the turntable
    const turn = Math.sign(ux * oz - uz * ox) || 1;                    // which way round the stubs go
    term[name] = {
      name, sw: T.sw, out: T.out, pts, cum: lenAt(pts), C, ux, uz, ox, oz, u0, busy: null, deck: u0,
      stalls: STALL_DEG.map((deg) => { const a = deg * Math.PI / 180; return { dx: ux * Math.cos(a) + ox * Math.sin(a), dz: uz * Math.cos(a) + oz * Math.sin(a), yaw: Math.atan2(ux * Math.cos(a) + ox * Math.sin(a), uz * Math.cos(a) + oz * Math.sin(a)), who: null }; }),
      side: name === 'silverton' ? 1 : -1,                             // lift off on the side away from the spur
      turn,
    };
  }
  const END = { 1: term.silverton, [-1]: term.durango };              // the end a car going up (1) or down (-1) is heading for
  const FROM = { 1: term.durango, [-1]: term.silverton };
  const spurAt = (T, d, out) => {                                      // a point d metres along the spur from its switch
    const c = T.cum, p = T.pts; let i = 1;
    while (i < c.length - 1 && c[i] < d) i++;
    const f = Math.max(0, Math.min(1, (d - c[i - 1]) / ((c[i] - c[i - 1]) || 1)));
    out.set(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f, p[i - 1][2] + (p[i][2] - p[i - 1][2]) * f);
    return Math.atan2(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]);
  };

  // ---- the cars ----
  const list = [];
  function add(kind, car, at, stall) {
    const T = term[at];
    const sp = { id: list.length, kind, car, at, stall, state: 'parked', ph: '', s: 0, v: 0, dir: 0, lat: 0, swing: 0, d: 0, yaw: T.stalls[stall].yaw, clock: 0, svc: null, role: null, trip: 0, x: 0, y: 0, z: 0 };
    T.stalls[stall].who = sp;
    list.push(sp);
    return sp;
  }
  const kinds = host.kinds || ['patrol', 'fire', 'patrol', 'fire', 'patrol', 'fire'];
  kinds.forEach((k, i) => add(k, host.make(k, i), 'durango', i));

  // ---- where the trains are along the line (looked up four times a second) ----
  let trainsOn = [], scanT = 0, scanClock = 0;
  const cache = new Map();                                             // unit -> { s, t }
  function scan(now) {
    const out = [];
    for (const u of ops.units) {
      const cars = u.train.cars, a = cars[0].group.position, b = cars[cars.length - 1].group.position;
      const prev = cache.get(u);
      const qa = rail.chainOf(a.x, a.z, prev ? prev.s - 500 : null, prev ? prev.s + 500 : null);
      if (qa.off > 3.1 && (!prev || prev.on)) { /* just left the main, or never on it */ }
      const qb = rail.chainOf(b.x, b.z, qa.s - 400, qa.s + 400);
      const on = qa.off < 3.1 || qb.off < 3.1;
      const mid = (qa.s + qb.s) / 2;
      const vs = prev && now > prev.t ? (mid - prev.mid) / (now - prev.t) : 0;
      cache.set(u, { s: qa.s, mid, t: now, on });
      if (!on) continue;
      const half = (cars[0].length + cars[cars.length - 1].length) / 4 + 1;
      out.push({ lo: Math.min(qa.s, qb.s) - half, hi: Math.max(qa.s, qb.s) + half, vs: Math.abs(vs) > 60 ? 0 : vs, u });
    }
    trainsOn = out;
  }

  // ---- which train wants cars, and for which trip ----
  const T_OUT = 70;
  function wantOf(t, now) {
    if (!t.engine || !ops.blocks[t.engine] || !ops.blocks[t.engine].unit) return null;
    if (t.onLine) return { key: t.trip, dir: t.dir };
    const next = (t.trip || 0) + 1;
    if (t.kind === 'pass') {
      if (t.where === 'at the Durango platform, loading' && t.departAt() - now <= T_OUT) return { key: next, dir: 1 };
      if (t.where === 'at Silverton, loading' && t.leaveAt() - now <= T_OUT) return { key: next, dir: -1 };
    } else {
      if (t.go && t.ready) return { key: next, dir: 1 };
      if (t.asmAt != null && t.where.startsWith('at Silverton, being put together') && now - t.asmAt >= 150) return { key: next, dir: -1 };
    }
    return null;
  }
  // where a train's two ends are along the line, for the cars that go with it
  function ends(t, sp) {
    const trip = t.trip || 0;
    if (!t.onLine || trip !== sp.trip) {
      if (trip < sp.trip || (trip === sp.trip && !t.onLine && !sp.gone)) { const s0 = sp.dir > 0 ? rail.platS.out : sA + 300; return { nose: s0, tail: s0, moving: false, done: false }; }   // not gone yet
      return { done: true };
    }
    sp.gone = true;
    const u = ops.blocks[t.engine].unit, p = u.train.cars[0].group.position;
    const q = rail.chainOf(p.x, p.z, (sp.noseS ?? sp.s) - 900, (sp.noseS ?? sp.s) + 900);
    sp.noseS = q.s;
    return { nose: q.s, tail: q.s - sp.dir * u.train.length, done: false };
  }
  function assign(now) {
    for (const t of Object.values(ops.svc)) {
      const w = wantOf(t, now);
      if (!w) continue;
      if (t._spKey === w.key) continue;
      const home = FROM[w.dir];
      const pool = list.filter((sp) => sp.state === 'parked' && sp.at === home.name && !sp.svc);
      if (!pool.length) continue;
      t._spKey = w.key;
      const ahead = pool.find((sp) => sp.kind === 'patrol') || pool[0];
      const behind = pool.find((sp) => sp !== ahead && sp.kind === 'fire') || pool.find((sp) => sp !== ahead);
      Object.assign(ahead, { svc: t, role: 'ahead', trip: w.key, dir: w.dir, gone: false, noseS: null, state: 'called' });
      if (behind) Object.assign(behind, { svc: t, role: 'behind', trip: w.key, dir: w.dir, gone: false, noseS: null, state: 'called' });
    }
  }

  // ---- what is in the way ----
  // the nearest thing ahead on the rails (a train, or another car), and whether something is coming at this car
  function look(sp) {
    let gap = 1e9, coming = false;
    for (const tr of trainsOn) {
      const g = sp.dir > 0 ? tr.lo - sp.s : sp.s - tr.hi;               // ahead of me (negative: I am beside or past it)
      const gb = sp.dir > 0 ? sp.s - tr.hi : tr.lo - sp.s;              // behind me
      if (g > -1 && g < gap) gap = Math.max(0, g);
      const toward = g >= 0 ? -tr.vs * sp.dir : gb >= 0 ? tr.vs * sp.dir : 1;   // closing speed (positive: it is coming at me)
      const dist = g >= 0 ? g : gb >= 0 ? gb : 0;
      if (dist < 12 || (toward > 0.6 && dist < 90 + toward * 16)) coming = true;
    }
    let other = 1e9, yield_ = false;
    for (const o of list) {
      if (o === sp || o.lat > 0.6 || !(o.state === 'run' || o.state === 'off')) continue;
      const g = sp.dir > 0 ? o.s - sp.s : sp.s - o.s;
      if (g < 0) continue;
      if (o.dir === sp.dir) { if (g < other) other = g; continue; }
      // head on: one of the two gives way (the car that follows gives way to the car that leads; else the one coming down)
      const mine = sp.role === 'behind' && o.role !== 'behind' ? true : sp.role !== 'behind' && o.role === 'behind' ? false : sp.dir < 0 ? true : false;
      if (g < 150) { if (mine) yield_ = true; else if (g < other) other = g + 60; }
    }
    return { gap: Math.min(gap, other), coming, yield_ };
  }
  const trainNear = (s, r) => trainsOn.some((tr) => tr.lo - r < s && tr.hi + r > s);
  const trainComing = (s, r) => trainsOn.some((tr) => (tr.vs > 0.6 && tr.hi < s && s - tr.hi < r) || (tr.vs < -0.6 && tr.lo > s && tr.lo - s < r));

  // ---- one car, one moment ----
  const turnTo = (sp, want, dt) => {                                   // swing the car (on the turntable) toward a heading; true when there
    let d = want - sp.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const step = 0.55 * dt;
    if (Math.abs(d) <= step) { sp.yaw = want; return true; }
    sp.yaw += Math.sign(d) * step;
    return false;
  };
  function step(sp, dt, now) {
    const t = sp.svc;
    switch (sp.state) {
      case 'parked': return;
      case 'called': {                                                  // told to go: the car that follows waits for its train to get ahead
        const T = term[sp.at];
        if (sp.role === 'behind') {
          const e = ends(t, sp);
          if (e.done) { sp.svc = null; sp.role = null; sp.state = 'parked'; return; }
          const ahead = sp.dir > 0 ? e.tail - T.sw : T.sw - e.tail;
          if (ahead < LEAD - 160) return;
        }
        if (T.busy || trainNear(T.sw, 60) || trainComing(T.sw, 420)) return;
        T.busy = sp; T.stalls[sp.stall].who = null;
        sp.state = 'out'; sp.ph = 'back'; sp.d = STALL_AT;
        return;
      }
      case 'out': {
        const T = term[sp.at];
        if (sp.ph === 'back') {                                         // off its stub, backward, onto the turntable
          sp.d = Math.max(0, sp.d - 1.6 * dt);
          const st = T.stalls[sp.stall];
          sp.x = T.C[0] + st.dx * sp.d; sp.y = T.C[1]; sp.z = T.C[2] + st.dz * sp.d;
          if (sp.d <= 0) sp.ph = 'turn';
        } else if (sp.ph === 'turn') {                                  // swung round to face the way out
          T.deck = sp.yaw;
          if (turnTo(sp, T.u0 + Math.PI, dt)) { T.deck = sp.yaw; if (!trainNear(T.sw, 60) && !trainComing(T.sw, 420)) { sp.ph = 'spur'; sp.d = T.cum[T.cum.length - 1]; sp.v = 0; } }
        } else {                                                        // down the spur to the switch and out onto the line
          sp.v = Math.min(4.5, sp.v + ACC * dt);
          sp.d -= sp.v * dt;
          if (sp.d <= 0) { T.busy = null; sp.state = 'run'; sp.s = T.sw; sp.at = null; sp.lat = 0; sp.swing = 0; return; }
          sp.yaw = spurAt(T, sp.d, v3) + Math.PI; sp.x = v3.x; sp.y = v3.y; sp.z = v3.z;
        }
        return;
      }
      case 'run': {
        const E = END[sp.dir], e = ends(t, sp);
        let tgt = e.done ? E.sw : sp.role === 'ahead' ? e.nose + sp.dir * LEAD : e.tail - sp.dir * LEAD;
        tgt = sp.dir > 0 ? Math.min(tgt, E.sw) : Math.max(tgt, E.sw);
        const L = look(sp);
        if ((L.coming || L.yield_) && Math.abs(sp.s - E.sw) > 3) { sp.state = 'off'; sp.ph = 'lift'; sp.clock = 0; return; }
        const left = (tgt - sp.s) * sp.dir;                             // how far still to go (negative: too close to its train already)
        let want = left > 0.3 ? Math.min(V_MAX, Math.sqrt(2 * BRK * 0.7 * left)) : 0;
        if (L.gap < 400) want = Math.min(want, L.gap > 45 ? Math.sqrt(2 * BRK * 0.7 * (L.gap - 45)) : 0);
        const atEnd = Math.abs(sp.s - E.sw) < 0.6;
        if (atEnd) {
          sp.v = 0; sp.s = E.sw;
          if (!E.busy && E.stalls.some((st) => !st.who)) {              // in at the far end: onto the spur
            E.busy = sp; sp.state = 'in'; sp.ph = 'spur'; sp.d = 0; sp.at = E.name; sp.v = 0;
            sp.stall = E.stalls.findIndex((st) => !st.who); E.stalls[sp.stall].who = sp;
          }
          return;
        }
        sp.v = want > sp.v ? Math.min(want, sp.v + ACC * dt) : Math.max(want, sp.v - BRK * dt);
        sp.s += sp.dir * sp.v * dt;
        if ((E.sw - sp.s) * sp.dir < 0) sp.s = E.sw;
        return;
      }
      case 'off': {                                                     // lifted off beside the track until the way is clear
        sp.v = 0;
        if (sp.ph === 'lift') { sp.clock += dt; const f = Math.min(1, sp.clock / 2.2); sp.lat = SIDE * f; sp.swing = f; if (f >= 1) { sp.ph = 'wait'; sp.clock = 0; } }
        else if (sp.ph === 'wait') {
          sp.clock += dt;
          const L = look(sp);
          if (sp.clock > 3 && !L.coming && !L.yield_ && !trainNear(sp.s, 25) && !trainComing(sp.s, 260)) { sp.ph = 'drop'; sp.clock = 0; }
        } else { sp.clock += dt; const f = Math.max(0, 1 - sp.clock / 2.2); sp.lat = SIDE * f; sp.swing = f; if (f <= 0) { sp.state = 'run'; sp.lat = 0; sp.swing = 0; } }
        return;
      }
      case 'in': {
        const T = term[sp.at], end = T.cum[T.cum.length - 1];
        if (sp.ph === 'spur') {                                         // up the spur onto the turntable
          const want = Math.min(4.5, Math.sqrt(2 * 1.2 * Math.max(0, end - sp.d)) + 0.3);
          sp.v = want > sp.v ? Math.min(want, sp.v + ACC * dt) : want;
          sp.d = Math.min(end, sp.d + sp.v * dt);
          sp.yaw = spurAt(T, sp.d, v3); sp.x = v3.x; sp.y = v3.y; sp.z = v3.z;
          if (sp.d >= end) { sp.ph = 'turn'; sp.v = 0; sp.yaw = T.u0; }
        } else if (sp.ph === 'turn') {                                  // swung to its stub
          T.deck = sp.yaw;
          if (turnTo(sp, T.stalls[sp.stall].yaw, dt)) { T.deck = sp.yaw; sp.ph = 'stall'; sp.d = 0; }
        } else {                                                        // and forward onto it
          sp.d = Math.min(STALL_AT, sp.d + 1.6 * dt);
          const st = T.stalls[sp.stall];
          sp.x = T.C[0] + st.dx * sp.d; sp.y = T.C[1]; sp.z = T.C[2] + st.dz * sp.d;
          if (sp.d >= STALL_AT) { T.busy = null; sp.state = 'parked'; sp.svc = null; sp.role = null; sp.dir = 0; }
        }
        return;
      }
    }
  }
  // ---- put each car where it is ----
  function place(sp) {
    const g = sp.car.group;
    if (sp.state === 'parked' || sp.state === 'called') {
      const T = term[sp.at], st = T.stalls[sp.stall];
      sp.x = T.C[0] + st.dx * STALL_AT; sp.y = T.C[1]; sp.z = T.C[2] + st.dz * STALL_AT; sp.yaw = st.yaw;
      g.position.set(sp.x, sp.y, sp.z); g.rotation.set(0, sp.yaw, 0);
      return;
    }
    if (sp.state === 'run' || sp.state === 'off') {
      const p = rail.mainAt(sp.s), d = rail.mainDir(sp.s), q = rail.mainAt(sp.s + 1.5);
      const side = (sp.dir > 0 ? END[1] : END[-1]) && Math.abs(sp.s - term.silverton.sw) < 200 ? 1 : -1;   // lift to the side away from a spur
      const o = sp.lat * side;
      sp.x = p[0] - d.z * o; sp.y = p[1]; sp.z = p[2] + d.x * o;
      sp.yaw = Math.atan2(d.x * sp.dir, d.z * sp.dir) + sp.swing * Math.PI / 2 * side;
      g.position.set(sp.x, sp.y + 0.25 * Math.sin(Math.PI * sp.swing), sp.z);
      g.rotation.set(-Math.atan2(q[1] - p[1], 1.5) * sp.dir * (1 - sp.swing), sp.yaw, 0, 'YXZ');
      return;
    }
    g.position.set(sp.x, sp.y, sp.z); g.rotation.set(0, sp.yaw, 0);
  }

  let last = -1;
  function tick(dt) {
    const now = ops.now;
    if (now === last) return;
    last = now;
    scanT -= dt;
    if (scanT <= 0) { scanT = 0.25; scan(now); }
    assign(now);
    for (const sp of list) step(sp, dt, now);
    for (const sp of list) place(sp);
  }
  for (const sp of list) place(sp);
  return { tick, list, term, get trains() { return trainsOn; } };
}
