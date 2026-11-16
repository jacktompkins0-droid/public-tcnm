// trainphysics.js — the maths of how a train moves. No drawing, no browser: node can test it
// (dev/test-trainphysics.mjs). train.js feeds it and poses the cars from what comes back.
//
//   weight      every car has a mass from its kind and length (loaded freight heavy, coaches light)
//   traction    tractive effort is flat at low speed and falls as power / speed above that; it cannot be more
//               than the rail will take (adhesion), or the wheels slip. Wet rail and steep grades lower that
//               limit, sand raises it, easing the throttle gets the grip back
//   resistance  rolling and air (a Davis formula) and curve resistance, per car
//   brakes      the train brake travels down the brake pipe car by car and each cylinder fills and empties in
//               its own time; the engine brake is separate and quick
//   slack       each coupler has a little free play, then a spring and a stop: starts and stops run through
//               the train. Fixed small time steps keep it steady at any frame rate, and the stops are hard,
//               so cars can never overlap or pull apart
//   curves      a comfortable, a rough and a derailing speed from the radius; how far a body leans
//
// The game is not full size (a coach is 12 m, stations are a few hundred metres apart, hills are steep), so
// three numbers scale the real formulas to it: RES_SCALE, GRADE_SCALE, and the per-train calibration in
// consistSpec(), which sets each train's pull and power so that it starts about as briskly and cruises about
// as fast as the game has always had it.

export const G = 9.81;
export const GRADE_SCALE = 0.55;     // the game's hills count for this much of their real pull (as they always have)
export const RES_SCALE = 4;          // rolling and air resistance are this many times the real thing
export const SUB = 1 / 240;          // the fixed time step of the slack simulation

// what the player chose (main.js loads and saves it)
export const PHYS = { mode: 'realistic', derail: false };

// ---------------------------------------------------------------- weight
// tonnes per metre of car, by kind
const T_PER_M = { loco: 8.5, steam: 7.5, tender: 6.0, freight: 6.5, passenger: 3.4 };
export function carKind(car, prev) {
  if (car.kind && T_PER_M[car.kind]) return car.kind;
  if (car.isLoco) return car.isSteam ? 'steam' : 'loco';
  if (prev && prev.isSteam && !car.interior && !car.seat) return 'tender';
  return car.interior || car.seat ? 'passenger' : 'freight';
}
export function carMass(car, prev) {
  if (car.mass > 0) return car.mass;
  return T_PER_M[carKind(car, prev)] * (car.length || 10) * 1000;      // kg
}

// ---------------------------------------------------------------- resistance
// one car's rolling, air and curve resistance in newtons (v in m/s, kappa = 1 / curve radius, lead: it meets the air first)
export function resistance(m, v, kappa = 0, lead = false) {
  const a = Math.abs(v);
  const rolling = m * G * (0.0015 + 0.00009 * a);
  const air = (lead ? 4.5 : 0.6) * a * a;
  const curve = m * G * 0.6 * Math.abs(kappa);
  return (rolling + air + curve) * RES_SCALE;
}

// ---------------------------------------------------------------- a train's numbers
// cars: [{ length, isLoco, isSteam, interior, seat, mass? }], opts: the roster's { maxAccel, maxBrake, maxSpeed }, cruise
// cal: a calibration made earlier for this train (so adding cars makes it slower, not stronger)
export function consistSpec(cars, opts = {}, cruise = null, cal = null) {
  const n = cars.length, m = [], len = [], loco = [], kind = [];
  let M = 0, Mloco = 0, L = 0;
  for (let i = 0; i < n; i++) {
    const k = carKind(cars[i], cars[i - 1]);
    kind.push(k); loco.push(!!cars[i].isLoco);
    m.push(carMass(cars[i], cars[i - 1])); len.push(cars[i].length || 10);
    M += m[i]; L += len[i] + 1; if (loco[i]) Mloco += m[i];
  }
  if (!Mloco) Mloco = m[0] || 1;
  const maxAccel = opts.maxAccel ?? 0.55, maxBrake = opts.maxBrake ?? 1.4, maxSpeed = opts.maxSpeed ?? 18;
  if (!cal) {
    // pull: enough to start this train at three quarters of the game's old acceleration.
    // power: enough to hold a little over its cruising speed on the level.
    const vb = Math.min(maxSpeed, (cruise || maxSpeed * 0.8) * 1.15);
    let R0 = 0, Rb = 0;
    for (let i = 0; i < n; i++) { R0 += resistance(m[i], 0, 0, i === 0); Rb += resistance(m[i], vb, 0, i === 0); }
    const TE0 = M * maxAccel * 0.75 + R0;
    cal = { TE0, P: Rb * vb, adh0: TE0 * 1.08, vb, M0: M };
  }
  // brakes: a coach or an engine can stop at the game's old braking rate; a loaded freight car's brakes are sized for
  // the empty car, so it stops more slowly
  const brakeF = m.map((mi, i) => mi * maxBrake * (kind[i] === 'freight' ? 0.6 : 0.9));
  const engBrakeF = m.map((mi, i) => (loco[i] ? mi * maxBrake * 0.9 : 0));
  // couplers: about 6 cm of free play, then a spring and a hard stop
  const mAvg = M / n;
  return {
    n, m, len, loco, kind, M, Mloco, L, maxSpeed, maxBrake,
    TE0: cal.TE0, P: cal.P, adh0: cal.adh0, vb: cal.vb, cal,
    brakeF, engBrakeF,
    slack: 0.06, travel: 0.11, k: mAvg * 35 * 35, c: 2 * 0.6 * mAvg * 35,
  };
}

