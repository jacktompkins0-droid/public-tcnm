// node dev/test-trainphysics.mjs — the train physics maths, without a browser
import assert from 'node:assert/strict';
import { consistSpec, Consist, tractive, adhesion, curveSpeeds, bodyLean, stoppingDistance, carMass, SUB } from '../src/trainphysics.js';

const loco = (length = 14) => ({ length, isLoco: true });
const steam = () => ({ length: 12, isLoco: true, isSteam: true });
const tender = () => ({ length: 7 });
const coach = (length = 12) => ({ length, interior: {} });
const box = (length = 9) => ({ length });
const OPTS = { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 20 };
const passenger = [loco(), coach(), coach(), coach()];
const freight = [loco(), ...Array.from({ length: 12 }, () => box())];
const ds10 = [steam(), tender(), ...Array.from({ length: 10 }, () => coach(11))];
const run = (c, secs, inp, dt = 1 / 60) => { let d = 0; for (let t = 0; t < secs; t += dt) { c.step(dt, inp); d += c.v[0] * dt; } return d; };
const flat = (n) => new Array(n).fill(0);
const ok = (name, fn) => { fn(); console.log('ok  ' + name); };
const out = {};

ok('weight: loaded freight is heavy, coaches light', () => {
  assert.ok(carMass(box(9)) > carMass(coach(12)));
  assert.ok(carMass(loco()) > 2 * carMass(coach(12)));
});

ok('traction: pull is flat at low speed, falls with speed, and power is limited', () => {
  const s = consistSpec(passenger, OPTS, 15);
  assert.equal(tractive(s, 0, 8), s.TE0);
  assert.ok(tractive(s, 15, 8) < tractive(s, 2, 8));
  assert.ok(Math.abs(tractive(s, 15, 8) * 15 - s.P) < 1);
  assert.ok(Math.abs(tractive(s, 0, 4) - s.TE0 / 2) < 1);
});

ok('a train reaches about its cruising speed on the level; a light engine is livelier, a heavy train slower', () => {
  const s = consistSpec(passenger, OPTS, 15), c = new Consist(s);
  let t = 0; while (c.v[0] < 15 && t < 400) { c.step(1 / 60, { notch: 8, dir: 1, grade: flat(s.n), noRollback: true }); t += 1 / 60; }
  out.passengerTo15 = +t.toFixed(1);
  assert.ok(t > 15 && t < 120, 'time to 15 m/s ' + t);
  run(c, 200, { notch: 8, dir: 1, grade: flat(s.n) });
  out.passengerBalance = +c.v[0].toFixed(1);
  assert.ok(c.v[0] > 15 && c.v[0] < 20, 'balance speed ' + c.v[0]);
  const to8 = (spec) => { const k = new Consist(spec); let tt = 0; while (k.v[0] < 8 && tt < 900) { k.step(1 / 60, { notch: 8, dir: 1, grade: flat(spec.n), noRollback: true }); tt += 1 / 60; } return tt; };
  // the same engine (its own calibration kept) alone, with its train, and with the freight's weight behind it
  const tl = to8(consistSpec([loco()], OPTS, 15, s.cal)), tp = to8(s), th = to8(consistSpec(freight, OPTS, 15, s.cal));
  out.to8 = { lightEngine: +tl.toFixed(1), passenger: +tp.toFixed(1), sameEngineHeavyFreight: +th.toFixed(1) };
  assert.ok(tl < tp && tp < th);
});

ok('starting a heavy train on a grade: slow, but it starts and does not roll back', () => {
  const s = consistSpec(freight, { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 19 }, 15), c = new Consist(s);
  const up = new Array(s.n).fill(0.02);
  const d = run(c, 60, { notch: 8, dir: 1, grade: up, noRollback: true });
  out.freightUp2pct60s = { v: +c.v[0].toFixed(2), d: Math.round(d) };
  assert.ok(c.v[0] > 1, 'moving after a minute: ' + c.v[0]);
  const cf = new Consist(s); run(cf, 60, { notch: 8, dir: 1, grade: flat(s.n), noRollback: true });
  out.freightFlat60s = +cf.v[0].toFixed(2);
  assert.ok(cf.v[0] > c.v[0] * 1.2, 'the grade costs speed');
  // brakes off, throttle shut, on the hill: it stays (the game does not let a train run back by itself)
  const c2 = new Consist(s); run(c2, 10, { notch: 0, dir: 1, grade: up, noRollback: true });
  assert.ok(Math.abs(c2.v[0]) < 1e-9);
});

