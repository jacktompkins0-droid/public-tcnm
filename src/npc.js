// npc.js — automatic trains: cruise the loop, stop at stations, keep spacing
import { clamp, wrap } from './util.js';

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
    let bestIdx = 0, bestDist = Infinity;
    for (let i = 0; i < this.stops.length; i++) {
      const d = wrap(this.stops[i].s - this.train.sFront, L);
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
      let target = this.cruise;
      for (const other of allTrains) {
        if (other === train) continue;
        const gap = wrap(other.sRear - train.sFront, L);
        if (gap < 220) {
          target = Math.min(target, Math.sqrt(2 * ACCEL * Math.max(0, gap - 30)));
          if (gap < 32) target = 0;
        }
      }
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
    const dist = wrap(stopS - train.sFront, L);
    // A one-stop train (the Vegas locals) used to snap right back onto the
    // platform. Let it roll clear before it can arrive again.
    const leaving = this.leftS != null && wrap(train.sFront - this.leftS, L) < 80;
    if (!leaving && (dist < 1.4 || dist > L - 40)) {
      train.sFront = stopS;
      train.v = 0;
      this.state = 'dwell';
      this.dwellT = this.dwellTime;
      train.update(0.0001);
      return;
    }

    // braking curve into the station
    let target = Math.min(this.cruise, Math.sqrt(2 * ACCEL * Math.max(0, dist - 2)));

    // keep distance from any train ahead (including the player's)
    for (const other of allTrains) {
      if (other === train) continue;
      const gap = wrap(other.sRear - train.sFront, L);
      if (gap < 220) {
        target = Math.min(target, Math.sqrt(2 * ACCEL * Math.max(0, gap - 30)) , Math.abs(other.v) + Math.sqrt(2 * ACCEL * Math.max(0, gap - 30)));
        if (gap < 32) target = 0;
      }
    }

    const a = clamp((target - train.v) * 0.6, -1.1, ACCEL);
    train.v = clamp(train.v + a * dt, 0, this.cruise);
    train.update(dt);
  }

  // true if stopped at a station (safe to board)
  get isBoardable() { return this.state === 'dwell' || Math.abs(this.train.v) < 0.5; }
}
