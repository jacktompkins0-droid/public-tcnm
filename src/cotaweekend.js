// cotaweekend.js — the TX Speedway race weekend on the game's own clock. Pure (no drawing), tested in node
// (dev/test-cotaweekend.mjs).
//
// A weekend is three game days that repeat: Friday (two practice sessions), Saturday (a third practice and
// qualifying), Sunday (the Grand Prix). A game day turns over at the game's 6:00 AM (when the day cycle wraps), so
// hours here run 6 .. 30. The drivers sleep at the Four Seasons in downtown Austin (fourseasons.js reads `drivers`)
// and are driven to the circuit every morning and back every evening.
//
// createWeekend(race, { cycle, store }) -> W; W.update(clockT, realDt) each frame instead of race.step(dt).
//   clockT: the game clock, 0..1 a day (weatherFx.state.clockT); cycle: real seconds in a game day (7680);
//   store: { get() -> number|null, set(n) } keeps the game days counted so far between visits (localStorage in the game),
//   so W.weekendNo (which race weekend it is) carries on after a reload.
// When the clock jumps (the time-warp bubble, a nap, a reload in the middle of a session) the race is run on faster,
// a few game minutes each frame, until it has caught up with the clock.

export const DAY_NAMES = ['Friday', 'Saturday', 'Sunday'];
// sessions, in game hours. A lap of this TX Speedway is 9.8 km and takes about 2 min 45 s of real time (about half a game
// hour), so a practice session is long enough for every car to do a run or two of four or five laps.
export const SCHEDULE = [
  { day: 1, session: 'fp1', name: 'Practice 1', from: 10, to: 12.5 },
  { day: 1, session: 'fp2', name: 'Practice 2', from: 14, to: 16.5 },
  { day: 2, session: 'fp3', name: 'Practice 3', from: 10, to: 12.5 },
  { day: 2, session: 'quali', name: 'Qualifying', from: 14, to: 17 },
  { day: 3, session: 'race', name: 'Grand Prix', from: 8.5, to: 20 },     // cars to the grid 8:30, lights out about 9:00,
  //                                                                         15 laps (about 150 km), chequered flag about 6 PM
];
// The support series (cotaseries.js, cotasupport.js) race between the F1 sessions and all night. Every one starts after
// the F1 cars are back in their garages and ends with its cars back in their own garages (the support paddock off the
// back straight) before the next F1 session: at `to` anything still out is put away. Hours run on past 30 for the
// Le Mans race, which starts on Saturday evening and ends on Sunday morning (the owner's choice, 5 Dec 2026: the
// chequered flag about 7:50 AM, every car in by 8:20, ten minutes before the F1 cars go to the grid). Sunday night
// is the GT3 night race (also the owner's choice). flag: when a race's leader is shown the chequered flag.
// A lap is about half a game hour, so every session leaves a lap for the cars to get out and back in.
export const SUPPORT_SCHEDULE = [
  { day: 1, series: 'f3', session: 'practice', name: 'F3 Practice', from: 6.5, to: 7.95 },
  { day: 1, series: 'f2', session: 'practice', name: 'F2 Practice', from: 8.05, to: 9.6 },   // (moved from Friday midday for the pit walk, 9 Dec 2026)
  { day: 1, series: 'f2', session: 'quali', name: 'F2 Qualifying', from: 16.67, to: 18.15 },
  { day: 1, series: 'gt3', session: 'practice', name: 'GT3 Practice', from: 18.2, to: 19.95 },
  { day: 1, series: 'lemans', session: 'practice', name: 'Le Mans Practice', from: 20, to: 23.5 },
  { day: 1, series: 'lemans', session: 'quali', name: 'Le Mans Hyperpole', from: 23.67, to: 25.4 },
  { day: 1, series: 'lemans', session: 'practice', name: 'Le Mans Night Practice', from: 25.5, to: 29.75 },
  { day: 2, series: 'f3', session: 'quali', name: 'F3 Qualifying', from: 6.25, to: 7.75 },
  { day: 2, series: 'gt3', session: 'quali', name: 'GT3 Qualifying', from: 7.85, to: 9.6 },
  { day: 2, series: 'lemans', session: 'practice', name: 'Le Mans Warm-Up', from: 12.5, to: 13.95 },
  { day: 2, series: 'f3', session: 'race', name: 'F3 Sprint Race', from: 16.6, to: 19.1, flag: 18.3 },
  { day: 2, series: 'lemans', session: 'race', name: 'Le Mans Night Race', from: 19.25, to: 32.33, flag: 31.78 },
  { day: 3, series: 'f2', session: 'race', name: 'F2 Feature Race', from: 19.0, to: 22.0, flag: 21.2 },
  { day: 3, series: 'gt3', session: 'race', name: 'GT3 Night Race', from: 22.15, to: 26.5, flag: 25.6 },
  { day: 3, series: 'f3', session: 'race', name: 'F3 Feature Race', from: 26.65, to: 29.8, flag: 28.9 },
];
// The pit walk (cotapitwalk.js; asked for by the owner, 9 Dec 2026): no cars on track, the teams practise pit stops in
// front of their garages, and anyone may walk the main straight and the pit lane through the gate by the start line.
// Ropes keep people out of the team's working area and off the rest of the lap; anyone still inside when it closes is
// sent back to the fan zone. It only opens once every F1 and support car is back in its garage, and closes a few game
// minutes before the next session so the pit lane is clear when the cars come out. warn: when the last call is given.
export const PIT_WALK = [
  { day: 1, name: 'Pit Walk', from: 12.5, to: 13.75, warn: 13.5 },
];
// Valtteri Bottas's Q&A in the Turn 15 Paddock (cota-paddock3.js; asked for by the owner, 9 Dec 2026: "a special Q and A
// between one of the sessions"): Saturday 1:15 to 1:50 PM, between Practice 3 and Qualifying, after the Fan Fest stage's
// own driver Q&A (12:30 to 1:15) and before he gets ready for Qualifying. While it is on his paddock walker is hidden (MEET_BUSY).
export const BOTTAS_QA = { day: 2, from: 13.25, to: 13.833, code: 'BOT', name: 'Valtteri Bottas Q&A', where: 'Turn 15 Paddock' };
export function pitWalkAt(day, hour) { return PIT_WALK.find((e) => e.day === day && hour >= e.from && hour < e.to) || null; }
export function nextPitWalk(day, hour) {
  for (let k = 0; k < 4; k++) {
    const d = ((day - 1 + k) % 3) + 1;
    const e = PIT_WALK.filter((s) => s.day === d && (k > 0 || s.from > hour)).sort((a, b) => a.from - b.from)[0];
    if (e) return { ...e, inDays: k };
  }
  return null;
}
// the support session on at (day, hour), and the one before it that may run on past midnight (to > 30): at day d,
// hour h is also hour h + 24 of day d - 1
export function supportAt(day, hour) {
  const prev = ((day + 1) % 3) + 1;
  return SUPPORT_SCHEDULE.find((e) => (e.day === day && hour >= e.from && hour < e.to) || (e.day === prev && e.to > 30 && hour + 24 >= e.from && hour + 24 < e.to)) || null;
}
export function nextSupport(day, hour) {
  for (let k = 0; k < 4; k++) {
    const d = ((day - 1 + k) % 3) + 1;
    const e = SUPPORT_SCHEDULE.filter((s) => s.day === d && (k > 0 || s.from > hour)).sort((a, b) => a.from - b.from)[0];
    if (e) return { ...e, inDays: k };
  }
  return null;
}
// the drivers: at the hotel (breakfast 6:30 to 7:30), driven to the circuit, there all day, driven back.
// (9 Dec 2026, driverrides.js: the trip is 45 game minutes door to door now, with the walk through the drivers' tunnel
// and car park, and the drivers leave the paddock an hour after the last session so they can walk out to the cars)
export const DRIVE = { depart: { 1: 7.5, 2: 7.5, 3: 7 }, trip: 0.75, leave: { 1: 18, 2: 18.5, 3: 19.5 } };