ok('wheel slip: too much throttle on wet rail slips; easing off or sand gets the grip back', () => {
  const s = consistSpec(freight, OPTS, 15), n = s.n;
  assert.ok(adhesion(s, { wet: 1 }) < s.TE0 && adhesion(s) > s.TE0);
  assert.ok(adhesion(s, { grade: 0.03 }) > s.TE0, 'an ordinary hill on dry rail does not slip');
  assert.ok(adhesion(s, { grade: 0.08 }) < s.TE0, 'a very steep grade alone is enough to slip at full throttle');
  assert.ok(adhesion(s, { grade: 0.03, wet: 1 }) < adhesion(s, { wet: 1 }), 'and a hill makes wet rail worse');
  const dry = new Consist(s); run(dry, 10, { notch: 8, dir: 1, grade: flat(n), wet: 0 });
  const wet = new Consist(s); run(wet, 10, { notch: 8, dir: 1, grade: flat(n), wet: 1 });
  assert.equal(dry.slip, false); assert.equal(wet.slip, true);
  assert.ok(wet.slipV > 1 && wet.v[0] < dry.v[0] * 0.75, 'slipping wastes the pull');
  const eased = new Consist(s); run(eased, 10, { notch: 4, dir: 1, grade: flat(n), wet: 1 });
  assert.equal(eased.slip, false); assert.ok(eased.v[0] > wet.v[0], 'half throttle beats full throttle on wet rail');
  out.wet10s = { fullThrottle: +wet.v[0].toFixed(2), halfThrottle: +eased.v[0].toFixed(2), dryFull: +dry.v[0].toFixed(2) };
  run(wet, 2, { notch: 8, dir: 1, grade: flat(n), wet: 1, sand: true });
  assert.equal(wet.slip, false, 'sand stops the slip');
});

ok('stopping distance grows with speed, with weight and on a downgrade; emergency is shorter', () => {
  const p = consistSpec(passenger, OPTS, 15), f = consistSpec(freight, OPTS, 15);
  const p10 = stoppingDistance(p, 10), p20 = stoppingDistance(p, 20), f20 = stoppingDistance(f, 20);
  const p20down = stoppingDistance(p, 20, { grade: -0.02 }), p20em = stoppingDistance(p, 20, { emergency: true });
  out.stop = { passenger10: Math.round(p10.d), passenger20: Math.round(p20.d), freight20: Math.round(f20.d), passenger20down2pct: Math.round(p20down.d), passenger20emergency: Math.round(p20em.d) };
  assert.ok(p20.d > 2.5 * p10.d);
  assert.ok(f20.d > 1.2 * p20.d);
  assert.ok(p20down.d > p20.d);
  assert.ok(p20em.d < p20.d);
});

ok('brakes take time down the train: the last car of a long train applies later; the engine brake is quick', () => {
  const O = { maxAccel: 0.5, maxBrake: 1.5, maxSpeed: 16 };
  const s = consistSpec(ds10, O, 11.5), c = new Consist(s, 10);
  run(c, 1.0, { notch: 0, dir: 1, brake: 1, grade: flat(s.n) });
  out.cylAfter1s = { first: +c.cyl[0].toFixed(2), last: +c.cyl[s.n - 1].toFixed(2) };
  assert.ok(c.cyl[0] > c.cyl[s.n - 1] + 0.2);
  const short = consistSpec([steam(), tender(), coach(11)], O, 11.5), cs = new Consist(short, 10);
  run(cs, 1.0, { notch: 0, dir: 1, brake: 1, grade: flat(short.n) });
  assert.ok(cs.cyl[short.n - 1] > c.cyl[s.n - 1], 'a short train answers sooner');
  const ce = new Consist(s, 10); run(ce, 1.0, { notch: 0, dir: 1, engBrake: 1, grade: flat(s.n) });
  assert.ok(ce.eng > 0.85 && ce.cyl[s.n - 1] === 0);
});

