// npc.js — automatic trains: cruise the loop, stop at stations, keep spacing
import { clamp, wrap } from './util.js';
import { followCap } from './traffic.js';

const ACCEL = 0.45;

export class NpcController {
  // stops: array of { name, s } — station stop targets for the train FRONT
  constructor(train, stops, opts = {}) {
    this.train = train;
    this.stops = stops;
    this.cruise = opts.cruise ?? 14;
    this.dwellTime = opts.dwell ?? 22;
    this.state = 'run';
    this.dwellT = 0;
    this.stopIdx = this.pickNextStop();
  }

  pickNextStop() {
    // closest stop ahead of the train
    const L = this.train.track.L;
    const open = !!this.train.track.open;
    let bestIdx = 0, bestDist = Infinity;
    for (let i = 0; i < this.stops.length; i++) {
      const d = open
        ? this.stops[i].s - this.train.sFront
        : wrap(this.stops[i].s - this.train.sFront, L);
      if (d > 30 && d < bestDist) { bestDist = d; bestIdx = i; }
    }
    return bestIdx;
  }

  get nextStop() { return this.stops[this.stopIdx]; }

  update(dt, allTrains) {
    const train = this.train;
    const L = train.track.L;

    // No station stops on this table (e.g. an autopilot train transferred onto
    // a stationless branch): just cruise and keep clear of trains ahead until
    // we rejoin a line that has stops. Indexing this.stops[...] below would
    // otherwise throw every frame.
    if (!this.stops.length) {
      const target = Math.min(this.cruise, this.capAhead(allTrains));
      const a = clamp((target - train.v) * 0.6, -1.1, ACCEL);
      train.v = clamp(train.v + a * dt, 0, this.cruise);
      train.update(dt);
      return;
    }

    if (this.state === 'dwell') {
      this.dwellT -= dt;
      train.v = 0;
      if (this.dwellT <= 0) {
        this.state = 'run';
        this.leftS = train.sFront;
        this.stopIdx = (this.stopIdx + 1) % this.stops.length;
      }
      train.update(0.0001);
      return;
    }

    const stopS = this.stops[this.stopIdx].s;
    const open = !!train.track.open;
    let dist = open ? stopS - train.sFront : wrap(stopS - train.sFront, L);
    // On an open line the next listed stop can be behind you (you already
    // passed it, or the list wrapped). Don't stop forever — take the next
    // stop ahead, or just run on to the end of the line.
    if (open && dist < -6) {
      let bestI = -1, bestD = Infinity;
      for (let i = 0; i < this.stops.length; i++) {
        const d = this.stops[i].s - train.sFront;
        if (d > 30 && d < bestD) { bestD = d; bestI = i; }
      }
      if (bestI < 0) {
        const target = Math.min(this.cruise, this.capAhead(allTrains));
        const a = clamp((target - train.v) * 0.6, -1.1, ACCEL);
        train.v = clamp(train.v + a * dt, 0, this.cruise);
        train.update(dt);
        return;
      }
      this.stopIdx = bestI;
      dist = bestD;
    }
    // A one-stop train (the Vegas locals) used to snap right back onto the
    // platform. Let it roll clear before it can arrive again.
    // On an open line, "almost a full loop ahead" is NOT the station — that
    // check is only for a closed loop.
    const leaving = this.leftS != null && (open
      ? train.sFront - this.leftS
      : wrap(train.sFront - this.leftS, L)) < 80;
    const arrived = !leaving && (open
      ? dist < 1.4 && dist > -6
      : (dist < 1.4 || dist > L - 40));
    // A train with one stop on a loop is pulling away from the very stop it is aiming
    // for: that stop is a whole lap ahead, not zero metres (it used to sit there forever).
    if (leaving && !open && dist < 80) dist += L;
    if (arrived) {
      train.sFront = stopS;
      train.v = 0;
      this.state = 'dwell';
      this.dwellT = this.dwellTime;
      train.update(0.0001);
      return;
    }

    // braking curve into the station; creep the last metre so a train that had to
    // stop short behind another one still reaches the mark
    let target = Math.min(this.cruise, Math.max(0.6, Math.sqrt(2 * ACCEL * Math.max(0, dist - 2))));

    // keep distance from any train ahead (including the player's)
    target = Math.min(target, this.capAhead(allTrains));

    const a = clamp((target - train.v) * 0.6, -1.1, ACCEL);
    train.v = clamp(train.v + a * dt, 0, this.cruise);
    train.update(dt);
  }

  // The fastest this train may go because of what is ahead of it. main.js plugs in
  // NpcController.lookAhead (traffic.js), which sees through switches and joins;
  // without it (test pages) only trains on the same table count.
  capAhead(allTrains) {
    const train = this.train;
    if (NpcController.lookAhead) return followCap(NpcController.lookAhead(train));
    const L = train.track.L, open = !!train.track.open;
    let gap = Infinity, v = 0;
    for (const other of allTrains || []) {
      if (other === train || other.track !== train.track) continue;
      let lead = other.sFront - train.sFront;
      if (open) { if (lead < 0) continue; } else lead = wrap(lead, L);
      if (lead - other.length < gap) { gap = lead - other.length; v = other.v; }
    }
    return followCap({ gap, v, auto: false, hold: Infinity });
  }

  // true if stopped at a station (safe to board)
  get isBoardable() { return this.state === 'dwell' || Math.abs(this.train.v) < 0.5; }
}

NpcController.lookAhead = null;