// the pull asked for at this speed and notch (0..8), before the rail has its say
export function tractive(spec, v, notch) {
  const a = Math.abs(v), te = a * spec.TE0 > spec.P ? spec.P / a : spec.TE0;
  return te * Math.max(0, Math.min(8, notch)) / 8;
}
// the most the rail will take: less when wet (0..1), less on a grade (sin of the slope), more with sand
export function adhesion(spec, { wet = 0, grade = 0, sand = false } = {}) {
  const mu = sand ? 1.25 : 1 - 0.42 * Math.max(0, Math.min(1, wet));
  return spec.adh0 * mu * Math.max(0.5, 1 - 1.2 * Math.abs(grade));
}

// ---------------------------------------------------------------- curves
// speeds for a curve of radius 1 / kappa: comfortable, rough, and where a train comes off
const A_COMFY = 1.6, A_ROUGH = 3.2, A_DERAIL = 5.2;      // sideways acceleration, m/s²
export function curveSpeeds(kappa) {
  const k = Math.abs(kappa);
  if (k < 1e-5) return { comfy: Infinity, rough: Infinity, derail: Infinity };
  return { comfy: Math.sqrt(A_COMFY / k), rough: Math.sqrt(A_ROUGH / k), derail: Math.sqrt(A_DERAIL / k) };
}
// how far the track is banked on this curve (radians, always inward): none on the straight, 6 degrees from 300 m radius down
export function cant(kappa) { return 0.105 * Math.min(1, Math.abs(kappa) * 300); }
// the body's lean (radians): + = toward the inside of the curve. Banked inward; rolls outward when taken fast.
export function bodyLean(v, kappa) {
  const k = Math.abs(kappa);
  if (k < 1e-5) return 0;
  const c = cant(kappa), aLat = v * v * k - G * Math.tan(c);       // what the banking does not cancel
  return c - Math.max(-0.05, Math.min(0.09, 0.3 * aLat / G));
}
// 0 on a comfortable curve .. 1 at the rough speed and beyond
export function roughness(v, kappa) {
  const s = curveSpeeds(kappa);
  if (!isFinite(s.comfy)) return 0;
  return Math.max(0, Math.min(1, (Math.abs(v) - s.comfy) / (s.rough - s.comfy)));
}

// ---------------------------------------------------------------- ride
// small motions of one car body from its speed: roll and pitch in radians, bounce in metres.
// dist: metres run (the rail joints come every 12 m), t: seconds, seed: differs per car
export function ride(t, dist, v, seed = 0) {
  const a = Math.abs(v), on = Math.min(1, a / 6);
  const joint = (dist + seed * 3.7) / 12, f = joint - Math.floor(joint);
  const tick = Math.exp(-f * 9) - (f > 0.14 ? 0.5 * Math.exp(-(f - 0.14) * 9) : 0);      // the two axles of a truck over a joint
  return {
    roll: on * (0.0035 * Math.sin(t * 1.9 + seed) + 0.002 * Math.sin(t * 3.3 + seed * 2.1)),
    pitch: on * 0.0012 * Math.sin(t * 2.6 + seed * 1.3),
    bounce: on * (0.004 * tick + 0.003 * Math.sin(t * 4.1 + seed)),
  };
}

