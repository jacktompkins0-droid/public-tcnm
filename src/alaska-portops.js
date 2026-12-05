// alaska-portops.js — the port of Whittier's controller. PURE: no three.js, no DOM. It owns every moving thing
// in the port: the ships and which berth each has, the cargo left on board, the crane's and the shunter's jobs,
// what stands on each yard track, when the road freight calls. alaska-bigport.js only draws what this says.
//
//   const port = createPort(layout, { seed, line })     layout: nominalLayout() or the measured one
//   port.step(dt)                                       advance the clock (any dt up to 0.5 s)
//   port.S                                              the state (ships, consists, crane, boxes, …)
//   port.schedule()                                     what the board shows: built from the state, so it cannot lie
//
// Measures: `al` is metres EAST of the end of the Whittier branch along the track, `out` metres SOUTH of it
// (the water side of the quay). Rail positions are metres along a ROUTE: one unbroken line of rail from a dead
// end (0) westward; every route ends on the same trunk, so a movement changes route only while it stands
// wholly on the trunk (the yard's headshunt).
//
// NOTHING MAY TOUCH, by construction:
//   ships   one channel lock for the inner harbour (one ship under way west of al 600 at a time), a berth is
//           reserved together with the lock before a ship enters, inbound ships queue at holding points 400 m
//           apart on the inbound lane, outbound ships use a lane 260 m to the north of it.
//   rails   blocks: TH (the yard throat and trunk), one per yard track, B (the barge lead and deck), and the main
//           line to Anchorage (the game dispatcher's own key). A job takes every block it needs at once before
//           it moves, so no movement ever waits holding one (no deadlock).
//   crane   it holds block Q while a box is below travel height over the quay track.
// dev/test-alaska-port.mjs checks all of this from the outside over long runs.

export const PORT = {
  P: 2400,                 // every berth sees a ship each P seconds; the road freight calls each P too
  STAY: 1740,              // alongside (so two berths are filled 82% of the time, three 18%)
  M0: [0, 800, 1600],      // when berth 0, 1, 2's ship is made fast (mod P)
  TRAIN_A: 1200, TRAIN_STAY: 1400,
  GATE: 3600, LOCK: 600, LANE_IN: 240, LANE_OUT: -20, HOLD: [850, 1250, 1650, 2050, 2450], ASK: 1010,
  CLOCK0: 8 * 3600,        // the port clock at t = 0 (08:00)
};
export const BERTHS = [
  { id: 0, name: 'Berth 1', kind: 'container', len: 122, beam: 30, at: [-118, 92.7], dock: 35.3, names: ['MV Matanuska Trader', 'MV Chugach Star'] },
  { id: 1, name: 'Berth 2', kind: 'barge', len: 90, beam: 15, at: [111.6, 0], dock: 0, names: ['Prince Rupert rail barge', 'Skeena rail barge'] },
  { id: 2, name: 'Berth 3', kind: 'tanker', len: 105, beam: 17, at: [105, -73], dock: -30, names: ['MT Kenai Spirit', 'MT Nikiski Pioneer'] },
];
// what a hull may never meet: [al0, al1, out0, out1] (the quay and its wharf, the shore, the bridge, the pier)
export const OBSTACLES = [[-900, 9, -400, 76.8], [-900, 30, -60, 20], [-900, 12, -110, -60], [0, 66, -4, 4], [12, 162, -63, -55]];

// ---- the track plan (shared with the view, which lays the real rails from it) ----
const sm = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const PLAN = {
  W: -520, CLR: -356,
  tracks: {
    M: { lat: 0 },
    Y1: { parent: 'M', sw: -335, par: -290, lat: -5.5, end: -40 },
    Y2: { parent: 'Y1', sw: -290, par: -245, lat: -11, end: -40 },
    Y3: { parent: 'Y2', sw: -245, par: -200, lat: -16.5, end: -40 },
    T: { parent: 'Y3', sw: -200, par: -155, lat: -22, end: -40 },
    D: { parent: 'M', sw: -240, par: -190, lat: 5.5, end: -14 },
    Q: { parent: 'M', sw: -350, par: -215, lat: 65.7, end: -60 },
    B: { parent: 'M', sw: 0, par: 0, lat: 0, end: 132 },
  },
  zones: { Y1: [-42, -309], Y2: [-42, -264], Y3: [-42, -219], T: [-42, -174], D: [-16, -214], Q: [-62, -250], B: [130, 72] },
  COLS: [-135.8, -129.4, -121.2, -114.8, -106.6, -100.2],   // the six container columns along the quay
  Q_SPOT: -139.4, T_SPOT: -113, HOME: -47,
};
// metres south of the branch that track `id` lies at `al`
export function planLat(id, al) {
  const t = PLAN.tracks[id];
  if (!t.parent) return t.lat;
  if (al >= t.par) return t.lat;
  const base = planLat(t.parent, al);
  if (al <= t.sw) return base;
  return base + (t.lat - PLAN.tracks[t.parent].lat) * sm((al - t.sw) / (t.par - t.sw));
}
// the line of a route in the plan: [al, lat] every 2 m from the dead end west to the end of the trunk
export function planLine(id, step = 2) {
  const t = PLAN.tracks[id], out = [];
  for (let al = t.end; al > PLAN.W; al -= step) out.push([al, planLat(id, al)]);
  out.push([PLAN.W, planLat(id, PLAN.W)]);
  return out;
}