// drivers (by code) walking to or from their team car, or riding in it (driverrides.js fills it each frame); cota.js keeps
// its own paddock walker of each of them out of sight meanwhile, so nobody is in two places
export const RIDE_BUSY = new Set();
// drivers at a meet & greet somewhere else (Kimi Antonelli at The Circuit on Friday: cota-circuitclub.js); cota.js hides
// their paddock walkers too
export const MEET_BUSY = new Set();

export function driversAt(day, hour) {
  const dep = DRIVE.depart[day] ?? 7.5;
  if (hour < dep) return 'hotel';
  if (hour < dep + DRIVE.trip) return 'toCircuit';
  const leave = DRIVE.leave[day] ?? 17;
  if (hour < leave) return 'circuit';
  if (hour < leave + DRIVE.trip) return 'toHotel';
  return 'hotel';
}
export function sessionAt(day, hour) { return SCHEDULE.find((e) => e.day === day && hour >= e.from && hour < e.to) || null; }
export function nextSession(day, hour) {
  for (let k = 0; k < 3; k++) {
    const d = ((day - 1 + k) % 3) + 1;
    const e = SCHEDULE.find((s) => s.day === d && (k > 0 || s.from > hour));
    if (e) return { ...e, inDays: k };
  }
  return null;
}
export const hourOf = (clockT) => 6 + (((clockT % 1) + 1) % 1) * 24;
export function fmtHour(h) {
  const m = Math.round(h * 60) % 1440, hh = Math.floor(m / 60), mm = m % 60, ap = hh % 24 >= 12 ? 'PM' : 'AM';
  return `${(hh % 12) || 12}:${String(mm).padStart(2, '0')} ${ap}`;
}