// ---------------------------------------------------------------- the train in motion
// A consist: each car's speed, each coupler's stretch, each car's brake. step() moves it on.
export class Consist {
  constructor(spec, v = 0) {
    this.spec = spec;
    const n = spec.n;
    this.v = new Float64Array(n).fill(v);          // each car's speed along the track (+ = the way the train faces)
    this.e = new Float64Array(Math.max(0, n - 1)); // each coupler's stretch (+) or squeeze (-) from its middle, metres
    this.pipe = new Float64Array(n);               // brake pipe signal at each car, 0 released .. 1 full service (more in emergency)
    this.cyl = new Float64Array(n);                // each car's brake cylinder, 0..1.25
    this.eng = 0;                                  // the engine brake, 0..1
    this.slip = false; this.slipV = 0;             // wheels slipping; how fast the drivers spin over the rail speed
    this.sandT = 0;
    this.acc = 0;                                  // the head car's acceleration, smoothed (for nose dip and squat)
    this.impact = 0;                               // the hardest coupler knock in the last step (m/s), and where
    this.impactAt = -1;
    this.back = new Float64Array(n);               // how far behind its usual place each car is
    this.rem = 0;
  }
  setSpec(spec) {                                   // a car coupled on or taken off
    const old = this, n = spec.n, v = new Float64Array(n), cyl = new Float64Array(n), pipe = new Float64Array(n);
    for (let i = 0; i < n; i++) { v[i] = old.v[Math.min(i, old.v.length - 1)] || 0; cyl[i] = old.cyl[Math.min(i, old.cyl.length - 1)] || 0; pipe[i] = old.pipe[Math.min(i, old.pipe.length - 1)] || 0; }
    this.spec = spec; this.v = v; this.cyl = cyl; this.pipe = pipe;
    this.e = new Float64Array(Math.max(0, n - 1)); this.back = new Float64Array(n);
  }
  get speed() { return this.v[0]; }
  setSpeed(v) { this.v.fill(v); }