// the layout the controller runs on. measure(route, al) gives metres along the route of the point at `al`;
// `long` gives the far end of the two long routes (the main line to the Anchorage loop). The nominal one
// treats the branch as straight; alaska-bigport.js measures the rails it has laid.
export function makeLayout(measure, long, veh) {
  const R = {};
  for (const id of ['Y1', 'Y2', 'Y3', 'T', 'D', 'Q', 'B']) {
    const z = PLAN.zones[id];
    R[id] = { z0: measure(id, z[0]), z1: measure(id, z[1]), clr: measure(id, PLAN.CLR), w: measure(id, PLAN.W), L: measure(id, PLAN.W) };
  }
  for (const id of ['Y1', 'Y2']) {
    Object.assign(R[id], { L: R[id].w + long.L, sig: R[id].w + long.sig, jn: R[id].w + long.jn, zs: R[id].w + long.zs, l0: R[id].w + long.l0, l1: R[id].w + long.l1 });
    // where the main line's keys may be given back: inbound once the rear is past `fr` (clear of the Whittier loop's
    // turnout), outbound once the rear is past `an` (clear of the Ship Creek loop's turnout). Without them: at the
    // junction, and at the end of the run.
    R[id].fr = long.fr == null ? R[id].jn - 30 : R[id].w + long.fr;
    R[id].an = long.an == null ? Infinity : R[id].w + long.an;
  }
  R.RR = { ...R.Y1, L: R.Y1.w + (long.Lrr || long.L) };
  return {
    R,
    qSpot: measure('Q', PLAN.Q_SPOT), tSpot: measure('T', PLAN.T_SPOT), home: measure('D', PLAN.HOME),
    veh: { S: 11.6, E: 31.6, F: 42.8, K: 19, X: 29, Y: 29, Z: 29, ...veh },      // (what alaska-bigport.js's models measure)
  };
}
export function nominalLayout(veh) {
  const lines = {};
  const measure = (id, al) => {
    const ln = lines[id] || (lines[id] = planLine(id, 1));
    let s = 0;
    for (let i = 1; i < ln.length; i++) {
      if (ln[i][0] <= al) return s + Math.hypot(ln[i - 1][0] - al, 0);
      s += Math.hypot(ln[i][0] - ln[i - 1][0], ln[i][1] - ln[i - 1][1]);
    }
    return s;
  };
  // from the end of the trunk: the home signal, the junction with the main line, the loop's south switch, the
  // loop where the train stands, the far end of the stub the engines draw forward onto
  return makeLayout(measure, { sig: 22, jn: 200, zs: 2630, l0: 2678, l1: 2952, L: 3050 }, veh);
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- ship paths: a smooth line through knots in (al, out), with its length ----
function makePath(knots) {
  const P = [], n = knots.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = knots[Math.max(0, i - 1)], p1 = knots[i], p2 = knots[i + 1], p3 = knots[Math.min(n - 1, i + 2)];
    const seg = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 12));
    for (let j = 0; j < seg; j++) {
      const u = j / seg, u2 = u * u, u3 = u2 * u;
      P.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3)]);
    }
  }
  P.push(knots[n - 1].slice());
  const cum = [0], hd = [];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; hd.push(Math.atan2(b[1] - a[1], b[0] - a[0])); }
  return { P, cum, hd, len: cum[cum.length - 1] };
}
function pathAt(path, s, o) {
  const { P, cum, hd } = path;
  let lo = 0, hi = cum.length - 1;
  s = Math.max(0, Math.min(path.len, s));
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const k = (s - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo]);
  let dh = hd[hi] - hd[lo]; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI;
  o.x = P[lo][0] + (P[hi][0] - P[lo][0]) * k; o.y = P[lo][1] + (P[hi][1] - P[lo][1]) * k; o.h = hd[lo] + dh * k;
  return o;
}
const G = PORT.GATE, LI = PORT.LANE_IN, LO = PORT.LANE_OUT;
const lane = [[G, LI], [2400, LI], [1500, LI], [900, LI]];
const IN = [
  makePath([...lane, [640, 225], [420, 165], [240, 132], [100, 128], [-118, 128]]),
  makePath([...lane, [680, 215], [520, 130], [400, 45], [300, 6], [220, 0], [111.6, 0]]),
  makePath([...lane, [700, 200], [560, 90], [450, -30], [360, -90], [280, -103], [105, -103]]),
];
const SWING = [290, 330, 300];
const outLane = [[760, LO], [1200, LO], [2400, LO], [G, LO]];
const OUT = [
  makePath([[290, 128], [440, 112], [610, 30], ...outLane]),
  makePath([[330, 0], [480, -6], [630, -17], ...outLane]),
  makePath([[300, -103], [450, -92], [610, -42], ...outLane]),
];

