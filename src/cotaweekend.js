// cotaweekend.js — the COTA race weekend on the game's own clock. Pure (no drawing), tested in node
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
// sessions, in game hours. A lap of this COTA is 9.8 km and takes about 2 min 45 s of real time (about half a game
// hour), so a practice session is long enough for every car to do a run or two of four or five laps.
export const SCHEDULE = [
  { day: 1, session: 'fp1', name: 'Practice 1', from: 10, to: 12.5 },
  { day: 1, session: 'fp2', name: 'Practice 2', from: 14, to: 16.5 },
  { day: 2, session: 'fp3', name: 'Practice 3', from: 10, to: 12.5 },
  { day: 2, session: 'quali', name: 'Qualifying', from: 14, to: 17 },
  { day: 3, session: 'race', name: 'Grand Prix', from: 8.5, to: 20 },     // cars to the grid 8:30, lights out about 9:00,
  //                                                                         15 laps (about 150 km), chequered flag about 6 PM
];
// the drivers: at the hotel (breakfast 6:30 to 7:30), driven to the circuit, there all day, driven back
export const DRIVE = { depart: { 1: 7.5, 2: 7.5, 3: 7 }, trip: 0.5, leave: { 1: 17, 2: 17.5, 3: 19.5 } };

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

export function createWeekend(race, { cycle = 7680, store = null } = {}) {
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
    driversAt, sessionAt, schedule: SCHEDULE, fmtHour,
    // tests: jump to a weekend day (1..3)
    setDay(d) { days = Math.floor(days / 3) * 3 + ((d - 1) % 3); if (store) store.set(days); },
  };
  W.update = function (clockT, dt) {
    if (lastT != null && clockT < lastT - 0.5) { days++; if (store) store.set(days); }      // past 6 AM: the next day
    lastT = clockT;
    const h = W.hour = hourOf(clockT), day = W.day, absT = (days + (((clockT % 1) + 1) % 1)) * cycle;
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