ok('slack: starts and stops run through the train; cars never overlap or part, at any frame rate', () => {
  const s = consistSpec(freight, OPTS, 15), lim = s.slack / 2 + s.travel + 1e-9;
  for (const dt of [1 / 240, 1 / 60, 1 / 30, 1 / 12, 0.2]) {
    const c = new Consist(s);
    let worst = 0, knock = 0, firstMove = null, lastMove = null, t = 0;
    const seq = [[20, { notch: 8, brake: 0 }], [6, { notch: 0, brake: 1 }], [8, { notch: 8, brake: 0 }], [8, { notch: 0, brake: 0, emergency: true }]];
    for (const [secs, inp] of seq) for (let k = 0; k < secs / dt; k++) {
      c.step(dt, { dir: 1, grade: flat(s.n), noRollback: true, ...inp }); t += dt;
      for (const e of c.e) worst = Math.max(worst, Math.abs(e));
      knock = Math.max(knock, c.impact);
      if (firstMove == null && c.v[0] > 0.05) firstMove = t;
      if (lastMove == null && c.v[s.n - 1] > 0.05) lastMove = t;
      for (const v of c.v) assert.ok(Number.isFinite(v) && Math.abs(v) < 40, 'stable');
    }
    assert.ok(worst <= lim, `coupler stays inside its stops at dt ${dt}: ${worst}`);
    assert.ok(lastMove >= firstMove, 'the last car does not start before the first');
    if (dt === 1 / 60) { assert.ok(lastMove > firstMove); out.slack = { lastCarStartsAfter: +(lastMove - firstMove).toFixed(2), hardestKnock: +knock.toFixed(2), most: +worst.toFixed(3) }; }
  }
  // the same answer at 30 and at 60 frames a second (fixed sub-steps)
  const a = new Consist(s), b = new Consist(s);
  for (let k = 0; k < 600; k++) a.step(1 / 60, { notch: 8, dir: 1, grade: flat(s.n) });
  for (let k = 0; k < 300; k++) b.step(1 / 30, { notch: 8, dir: 1, grade: flat(s.n) });
  assert.ok(Math.abs(a.v[0] - b.v[0]) < 1e-6, 'frame rate does not change the result');
  assert.ok(Math.abs(SUB - 1 / 240) < 1e-12);
});

ok('a train the game drives: the head has the speed it is given, the cars follow, nothing parts', () => {
  const s = consistSpec(ds10, { maxAccel: 0.5, maxBrake: 1.5, maxSpeed: 16 }, 11.5), c = new Consist(s), lim = s.slack / 2 + s.travel + 1e-9;
  let v = 0, worst = 0;
  for (let k = 0; k < 70 * 60; k++) { const t = k / 60; v = t < 25 ? Math.min(11.5, v + 0.5 / 60) : t < 40 ? v : Math.max(0, v - 0.9 / 60); c.step(1 / 60, { lead: v, dir: 1, grade: flat(s.n) }); assert.equal(c.v[0], v); for (const e of c.e) worst = Math.max(worst, Math.abs(e)); }
  assert.ok(worst <= lim);
  assert.ok(Math.abs(c.v[s.n - 1]) < 0.3, 'the tail has stopped with the head');
});

ok('curve speed: comfortable, rough and derailing speeds from the radius; lean inward, sway outward when fast', () => {
  const r100 = curveSpeeds(1 / 100), r400 = curveSpeeds(1 / 400);
  out.curve = { r100: { comfy: +r100.comfy.toFixed(1), rough: +r100.rough.toFixed(1), derail: +r100.derail.toFixed(1) }, r400: { comfy: +r400.comfy.toFixed(1), derail: +r400.derail.toFixed(1) } };
  assert.ok(r100.comfy < r100.rough && r100.rough < r100.derail);
  assert.ok(Math.abs(r400.comfy - 2 * r100.comfy) < 1e-9, 'four times the radius, twice the speed');
  assert.equal(curveSpeeds(0).derail, Infinity);
  assert.ok(bodyLean(0, 1 / 100) > 0.05, 'banked inward at a stand');
  assert.ok(bodyLean(r100.derail, 1 / 100) < bodyLean(r100.comfy, 1 / 100), 'leans out as it goes faster');
  assert.equal(bodyLean(20, 0), 0);
});

console.log(JSON.stringify(out));