export function createPort(layout, opt = {}) {
  const R = layout.R, veh = layout.veh, seed = opt.seed == null ? 907 : opt.seed;
  const line = opt.line || { free: () => true, take() {}, release() {} };
  const AC = 0.5, BR = 0.6, GAP = 1.0, VY = 7;          // yard speed: 25 km/h
  const carsIn = (parts) => parts.reduce((a, p) => a + (p === 'K' ? 2 : p === 'E' || p === 'S' ? 0 : 3), 0);
  let t = 0, dt = 0.1;
  const blk = {};
  const S = {
    get t() { return t; }, blk, lock: null, berth: [null, null, null], ships: [], consists: {}, shift: [0, 0, 0],
    crane: { g: 0, x: 0, y: 0, box: null, st: 'idle', hold: null },
    boxes: 0, stackI: [[], [], [], [], [], []], stackE: [[], [], [], [], [], []], ledger: { made: 0, gone: 0 },
    slots: [null, null, null, null, null, null],      // the boxes on the three flats (two each), west to east
    farm: 3, FARM_MAX: 8, tank: [0, 0], rack: 0, flatsDone: false, tanksDone: false,
    bound: { X: 'ak', Y: 'ca', Z: 'ak' },             // a Canada car set: 'ca' going to the barge, 'ak' going up the line
    shunter: { job: 'Standing by', at: 'D' }, road: { n: 0, st: 'anchorage', late: 0, wantTH: false, cars: 8, track: 'Y1', due: 0, dep: 0 },
    stats: { filled: [0, 0, 0, 0], moored: 0, sailed: 0, trainsOut: 0, trainsIn: 0, carsOut: 0, carsIn: 0, lifts: 0, waits: 0, log: [] },
  };
  const procs = [];
  const say = (m) => { S.stats.log.push([Math.round(t), m]); if (S.stats.log.length > 400) S.stats.log.shift(); };

  // ---------- helpers for the processes (generators: `yield` waits one tick) ----------
  function* wait(sec) { const t1 = t + sec; while (t < t1) yield; }
  function* until(fn) { while (!fn()) yield; }
  const free = (keys) => keys.every((k) => !blk[k]);
  const take = (who, keys) => { for (const k of keys) blk[k] = who; };
  const drop = (who, keys) => { for (const k of keys) if (blk[k] === who) blk[k] = null; };
  function* acquire(who, keys, extra) { while (!free(keys) || (extra && !extra())) yield; take(who, keys); }

  // ---------- rails ----------
  const lenOf = (parts) => parts.reduce((a, p) => a + veh[p], 0) + GAP * (parts.length - 1);
  const mk = (id, route, parts, sHi) => (S.consists[id] = { id, route, parts: parts.slice(), s: sHi, len: lenOf(parts), v: 0 });
  const lowOf = (c) => c.s - c.len;
  const standing = (route) => Object.values(S.consists).filter((c) => c.route === route && c.s <= R[route].z1 + 1e-6 && !c.parts.includes('S') && !c.parts.includes('E'));
  const lowFree = (route) => standing(route).reduce((a, c) => Math.max(a, c.s + GAP), R[route].z0);
  // one tick of a movement toward sT; true when it stands there
  function creep(c, sT, vmax) {
    const dir = sT >= c.s ? 1 : -1, d = (sT - c.s) * dir;
    if (d <= 1e-4) { c.s = sT; c.v = 0; return true; }
    const v = Math.min(vmax, Math.sqrt(2 * BR * d) + 0.08, Math.abs(c.v) + AC * dt);
    if (v * dt >= d) { c.s = sT; c.v = 0; return true; }
    c.v = v * dir; c.s += c.v * dt;
    return false;
  }
  function* run(c, sT, vmax) { while (!creep(c, sT, vmax)) yield; }
  const retable = (c, route, mode) => { c.s = mode === 'end' ? R[route].L - (R[c.route].L - c.s) : R[route].w - (R[c.route].w - c.s); c.route = route; };
  function* toTrunk(c, v = VY) { yield* run(c, Math.max(c.s, R[c.route].clr + c.len + 2), v); }
  function* into(c, route, sLow, v = VY) { retable(c, route, 'w'); yield* run(c, sLow + c.len, v); }
  // couple the loco consist c (standing just west of x) onto x; drop the low `k` parts of c as a new consist
  const couple = (c, x) => { c.parts.push(...x.parts); c.len = lenOf(c.parts); delete S.consists[x.id]; };
  const uncouple = (c, k, id) => {
    const parts = c.parts.splice(c.parts.length - k, k), low = lowOf(c);
    c.len = lenOf(c.parts);
    return mk(id, c.route, parts, low + lenOf(parts));
  };

  // ---------- the shunter ----------
  const Sh = mk('S', 'D', ['S'], layout.home + veh.S);
  const barge = () => S.ships.find((s) => s.berth === 1 && s.st === 'moored' && s.ramp >= 1);
  const deadline = () => S.road.st === 'whittier' && t > S.road.dep - 420;
  function nextJob() {
    const b = barge(), y2 = standing('Y2'), room = (r, p) => lowFree(r) + veh[p] <= R[r].z1;
    if (S.consists.IN && free(['Y1', 'Q', 'T', 'Y3'])) return { name: 'Sorting the inbound train', keys: ['Y1', 'Q', 'T', 'Y3'], kind: 'sort' };
    if (b && b.set && !b.unloaded && free(['B', 'Y2']) && room('Y2', b.set) && !y2.some((c) => 'XYZ'.includes(c.parts[0]))) return { name: 'Pulling cars off the barge', keys: ['B', 'Y2'], kind: 'move', from: 'B', to: 'Y2', set: b.set, done() { b.set = null; b.unloaded = true; S.bound[this.set] = 'ak'; } };
    const ca = standing('Y3').sort((p, q) => q.s - p.s)[0];
    if (b && b.unloaded && !b.set && ca && S.bound[ca.parts[0]] === 'ca' && free(['B', 'Y3'])) return { name: 'Loading cars onto the barge', keys: ['B', 'Y3'], kind: 'move', from: 'Y3', to: 'B', set: ca.parts[0], low: R.B.z0, done() { b.set = this.set; b.loaded = true; } };
    const f = S.consists.F, k = S.consists.K;
    if (f && f.route === 'Q' && (S.flatsDone || deadline()) && free(['Q', 'Y2']) && room('Y2', 'F')) return { name: 'Flats from the crane to the departure track', keys: ['Q', 'Y2'], kind: 'move', from: 'Q', to: 'Y2', set: 'F' };
    if (k && k.route === 'T' && (S.tanksDone || deadline()) && free(['T', 'Y2']) && room('Y2', 'K')) return { name: 'Tank cars from the rack to the departure track', keys: ['T', 'Y2'], kind: 'move', from: 'T', to: 'Y2', set: 'K' };
    return null;
  }
  function* fetch(from, x) {            // run in from the trunk and couple onto x, pull it out to the trunk
    retable(Sh, from, 'w');
    yield* run(Sh, x.s + GAP + Sh.len, VY);
    yield* wait(4);
    couple(Sh, x);
    yield* toTrunk(Sh);
  }
  function* place(to, low, id) {        // shove the low part into `to`, leave it there, draw clear
    yield* into(Sh, to, low, 6);
    yield* wait(4);
    const x = uncouple(Sh, 1, id);
    yield* run(Sh, Sh.s + 6, 2);
    return x;
  }
  const destOf = (p) => (p === 'F' ? ['Q', layout.qSpot - veh.F] : p === 'K' ? ['T', layout.tSpot - veh.K] : ['Y3', null]);
  function* shunter() {
    let home = true;
    for (;;) {
      const job = S.road.wantTH ? null : nextJob();
      if (!job) {
        if (!home) {                      // nothing to do (or the road train wants the throat): back to the engine track
          S.shunter.job = 'Running to the engine track';
          take('S', ['D']);
          yield* into(Sh, 'D', layout.home, VY);
          drop('S', ['TH', 'D']); home = true; S.shunter.job = 'Standing by';
        }
        yield; continue;
      }
      if (home) {
        if (!free(['TH', 'D'])) { S.shunter.job = 'Waiting for the yard throat'; S.stats.waits += dt; yield; continue; }
        take('S', ['TH', 'D', ...job.keys]);
        S.shunter.job = job.name; home = false;
        yield* toTrunk(Sh);
        drop('S', ['D']);
      } else take('S', job.keys);
      S.shunter.job = job.name;
      if (job.kind === 'sort') {
        const x = S.consists.IN;
        yield* fetch('Y1', x);
        while (Sh.parts.length > 1) {
          const p = Sh.parts[Sh.parts.length - 1], [to, low] = destOf(p);
          yield* place(to, low == null ? lowFree(to) : low, p);
          if (p === 'F') S.flatsDone = false; if (p === 'K') S.tanksDone = false;
          yield* toTrunk(Sh);
          drop('S', [to]);
        }
      } else {
        yield* fetch(job.from, S.consists[job.set]);
        yield* place(job.to, job.low == null ? lowFree(job.to) : job.low, job.set);
        if (job.done) job.done();
        yield* toTrunk(Sh);
      }
      drop('S', job.keys);
    }
  }

  // ---------- the road freight: Anchorage – Whittier and back, every P seconds ----------
  const Y1 = R.Y1;
  mk('R', 'Y1', ['F', 'K', 'Y', 'E'], Y1.l0 + lenOf(['F', 'K', 'Y', 'E']) + 4);
  const arrW = (n) => PORT.TRAIN_A + n * PORT.P, depW = (n) => arrW(n) + PORT.TRAIN_STAY;
  let TRIP = 300;
  const lineLimit = (c, down) => {
    const r = R[c.route];
    if (down) return Math.sqrt(25 + 2 * BR * Math.max(0, lowOf(c) - (r.w + 10)));
    return lowOf(c) < r.w ? 5 : Math.sqrt(36 + 2 * BR * Math.max(0, r.zs - c.s));
  };
  function* road() {
    const rd = S.road;
    for (let n = 0; ; n++) {
      rd.n = n; rd.due = arrW(n); rd.dep = depW(n);
      // --- at Anchorage, engines on the south end: wait for the timetable and the main line
      rd.st = 'anchorage';
      yield* until(() => t >= arrW(n) - TRIP);
      rd.st = 'held'; yield* until(() => line.free()); line.take();
      const c = S.consists.R;
      rd.st = 'inbound'; rd.cars = carsIn(c.parts);
      // down the main and the branch to the home signal; the throat and track 1 are asked for on the way
      let ok = false, held = true; const tGo = t;
      for (;;) {
        if (lowOf(c) < Y1.sig + 900) rd.wantTH = true;
        if (!ok && lowOf(c) < Y1.sig + 260 && free(['TH', 'Y1'])) { take('R', ['TH', 'Y1']); ok = true; }
        if (held && c.s < Y1.fr) { line.release(); held = false; }
        const here = creep(c, ok ? Y1.z0 + c.len : Y1.sig + c.len, Math.min(16, lineLimit(c, true)));
        if (here && ok) break;
        if (here) { rd.st = 'held at the home signal'; rd.stopped = true; }
        yield;
      }
      if (held) line.release();
      if (rd.st !== 'held at the home signal' && !rd.stopped) TRIP = Math.min(500, Math.max(240, t - tGo + 5));
      rd.stopped = false;
      rd.wantTH = false; rd.st = 'whittier'; rd.late = Math.max(0, t - arrW(n));
      S.stats.trainsIn++; S.stats.carsIn += carsIn(c.parts);
      say(`Road freight in on track 1 with ${carsIn(c.parts)} cars`);
      yield* wait(20);
      if (c.parts.length > 1) { const e = uncouple(c, 1, 'E'); c.id = 'IN'; delete S.consists.R; S.consists.IN = c; void e; } else { c.id = 'E'; delete S.consists.R; S.consists.E = c; }
      drop('R', ['TH', 'Y1']);
      // --- while the shunter sorts and the ships are worked, the engines wait on track 1
      const ready = () => standing('Y2').length > 0 && !S.consists.IN;
      yield* until(() => t >= depW(n) - 300 && ready());
      rd.wantTH = true; rd.st = 'engines to the train';
      yield* acquire('R', ['TH', 'Y1', 'Y2']);
      const e = S.consists.E;
      yield* toTrunk(e);
      const cut = standing('Y2').sort((p, q) => q.s - p.s);
      retable(e, 'Y2', 'w');
      yield* run(e, cut[0].s + GAP + e.len, 6);
      yield* wait(6);
      for (const x of cut) couple(e, x);
      e.id = 'R'; delete S.consists.E; S.consists.R = e;
      drop('R', ['Y1']);
      rd.st = 'brake test'; rd.cars = carsIn(e.parts); rd.track = 'Y2';
      yield* until(() => t >= depW(n));
      rd.st = 'held'; yield* until(() => line.free()); line.take();
      rd.st = 'outbound'; rd.late = Math.max(0, t - depW(n));
      S.stats.trainsOut++; S.stats.carsOut += carsIn(e.parts); rd.lastOut = carsIn(e.parts);
      say(`Road freight away from track 2 with ${carsIn(e.parts)} cars`);
      const r2 = R.Y2;
      let out = true;
      while (!creep(e, r2.l1, Math.min(16, lineLimit(e, false)))) {
        if (blk.TH === 'R' && lowOf(e) > r2.w + 20) { drop('R', ['TH', 'Y2']); rd.wantTH = false; }
        if (out && lowOf(e) > r2.an) { line.release(); out = false; }
        yield;
      }
      // --- at the Anchorage loop: the engines run round the train, the cars are turned round (off stage: the
      //     boxes that came up as imports go back as exports, the tank cars go back empty)
      rd.st = 'running round at Anchorage';
      yield* wait(15);
      const cars = uncouple(e, e.parts.length - 1, 'AC');
      yield* run(e, r2.L - 3, 6);
      retable(e, 'RR', 'end');
      yield* run(e, R.RR.zs - 24, 8);
      retable(e, 'Y1', 'w'); retable(cars, 'Y1', 'end');
      yield* run(e, lowOf(cars) - GAP, 4);
      yield* wait(5);
      cars.parts.push(...e.parts); cars.len = lenOf(cars.parts); cars.id = 'R';
      delete S.consists.AC; delete S.consists.E; S.consists.R = cars;
      line.release();
      for (const p of cars.parts) if (S.bound[p]) S.bound[p] = 'ca';
      if (cars.parts.includes('K')) S.tank = [0, 0];
      if (cars.parts.includes('F')) for (const b of S.slots) if (b) b.exp = true;
      rd.track = 'Y1';
    }
  }

  // ---------- the crane ----------
  // trolley x: 0 over the quay track, negative out over the water; y: the height of a carried box's underside
  // above the quay. HI is the travel height (over the portal beams and everything else).
  const CR = { HI: 10.6, CAR: 1.25, DECK: 4.4, X_I: 8.4, X_E: 11.1, SX_I: -20.5, SX_E: -25.7, VG: 1.2, VX: 4, VY: 3, ...(opt.crane || {}) };
  const tier = (n) => 0.02 + 2.62 * n;
  function craneTask() {
    const f = S.consists.F, cars = f && f.route === 'Q' && f.parts.length === 1 && f.v === 0 && Math.abs(f.s - layout.qSpot) < 0.01 && !S.flatsDone && !deadline() && free(['Q']);
    const sh = S.ships.find((s) => s.berth === 0 && s.st === 'moored');
    const list = [];
    for (let k = 0; k < 6; k++) {
      if (cars) {
        const b = S.slots[k];
        if (b && b.exp && S.stackE[k].length < 3) list.push({ k, q: true, from: [0, CR.CAR], to: [CR.X_E, tier(S.stackE[k].length)], pick: () => { S.slots[k] = null; return b; }, put: (x) => S.stackE[k].push(x) });
        else if (!b && S.stackI[k].length) list.push({ k, q: true, from: [CR.X_I, tier(S.stackI[k].length - 1)], to: [0, CR.CAR], pick: () => S.stackI[k].pop(), put: (x) => { S.slots[k] = x; } });
      }
      if (sh) {
        if (sh.imp[k] && S.stackI[k].length < 3) list.push({ k, ship: true, from: [CR.SX_I, CR.DECK], to: [CR.X_I, tier(S.stackI[k].length)], pick: () => { const b = sh.imp[k]; sh.imp[k] = null; return b; }, put: (x) => S.stackI[k].push(x) });
        else if (!sh.exp[k] && S.stackE[k].length && !(cars && S.slots[k] && S.slots[k].exp)) list.push({ k, ship: true, from: [CR.X_E, tier(S.stackE[k].length - 1)], to: [CR.SX_E, CR.DECK], pick: () => S.stackE[k].pop(), put: (x) => { sh.exp[k] = x; } });
      }
    }
    if (sh) sh.craneDone = !list.some((x) => x.ship);
    // the cars are done when no export is left on them and nothing more can come for them
    if (cars && !list.some((x) => x.q) && !S.slots.some((b) => b && b.exp) && (S.slots.every((b) => b) || !sh || !S.slots.some((b, k) => !b && sh.imp[k]))) S.flatsDone = true;
    if (!list.length) return null;
    const here = S.crane.g;
    list.sort((p, q) => Math.abs(PLAN.COLS[p.k] - PLAN.COLS[0] - here) - Math.abs(PLAN.COLS[q.k] - PLAN.COLS[0] - here) || (p.q ? 0 : 1) - (q.q ? 0 : 1));
    return list[0];
  }
  function* crane() {
    const c = S.crane;
    c.y = CR.HI;
    const ax = function* (key, target, v) { while (Math.abs(c[key] - target) > 1e-6) { const d = target - c[key], m = v * dt; c[key] = Math.abs(d) <= m ? target : c[key] + Math.sign(d) * m; yield; } };
    for (;;) {
      const task = craneTask();
      if (!task) { c.st = 'idle'; yield; continue; }
      if (task.q) { take('crane', ['Q']); c.hold = 'Q'; }
      c.st = 'working';
      const g = PLAN.COLS[task.k] - PLAN.COLS[0];
      // along the quay to the column and the trolley to the box, together
      while (Math.abs(c.g - g) > 1e-6 || Math.abs(c.x - task.from[0]) > 1e-6) {
        for (const [key, target, v] of [['g', g, CR.VG], ['x', task.from[0], CR.VX]]) { const d = target - c[key], m = v * dt; c[key] = Math.abs(d) <= m ? target : c[key] + Math.sign(d) * m; }
        yield;
      }
      yield* ax('y', task.from[1], CR.VY);             // the empty spreader comes down onto the top of the box
      yield* wait(1);
      c.box = task.pick();
      yield* ax('y', CR.HI, CR.VY);
      yield* ax('x', task.to[0], CR.VX);
      yield* ax('y', task.to[1], CR.VY);
      yield* wait(1);
      task.put(c.box); c.box = null; S.stats.lifts++;
      yield* ax('y', CR.HI, CR.VY);
      if (task.q) { drop('crane', ['Q']); c.hold = null; }
    }
  }

  // ---------- the tank rack: fills the tank cars standing under it from the tank farm ----------
  function* rack() {
    for (;;) {
      const k = S.consists.K;
      const here = k && k.route === 'T' && k.parts.length === 1 && k.v === 0 && Math.abs(k.s - layout.tSpot) < 0.01 && !S.tanksDone;
      if (!here || !free(['T'])) { yield; continue; }
      if (S.tank[0] >= 1 && S.tank[1] >= 1) { S.tanksDone = true; continue; }
      if (S.farm < 0.2) { yield; continue; }
      take('rack', ['T']);
      while (S.rack < 1) { S.rack = Math.min(1, S.rack + dt / 6); yield; }
      while ((S.tank[0] < 1 || S.tank[1] < 1) && S.farm > 0.01) {
        for (let i = 0; i < 2; i++) { const d = Math.min(dt / 200, 1 - S.tank[i], S.farm); S.tank[i] += d; S.farm -= d; }
        yield;
      }
      while (S.rack > 0) { S.rack = Math.max(0, S.rack - dt / 6); yield; }
      drop('rack', ['T']);
      if (S.tank[0] >= 0.999 && S.tank[1] >= 0.999) { S.tank = [1, 1]; S.tanksDone = true; }
    }
  }

  // ---------- ships ----------
  const jit = (b, n) => (mulberry(seed * 7919 + b * 131 + n * 17)() - 0.5) * 100;
  const callOf = (b, n) => { const M = PORT.M0[b] + n * PORT.P + jit(b, n) + S.shift[b]; return { b, n, M, etd: M + PORT.STAY, name: BERTHS[b].names[n % 2] }; };
  const _o = { x: 0, y: 0, h: 0 };
  const SA = 0.08, VH = 5, ASK = G - PORT.ASK;      // a ship's pull, her speed in the harbour, where she asks to come in
  const inSpeed = (ps) => (ps < ASK ? Math.sqrt(VH * VH + 2 * SA * (ASK - ps)) : VH);
  function sail(sh, target, vmax) {         // one tick along its path; true when it stands at `target`
    const d = target - sh.ps;
    if (d <= 1e-3) { sh.v = 0; return true; }
    const v = Math.min(vmax, Math.sqrt(2 * SA * d) + 0.05, sh.v + SA * dt);
    if (v * dt >= d) { sh.ps = target; sh.v = 0; return true; }
    sh.v = v; sh.ps += v * dt;
    return false;
  }
  const TIN = IN.map((path, b) => {         // a free run from the gate to made fast, measured once
    const sh = { ps: 0, v: 9 }, save = dt; let n = 0;
    dt = 0.5;
    while (!sail(sh, path.len, Math.min(9, inSpeed(sh.ps))) && n < 9000) n++;
    dt = save;
    return n * 0.5 + (b === 1 ? 20 : 50);
  });
  // (the ship is made at once, so the next berth to look this tick sees her at the gate)
  function makeShip(b, n) {
    const B = BERTHS[b], call = callOf(b, n);
    const sh = { id: `${b}-${n}`, berth: b, n, slot: n % 2, kind: B.kind, name: call.name, len: B.len, beam: B.beam, x: G, y: LI, h: Math.PI, alpha: 0, v: 9, ps: 0, st: 'inbound', M: call.M, etd: call.etd, late: 0, ramp: 0, arm: 0, fuel: 0, set: null, imp: [], exp: [] };
    if (b === 0) { for (let k = 0; k < 6; k++) { sh.imp[k] = { id: ++S.boxes, col: (S.boxes * 5 + k) % 8, exp: false }; sh.exp[k] = null; } S.ledger.made += 6; }
    if (b === 1) { sh.set = S.hull[sh.slot]; S.hull[sh.slot] = null; }
    if (b === 2) sh.fuel = 2;
    S.ships.push(sh);
    return sh;
  }
  function* shipLife(sh) {
    const b = sh.berth, B = BERTHS[b], call = sh, path = IN[b];
    let cleared = false;
    for (;;) {
      // the ship ahead of me on the lane that has not been let in yet: I stop a holding point behind it
      let lead = null;
      for (const o of S.ships) if (o !== sh && (o.st === 'inbound' || o.st === 'waiting') && !o.cleared && o.ps > sh.ps && (!lead || o.ps < lead.ps)) lead = o;
      let hold = G - PORT.HOLD[0];
      if (lead) { let i = 0; while (i < PORT.HOLD.length - 1 && G - PORT.HOLD[i] > lead.ps - 380) i++; hold = Math.max(sh.ps, Math.min(G - PORT.HOLD[i], lead.ps - 400)); }
      if (!cleared && !lead && sh.ps >= ASK && S.lock == null && S.berth[b] == null) { S.lock = sh.id; S.berth[b] = sh.id; cleared = sh.cleared = true; }
      const here = sail(sh, cleared ? path.len : hold, Math.min(9, inSpeed(sh.ps)));
      pathAt(path, sh.ps, _o); sh.x = _o.x; sh.y = _o.y; sh.h = _o.h; sh.alpha = Math.min(1, (G - sh.x) / 350);
      if (here && cleared) break;
      if (!cleared && sh.v < 0.5 && hold - sh.ps < 60) { sh.st = 'waiting'; sh.late += dt; } else sh.st = cleared ? 'entering' : 'inbound';
      yield;
    }
    // warped in sideways to the berth (the barge noses straight in to the bridge)
    sh.st = 'docking'; sh.h = Math.PI; S.lock = null;
    { const y0 = sh.y, T = b === 1 ? 20 : 50, t0 = t; while (t < t0 + T) { sh.y = y0 + (B.at[1] - y0) * sm((t - t0) / T); yield; } sh.y = B.at[1]; sh.x = B.at[0]; }
    sh.st = 'moored'; sh.moorT = t; sh.late = Math.max(sh.late, t - call.M); S.stats.moored++;
    say(`${sh.name} made fast at ${B.name}`);
    // ---- alongside: each kind is worked its own way
    if (b === 0) {
      yield* until(() => t >= sh.etd && sh.craneDone && S.crane.box == null);
    } else if (b === 1) {
      while (sh.ramp < 1) { sh.ramp = Math.min(1, sh.ramp + dt / 30); yield; }
      if (sh.set) mk(sh.set, 'B', [sh.set], R.B.z0 + veh[sh.set]); else sh.unloaded = true;
      drop('barge', ['B']);
      // she sails at her time once the cars she brought are off; she waits (up to 10 min) for cars to take back
      const coming = () => !sh.set && Object.keys(S.bound).some((p) => S.bound[p] === 'ca' && S.consists[p] && S.consists[p].route === 'Y3' || (S.consists.IN && S.consists.IN.parts.includes(p) && S.bound[p] === 'ca'));
      yield* until(() => t >= sh.etd - 20 && (sh.unloaded || t > sh.etd + 600) && (!coming() || t > sh.etd + 600) && free(['B']) && S.lock == null);
      take('barge', ['B']);
      if (sh.set && S.consists[sh.set]) delete S.consists[sh.set];
      S.hull[sh.slot] = sh.set;
      while (sh.ramp > 0) { sh.ramp = Math.max(0, sh.ramp - dt / 20); yield; }
    } else {
      while (sh.arm < 1) { sh.arm = Math.min(1, sh.arm + dt / 40); yield; }
      while (sh.fuel > 0.001 && t < sh.etd + 300) { if (S.farm < S.FARM_MAX) { const d = Math.min(dt * 2 / 900, sh.fuel, S.FARM_MAX - S.farm); sh.fuel -= d; S.farm += d; sh.pumping = true; } else sh.pumping = false; if (t >= sh.etd && S.farm >= S.FARM_MAX - 0.01) break; yield; }
      sh.pumping = false;
      while (sh.arm > 0) { sh.arm = Math.max(0, sh.arm - dt / 40); yield; }
      yield* until(() => t >= sh.etd);
    }
    sh.st = 'ready to sail';
    yield* until(() => S.lock == null);
    S.lock = sh.id; sh.sailT = t; S.stats.sailed++;
    say(`${sh.name} sailing from ${B.name}`);
    // ---- let go, out sideways, astern to the swinging ground, swung round, away down the outbound lane
    sh.st = 'sailing';
    { const y0 = sh.y, y1 = B.at[1] + B.dock, T = b === 1 ? 20 : 50, t0 = t; while (t < t0 + T) { sh.y = y0 + (y1 - y0) * sm((t - t0) / T); yield; } sh.y = y1; }
    { const x0 = sh.x; sh.ps = 0; sh.v = 0; while (!sail(sh, SWING[b] - x0, 4)) { sh.x = x0 + sh.ps; yield; } sh.x = SWING[b]; }
    S.berth[b] = null;
    { const t0 = t, T = 60; while (t < t0 + T) { sh.h = Math.PI + Math.PI * sm((t - t0) / T); yield; } sh.h = 0; }
    const out = OUT[b]; sh.ps = 0; sh.v = 0;
    while (!sail(sh, out.len, sh.x < 760 ? VH : 9)) {
      pathAt(out, sh.ps, _o); sh.x = _o.x; sh.y = _o.y; sh.h = _o.h; sh.alpha = Math.min(1, (G - sh.x) / 350);
      if (S.lock === sh.id && sh.x > PORT.LOCK) S.lock = null;
      yield;
    }
    if (b === 0) S.ledger.gone += sh.imp.filter(Boolean).length + sh.exp.filter(Boolean).length;
    sh.st = 'gone'; S.ships.splice(S.ships.indexOf(sh), 1);
  }
  function* berthCalls(b) {
    let n = 0;
    while (callOf(b, n).M - TIN[b] < 0) n++;
    for (; ; n++) {
      // (each berth has two hulls that take turns: the one due must have gone out through the gate first)
      yield* until(() => t >= callOf(b, n).M - TIN[b] && !S.ships.some((s) => (s.berth === b && s.slot === n % 2) || ((s.st === 'inbound' || s.st === 'waiting') && s.ps < 700)));   // (and one ship through the gate at a time)
      S.next[b] = n + 1;
      procs.push(shipLife(makeShip(b, n)));
    }
  }
  S.next = [0, 0, 0];
  for (let b = 0; b < 3; b++) { let n = 0; while (callOf(b, n).M - TIN[b] < 0) n++; S.next[b] = n; }

  // ---------- start: the flats carry exports, six more stand in the export stack, the barge holds the lead ----------
  S.hull = ['X', 'Z'];                                // the car set on each of the two barges
  for (let k = 0; k < 6; k++) { S.slots[k] = { id: ++S.boxes, col: (k * 3) % 8, exp: true }; S.stackE[k].push({ id: ++S.boxes, col: (k * 3 + 5) % 8, exp: true }); }
  S.ledger.start = 12;
  blk.B = 'barge';
  procs.push(shunter(), road(), crane(), rack(), berthCalls(0), berthCalls(1), berthCalls(2));

  function step(d) {
    dt = Math.min(0.5, d); t += dt;
    for (let i = 0; i < procs.length; i++) if (procs[i].next().done) procs.splice(i--, 1);
    let m = 0; for (const s of S.ships) if (s.st === 'moored' || s.st === 'ready to sail') m++;
    S.stats.filled[m] += dt;
  }

  // ---------- the board ----------
  const clock = (sec) => { const x = Math.floor((PORT.CLOCK0 + sec) / 60); return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
  const KIND = { container: 'Container ship', barge: 'Rail barge · Canada', tanker: 'Tanker' };
  function schedule() {
    const ships = [];
    for (let b = 0; b < 3; b++) {
      for (const sh of S.ships.filter((s) => s.berth === b).sort((p, q) => p.n - q.n)) {
        let status, when, verb;
        if (sh.st === 'inbound' || sh.st === 'entering' || sh.st === 'docking') { status = sh.late > 30 ? 'Delayed' : sh.st === 'inbound' ? 'Due' : 'Arriving'; when = sh.M + sh.late; verb = 'arr'; }
        else if (sh.st === 'waiting') { status = S.berth[b] != null ? 'At anchor · berth busy' : 'At anchor · channel busy'; when = null; verb = 'arr'; }
        else if (sh.st === 'moored' || sh.st === 'ready to sail') {
          verb = 'dep'; when = Math.max(sh.etd, t);
          status = sh.st === 'ready to sail' ? 'Waiting · channel busy' : t > sh.etd + 30 ? 'Delayed · still working' : b === 0 ? (sh.craneDone ? 'Loaded' : 'Crane working') : b === 1 ? (sh.loaded ? 'Loaded for Canada' : sh.unloaded ? 'Unloaded' : 'Unloading rail cars') : (sh.pumping ? 'Pumping to tank farm' : 'Alongside');
        } else { status = 'Sailed'; when = sh.sailT; verb = 'dep'; }
        ships.push({ id: sh.id, name: sh.name, kind: KIND[sh.kind], berth: BERTHS[b].name, b, status, verb, when, time: when == null ? '--:--' : clock(when), in: when == null ? null : Math.round(when - t) });
      }
      const c = callOf(b, S.next[b]);
      ships.push({ id: `${b}-${c.n}`, name: c.name, kind: KIND[BERTHS[b].kind], berth: BERTHS[b].name, b, status: 'Scheduled', verb: 'arr', when: c.M, time: clock(c.M), in: Math.round(c.M - t) });
    }
    const rd = S.road, n = rd.n, trains = [];
    const atW = ['whittier', 'engines to the train', 'brake test'].includes(rd.st) || (rd.st === 'held' && rd.track === 'Y2');
    const coming = ['anchorage', 'inbound', 'held at the home signal'].includes(rd.st) || (rd.st === 'held' && !atW);
    const rc = S.consists.R, rem = rc && rd.st !== 'anchorage' ? Math.max(0, lowOf(rc) - Y1.z0) / 12 + 45 : TRIP;
    // a train that is not on its way yet cannot be back sooner than one trip from now: never show a time already past
    const arrPlan = coming ? arrW(n) : arrW(n + 1);
    const arr = coming ? Math.max(arrW(n), t + rem) : Math.max(arrPlan, t + TRIP);
    trains.push({ name: 'Whittier Turn', from: 'Anchorage', verb: 'arr', track: 'Track 1', cars: coming ? S.consists.R ? carsIn(S.consists.R.parts) : rd.cars : null, when: arr, time: clock(arr), in: Math.round(arr - t),
      status: !coming ? (arr > arrPlan + 30 ? 'Delayed' : 'Scheduled') : rd.st === 'inbound' ? (t > arrW(n) + 30 ? 'Delayed' : 'On the branch') : rd.st.startsWith('held') ? 'Held · ' + (rd.st === 'held' ? 'main line busy' : 'yard throat busy') : 'Due' });
    const depPlan = atW || coming ? depW(n) : depW(n + 1);   // (a train still to come cannot leave before it has arrived and been turned)
    const dep = atW ? Math.max(depW(n), t + (rd.st === 'whittier' ? 200 : rd.st === 'engines to the train' ? 60 : 0)) : Math.max(depPlan, arr + 300);
    const y2 = standing('Y2').reduce((a, c) => a + (c.parts[0] === 'K' ? 2 : 3), 0);
    trains.push({ name: 'Whittier Turn', from: 'to Anchorage', verb: 'dep', track: 'Track 2', cars: rd.st === 'brake test' || (rd.st === 'held' && atW) ? rd.cars : y2, when: dep, time: clock(dep), in: Math.round(dep - t),
      status: !atW ? (dep > depPlan + 30 ? 'Delayed' : 'Scheduled') : rd.st === 'held' ? 'Held · main line busy' : rd.st === 'brake test' ? 'Ready' : t > depW(n) ? 'Delayed · loading' : 'Loading' });
    return { clock: clock(t), t, ships, trains, shunter: S.shunter.job, crane: S.crane.st === 'working' ? (S.crane.hold ? 'Working the rail cars' : 'Working the ship') : 'Idle',
      farm: Math.round(S.farm / S.FARM_MAX * 100), filled: S.berth.map((x, b) => !!S.ships.find((s) => s.berth === b && (s.st === 'moored' || s.st === 'ready to sail'))) };
  }

  return {
    S, step, schedule, layout, clock, TIN, callOf, paths: { IN, OUT },
    // (tests) bring berth b's next ship forward so that it is due `inSec` from now
    hurry(b, inSec = 0) { const c = callOf(b, S.next[b]); S.shift[b] += (t + TIN[b] + inSec) - c.M; },
    boxCount() { let n = (S.crane.box ? 1 : 0) + S.slots.filter(Boolean).length; for (const k of S.stackI) n += k.length; for (const k of S.stackE) n += k.length; for (const s of S.ships) n += s.imp.filter(Boolean).length + s.exp.filter(Boolean).length; return n; },
  };
}