// support: { f2: race, f3: race, gt3: race, lemans: race } (cotasupport.js), run from SUPPORT_SCHEDULE
export function createWeekend(race, { cycle = 7680, store = null, support = null } = {}) {
  const hourSec = cycle / 24;                                     // real seconds in a game hour
  let days = Math.max(0, Math.floor(Number(store && store.get()) || 0));   // game days counted since weekends began
  let lastT = null, active = null, weekendNo = -1, behind = 0;
  const W = {
    on: true,
    get day() { return (days % 3) + 1; },
    get dayName() { return DAY_NAMES[days % 3]; },
    get weekendNo() { return Math.floor(days / 3) + 1; },        // Race Weekend 1, 2, 3 ... (a Paddock Pass is good for one)
    hour: 6,
    get session() { return race.state === 'idle' ? 'none' : active ? active.session : 'none'; },
    get sessionName() { return race.state === 'idle' ? '' : active ? active.name : ''; },
    get drivers() { return driversAt(W.day, W.hour); },
    get next() { return nextSession(W.day, W.hour); },
    get catchingUp() { return behind > 2; },
    driversAt, sessionAt, schedule: SCHEDULE, fmtHour, supportSchedule: SUPPORT_SCHEDULE,
    support: null,                                                // the support session on now: { e, series, race } or null
    get nextSupport() { return nextSupport(W.day, W.hour); },
    supportLog: [],                                               // (tests) what was put away at the end of a session
    // the pit walk: { e, open, lastCall } while its time is on (open once the track is clear of every car), else null
    pitWalk: null,
    get nextPitWalk() { return nextPitWalk(W.day, W.hour); },
    pitWalkSchedule: PIT_WALK,
    // tests: jump to a weekend day (1..3)
    setDay(d) { days = Math.floor(days / 3) * 3 + ((d - 1) % 3); if (store) store.set(days); },
  };
  // ---- the support series ----
  let sAct = null, f1FreeAbs = null;                                                // { key, e, race, startAbs, clock0, flagAbs, untilSet }
  const sBehind = {};
  function stepSupport(h, day, absT, dt) {
    if (!support) return;
    const e = supportAt(day, h), cross = e && e.day !== day;      // (a session from yesterday that runs on past midnight)
    const dayStart = cross ? days - 1 : days, key = e && `${dayStart}:${e.name}`;
    // a session over (or another one due): every car of it back in its garage, the track clear
    if (sAct && (!e || sAct.key !== key)) {
      const r = sAct.race;
      if (r.state !== 'idle') { const out = r.cars.filter((c) => !(c.gar && c.gar.mode === 'parked') && !c.gone).length; W.supportLog.push({ name: sAct.e.name, out, state: r.state, cars: r.cars.filter((c) => !(c.gar && c.gar.mode === 'parked') && !c.gone).map((c) => `${c.code} ${c.gar ? 'gar ' + c.gar.mode : c.inPit ? 'pit' : 'track'} s${Math.round(((c.dist % 9826) + 9826) % 9826)} v${c.v.toFixed(1)} fin${c.finished ? 1 : 0}`) }); if (r.podium) r.results.race = r.podium; r.parkAll(); r.state = 'idle'; r.session = 'none'; r.timer = 0; r.until = null; for (const c of r.cars) c.q = null; }
      sAct = null;
    }
    // start it once the F1 cars are all in and no other series is out
    const f1Clear = race.state === 'idle';
    if (!f1Clear) f1FreeAbs = null; else if (f1FreeAbs == null) f1FreeAbs = absT;
    if (e && !sAct && f1Clear) {
      const r = support[e.series]; if (!r) return;
      const startAbs = (dayStart + (e.from - 6) / 24) * cycle, toAbs = (dayStart + (e.to - 6) / 24) * cycle;
      const left = toAbs - absT;
      if (left > 120) {
        const wk = Math.floor(dayStart / 3); if (r._weekend !== wk) { r._weekend = wk; r.newWeekend(); }   // a new weekend: fresh cars
        if (e.session === 'race') r.startRaceDay({ laps: 99 });
        else if (e.session === 'quali') r.startQuali({ max: Math.max(60, left - 300), spread: left < 700 ? 1.5 : 3 });
        else r.startPractice(e.name, Math.max(90, left - 150));   // (the garages are on the back straight: the in-lap is short)
        r.session = e.name;
        // a race runs from its own start time if it is late in being caught (a reload in the night finds Le Mans under way);
        // a practice or qualifying from now
        sAct = { key, e, race: r, startAbs: e.session === 'race' ? Math.max(startAbs, f1FreeAbs ?? startAbs) : absT, clock0: r.clock, flagAbs: e.flag != null ? (dayStart + (e.flag - 6) / 24) * cycle : null, untilSet: false };
      }
    }
    W.support = sAct && sAct.race.state !== 'idle' ? { e: sAct.e, series: sAct.e.series, race: sAct.race } : null;
    if (!sAct) { for (const id in support) if (support[id].state === 'idle') support[id].step(dt); return; }
    const r = sAct.race;
    // the race's length: the leader takes the flag at about `flag` o'clock (time is up half a lap before)
    if (sAct.flagAbs != null && !sAct.untilSet && r.state === 'race') {
      const lap = 170 / (r.cars[0].k || 1);
      r.until = Math.max(lap, (sAct.flagAbs - sAct.startAbs) - (r.clock0 - sAct.clock0));   // (the flag falls at `flag` or up to a lap before)
      sAct.untilSet = true;
    }
    if (r.state !== 'idle') {
      const behind = (absT - sAct.startAbs) - (r.clock - sAct.clock0);
      sBehind.v = behind;
      if (behind > 2) { const want = Math.min(behind, 12); for (let t = 0; t < want && r.state !== 'idle'; t += 0.1) r.step(0.1); return; }
    }
    r.step(dt);
  }
  W.update = function (clockT, dt) {
    if (lastT != null && clockT < lastT - 0.5) { days++; if (store) store.set(days); }      // past 6 AM: the next day
    lastT = clockT;
    const h = W.hour = hourOf(clockT), day = W.day, absT = (days + (((clockT % 1) + 1) % 1)) * cycle;
    stepSupport(h, day, absT, dt);
    { const pw = pitWalkAt(day, h);
      W.pitWalk = pw ? { e: pw, open: race.state === 'idle' && !W.support && race.cars.every((c) => c.gone || (c.gar && c.gar.mode === 'parked')), lastCall: pw.warn != null && h >= pw.warn } : null; }
    const wk = Math.floor(days / 3);
    // a new weekend from Friday morning on: fresh cars (and each team's car for this weekend)
    if (day === 1 && wk !== weekendNo && race.state === 'idle') { weekendNo = wk; race.newWeekend(); }
    if (weekendNo < 0) weekendNo = wk;
    // the session the clock says it is, if it has not been run yet
    const e = sessionAt(day, h), key = e && `${days}:${e.session}`;
    if (e && race.state === 'idle' && (!active || active.key !== key)) {
      const startAbs = (days + (e.from - 6) / 24) * cycle;
      if (e.session === 'race') race.startRaceDay();
      else if (e.session === 'quali') race.startQuali();
      else race.startPractice(e.name, Math.max(90, (e.to - h) * hourSec - 380));   // (the flag falls a lap and an in-lap before the end, so every car is in by then)
      // a race is run from its own start time (so arriving at 2 PM you find it under way); other sessions from now
      active = { key, session: e.session, name: e.name, startAbs: e.session === 'race' ? startAbs : absT, clock0: race.clock };
    }
    // run the race on: at the clock's speed, or faster while it is behind the clock (up to 12 s of race a frame)
    if (active && race.state !== 'idle') {
      behind = (absT - active.startAbs) - (race.clock - active.clock0);
      if (behind > 2) {
        const want = Math.min(behind, 12);
        for (let t = 0; t < want && race.state !== 'idle'; t += 0.1) race.step(0.1);
        return;
      }
    } else behind = 0;
    race.step(dt);
  };
  return W;
}
