// dev/ds-stall-check.js — is the two-minute rule still alive? (run inside the game by dev/ds-watch.mjs: eval=dev/ds-stall-check.js)
//
// The owner's rule: a train that stands still on the line for two minutes moves on. This sets up the three cases
// and runs the game 200 simulated seconds:
//   1. a train the player spawned (the roster's "Durango & Silverton"), left on the westbound main with no driver:
//      it must be given a driver and go (a train you spawned is never deleted);
//   2. one of the railroad's own timetable trains, held still on its line: it must be set down again somewhere clear;
//   3. the Durango & Silverton's own trains, standing in the yard all that time: they must be left alone.
(() => {
  const T = window.TCNM, W = window.DSW, out = {};
  const pp = T.player.group.position, wb = T.tableWB, L = wb.L;
  const gapTo = (a, b) => { const d = Math.abs(a - b) % L; return Math.min(d, L - d); };
  const v3 = pp.clone();

  // 1. a spawned train with no driver, on a clear stretch of the main line, away from the player
  const def = T.ROSTER.find((d) => d.id === 'durango');
  let s1 = null;
  for (let k = 1; k < 60 && s1 == null; k++) {
    const s = (L * k) / 60; wb.posAt(s, v3);
    if (Math.hypot(v3.x - pp.x, v3.z - pp.z) < 900) continue;
    if (T.trains.every((e) => e.train.table !== wb || gapTo(e.train.sFront, s) > 500)) s1 = s;
  }
  const mine = T.placeConsist(def.name, T.makeTaggedCars(def), def, wb, s1);
  out.spawned = { name: def.name, cars: mine.train.cars.length, at: Math.round(s1) };

  // 2. one of the railroad's own trains, running on its line, far from the player: its driver is made to do nothing
  const own = T.trains.find((e) => e.permanent && e.controller && !e.dsAi && !e.mpRemote && Math.abs(e.train.v) > 3
    && T.serviceTables.has(e.train.table) && Math.hypot(e.train.cars[0].group.position.x - pp.x, e.train.cars[0].group.position.z - pp.z) > 900);
  const keep = own && own.controller.update;
  if (own) { own.controller.update = function () { own.train.v = 0; }; own.train.v = 0; }
  out.own = own ? { name: own.train.name, at: Math.round(own.train.sFront) } : 'no timetable train found to hold';
  const moved0 = T.stalledMoved, ds0 = T.trains.filter((e) => e.dsAi).length;
  const dsStill = T.trains.filter((e) => e.dsAi).map((e) => ({ e, s: e.train.sFront, v: e.train.v }));

  W.advance(200, 0.1, 280000);

  out.spawned.after = { stillOnTheList: T.trains.includes(mine), hasDriver: !!mine.controller, movedMetres: Math.round(gapTo(mine.train.sFront, s1)), speed: Math.round(mine.train.v * 10) / 10 };
  if (own) {
    out.own.after = { stillOnTheList: T.trains.includes(own), setDownAt: Math.round(own.train.sFront), movedMetres: Math.round(Math.abs(own.train.sFront - out.own.at)), stalledMoved: T.stalledMoved - moved0 };
    own.controller.update = keep;
  }
  out.ds = { trainsBefore: ds0, trainsAfter: T.trains.filter((e) => e.dsAi).length, stoodStillAndUntouched: dsStill.filter((d) => d.v === 0 && d.e.train.v === 0 && d.e.train.sFront === d.s && T.trains.includes(d.e)).length, stoodStill: dsStill.filter((d) => d.v === 0 && d.e.train.v === 0).length,
    stallClockNeverRan: T.trains.filter((e) => e.dsAi).every((e) => !e.stillFor && !e.nudged) };
  T.removeTrain(mine, { silent: true });
  return out;
})();