  // inp: {
  //   notch 0..8, dir +1 / -1 (the reverser), brake 0..1 (train brake), engBrake 0..1, emergency,
  //   grade[i] sin of the slope under each car (+ = uphill the way the train faces), kappa[i] 1 / radius,
  //   wet 0..1, sand, noRollback (a train does not run back down a hill by itself),
  //   lead: a speed the head car is simply given (a train the game drives): the rest follows through the couplers
  // }
  step(dt, inp) {
    const S = this.spec, n = S.n, v = this.v, e = this.e;
    const half = S.slack / 2, lim = half + S.travel;
    let steps = Math.ceil((dt + this.rem) / SUB - 1e-9);
    this.rem = dt + this.rem - steps * SUB;
    if (steps > 120) { steps = 120; this.rem = 0; }
    this.impact = 0; this.impactAt = -1;
    const dir = inp.dir < 0 ? -1 : 1, kin = inp.lead != null;
    const v0 = v[0];
    for (let s = 0; s < steps; s++) {
      const h = SUB;
      // --- brakes: the signal runs down the pipe, each cylinder follows it ---
      const cmd = inp.emergency ? 1.25 : Math.max(0, Math.min(1, inp.brake || 0));
      const c = inp.emergency ? 140 : 45;                               // metres a second down the train
      let prev = cmd;
      for (let i = 0; i < n; i++) {
        const tau = Math.max(0.05, (i === 0 ? 0.15 : S.len[i] / c));
        this.pipe[i] += (prev - this.pipe[i]) * Math.min(1, h / tau);
        prev = this.pipe[i];
        const d = this.pipe[i] - this.cyl[i];
        this.cyl[i] += d > 0 ? Math.min(d, h / (inp.emergency ? 0.5 : 1.2)) : Math.max(d, -h / (2.2 + 0.012 * S.L));
      }
      const eb = Math.max(0, Math.min(1, inp.engBrake || 0));
      this.eng += (eb - this.eng) * Math.min(1, h / 0.4);
      // --- traction and slip (not for a train the game drives) ---
      let TE = 0;
      if (!kin) {
        const want = tractive(S, v[0], inp.notch || 0);
        if (this.sandT > 0) this.sandT -= h;
        if (inp.sand) this.sandT = 2.5;
        const A = adhesion(S, { wet: inp.wet || 0, grade: inp.grade ? inp.grade[0] : 0, sand: this.sandT > 0 });
        if (!this.slip && want > A) this.slip = true;
        else if (this.slip && want < A * 0.96) this.slip = false;
        TE = this.slip ? A * 0.7 : want;
        TE = Math.min(TE, 1.3 * S.M);                                   // (a light engine is lively, not a rocket)
        this.slipV += ((this.slip ? 3 + 5 * (want / A - 1) : 0) - this.slipV) * Math.min(1, h / 0.25);
      } else { this.slip = false; this.slipV = 0; }
      // --- forces on each car ---
      for (let i = kin ? 1 : 0; i < n; i++) {
        const vi = v[i], sg = vi / (Math.abs(vi) + 0.03);                // a soft sign, so a standing car is held, not shaken
        let F = 0;
        if (S.loco[i]) F += dir * TE * S.m[i] / S.Mloco;
        F -= sg * resistance(S.m[i], vi, inp.kappa ? inp.kappa[i] : 0, i === 0);
        F -= sg * (Math.min(1.25, this.cyl[i]) * S.brakeF[i] + this.eng * S.engBrakeF[i]);
        F -= S.m[i] * G * GRADE_SCALE * (inp.grade ? inp.grade[i] : 0);
        if (i > 0) F += couplerForce(S, e[i - 1], v[i - 1] - vi, half);       // pulled by the car ahead
        if (i < n - 1) F -= couplerForce(S, e[i], vi - v[i + 1], half);       // pulling the car behind
        v[i] = vi + F / S.m[i] * h;
        // brakes and friction stop a car; they do not push it backwards
        if (vi !== 0 && v[i] * vi < 0 && Math.abs(v[i]) < 0.05) v[i] = 0;
      }
      if (kin) v[0] = inp.lead;
      if (inp.noRollback) for (let i = 0; i < n; i++) if (v[i] * dir < 0) v[i] = 0;
      // --- couplers: stretch, and the hard stops that keep cars from overlapping or parting ---
      for (let i = 0; i < n - 1; i++) {
        const was = e[i];
        e[i] += (v[i] - v[i + 1]) * h;
        // the free play is taken up: the knock you hear and feel as the slack runs in or out
        if ((was <= half && e[i] > half) || (was >= -half && e[i] < -half)) { const dv = Math.abs(v[i] - v[i + 1]); if (dv > this.impact) { this.impact = dv; this.impactAt = i; } }
        if (e[i] > lim || e[i] < -lim) {
          const dv = v[i] - v[i + 1];
          e[i] = e[i] > 0 ? lim : -lim;
          if ((e[i] > 0 && dv > 0) || (e[i] < 0 && dv < 0)) {
            // the two cars go on together (the head of a game-driven train keeps its given speed)
            if (kin && i === 0) v[1] = v[0];
            else { const mv = (S.m[i] * v[i] + S.m[i + 1] * v[i + 1]) / (S.m[i] + S.m[i + 1]); v[i] = v[i + 1] = mv; }
            if (Math.abs(dv) > this.impact) { this.impact = Math.abs(dv); this.impactAt = i; }
          }
        }
      }
    }
    if (steps > 0) {
      const a = (v[0] - v0) / (steps * SUB);
      this.acc += (a - this.acc) * Math.min(1, steps * SUB / 0.35);
    }
    let b = 0;
    this.back[0] = 0;
    for (let i = 1; i < n; i++) { b += e[i - 1]; this.back[i] = b; }
    return this;
  }
}
// the pull in a coupler from its stretch e and how fast it is stretching de: nothing inside the free play
function couplerForce(S, e, de, half) {
  if (e > half) return S.k * (e - half) + S.c * de;
  if (e < -half) return S.k * (e + half) + S.c * de;
  return 0;
}

// how far a train goes from speed v to a stand under a brake setting, on a grade (helper for tests and the HUD)
export function stoppingDistance(spec, v, { brake = 1, grade = 0, emergency = false } = {}) {
  const c = new Consist(spec, v), g = new Array(spec.n).fill(grade);
  let d = 0, t = 0;
  while (c.v[0] > 0.01 && t < 600) { c.step(0.05, { notch: 0, dir: 1, brake, emergency, grade: g, noRollback: true }); d += c.v[0] * 0.05; t += 0.05; }
  return { d, t };
}
