// amazonvans.js — the River Shop vans out on the roads (the owner, 10 Dec 2026: "make the River Shop vans actually drive to drop
// everything off"). When a parcel goes out for delivery, an River Shop van backs out of its bay at the delivery station (DAU1
// Austin, DSA1 San Antonio), drives out of the gate and along the real roads (amazonroads.js), keeping right, to the
// address: your Four Seasons Mail Room, the home you picked in "Deliver to", or a townsperson's house or shop. It stops at
// the kerb, the courier takes the parcel in (amazon.js, homedelivery.js, amazonnpc.js do that part, as before, but with
// this van standing there), and the van drives back to its bay. The station's parked fleet (amazonsites.js) is one van
// short while it is out.
//
// Where a van is comes from the order's own clock (amazonrules.js steps: out .. delivered, then the stop, then the same
// time back), so time-warp and a saved game put it where it should be. Nothing is saved here.
//
// Cost: the way is only planned for a van near you (or its station or its address); every other van is math (a straight
// line, for the phone map). At most POOL van models are made, once, and lent to the nearest vans in sight. Nothing is
// made while driving: the way, its heights and its timing are worked out once, when it is planned.
//
//   const vans = createAmazonVans({ scene, rules, now, homeDelivery, fourSeasons: FS })
//   vans.update(dt, px, pz)   vans.out(stationId) -> vans away from it now   vans.dots() -> [{ x, z, yaw, mine }] (phone map)
//   vans.count -> how many are out
//   vans.at(key) -> 'stand' | 'gone' | null    is the van for that parcel standing at the door, been and gone, or unknown
//   vans.stopOf(key) -> the npc stop the van uses (amazonnpc.js planStop shape) or null    vans.state()
//   keys: your parcels 'A0001:0' (order id : parcel), the townspeople's npcKey(p) (amazonrules.js)
import * as THREE from 'three';
import { meshHeightAt, railsNear } from './world.js';
import { overY } from './roads.js';
import { buildAmazonVan } from './gfx/amazonvan.js';
import { STATIONS, AMAZON_SITES, npcKey } from './amazonrules.js';
import { planWay, drivePath, sampleDrive, yardBays, bayOrder, vansHomeAt, yardWay } from './amazonroads.js';
import { addresses } from './addresses.js';
import { planStop } from './amazonnpc.js';
import { softenJumps } from './roadleg.js';
import { CYCLE } from './weather.js';

const HOUR = CYCLE / 24;                 // real seconds in a game hour
const POOL = 6, VIEW = 520, NEAR = 1700; // van models at most; m: drawn nearer than this; ways planned for vans this near you
const DWELL = 0.1;                       // game hours a van stands at a door (the courier's walk there and back)
const VMAX = 15;                         // m/s: the most a van does where you can see it (it makes up time on the jumps)
const STEP = 4;                          // m between the heights kept along a way
const APPROACH = 24;                     // m along the kerb a van drives in to its stop, and on from it

export function createAmazonVans({ scene, rules, now = () => 0, homeDelivery = () => null, fourSeasons = null } = {}) {
  const root = new THREE.Group(); root.name = 'amazon-vans-on-the-road'; scene.add(root);
  const trips = new Map();               // key -> trip
  let live = [];                         // the trips out now (remade every second)
  const pool = [];                       // { van, trip }
  const orders = {}; for (const id of Object.keys(STATIONS)) orders[id] = { bays: yardBays(AMAZON_SITES[id]), order: bayOrder(AMAZON_SITES[id]) };
  let byAddr = new Map(), known = 0;
  const addr = (id) => { const L = addresses(); if (L.length !== known) { byAddr = new Map(L.map((a) => [a.id, a])); known = L.length; } return byAddr.get(id); };
  let planned = 0, failed = 0, planMs = 0;

  // ---- where a van goes: the kerb in front of the door, the way it faces there, and the courier's time at the door
  // { x, z (the stop), fx, fz, inn: planWay target, on: planWay start for the way back, dwell, npcStop }
  function stopAt(x, z, fx, fz, dwell, extra = {}) {
    return { x, z, fx, fz, dwell, inn: { x: x - fx * APPROACH, z: z - fz * APPROACH, f: [fx, fz], exact: [[x, z]] },
      on: { x: x + fx * APPROACH, z: z + fz * APPROACH, f: [fx, fz], exact: [[x, z]] }, ...extra };
  }
  function destOf(t, px, pz) {
    if (t.npc) {
      const a = addr(t.npc.a); if (!a || !a.door) return null;
      // the clear spot at the kerb (amazonnpc.js planStop) is looked for only near you: it tests every blocker round the
      // door, which is too slow to do for a town far away (and its blockers may not be built yet). Elsewhere the van stops
      // at the kerb straight out from the door, on the side that leaves the door on its right.
      const near = Math.hypot(a.door[0] - px, a.door[1] - pz) < 450;
      const s = near ? planStop(a) : a.out ? kerbStop(a) : null;
      if (s) return stopAt(s.x, s.z, s.fx, s.fz, DWELL, { npcStop: s });
      // no clear spot at the kerb: the van stops in the street nearest the door (the box is left on the step)
      const ox = a.out ? a.out[0] : 0, oz = a.out ? a.out[1] : 1;
      return stopAt(a.door[0] + ox * 7, a.door[1] + oz * 7, -oz, ox, DWELL);
    }
    if (t.home === 'fourseasons') {
      if (!fourSeasons) return null;
      return stopAt(fourSeasons.x + 3, fourSeasons.z, 1, 0, DWELL);                  // (amazon.js: the kerb in front of the hotel)
    }
    const HD = homeDelivery(), h = HD && HD.home ? HD.home(t.home) : null;
    if (!h || !h.van) return null;                                                   // (a home the van does not drive to)
    const fx = Math.sin(h.van.yaw), fz = Math.cos(h.van.yaw), secs = HD.runTime ? HD.runTime(t.home) : 60;
    return stopAt(h.van.x, h.van.z, fx, fz, Math.max(DWELL, (secs + 6) / HOUR));
  }
  function kerbStop(a) {
    const [dx, dz] = a.door, l = Math.hypot(a.out[0], a.out[1]) || 1, ox = a.out[0] / l, oz = a.out[1] / l, x = dx + ox * 6, z = dz + oz * 6;
    return { x, z, fx: -oz, fz: ox, inOk: true, outOk: true, walk: [[x - ox * 1.7, z - oz * 1.7], [dx, dz]] };
  }
  // where the trip's van is at its far end, before the way is planned (for the phone map and "is it near you")
  function endOf(t) {
    if (t.npc) return [t.npc.x, t.npc.z];
    if (t.home === 'fourseasons') return fourSeasons ? [fourSeasons.x, fourSeasons.z] : null;
    const HD = homeDelivery(), h = HD && HD.home ? HD.home(t.home) : null;
    return h ? (h.van ? [h.van.x, h.van.z] : [h.door[0], h.door[1]]) : null;
  }

  // ---- the trips: your parcels and the townspeople's, from the order clock
  function trip(key, sid, steps, extra) {
    let t = trips.get(key);
    if (!t) {
      t = { key, sid, out: steps.out, arr: steps.delivered, leave: steps.delivered + DWELL, back: 0, stop: null, P: null, Q: null,
        x: 0, z: 0, yaw: 0, y: 0, pitch: 0, hide: true, mesh: -1, d2: Infinity, end: null, tried: false, ...extra };
      t.back = t.leave + (t.arr - t.out);
      t.end = endOf(t);
      trips.set(key, t);
    }
    return t;
  }
  function gather(T) {
    const keep = new Set();
    for (const o of rules.orders()) o.parcels.forEach((p, i) => {
      const s = p.steps; if (T < s.out || T > s.delivered + 3) return;                // (3 h: room for the way back)
      const t = trip(o.id + ':' + i, o.to.station, s, { home: o.to.home, mine: true }); keep.add(t.key);
    });
    for (const p of rules.npc()) {
      const s = p.steps; if (T < s.out || T > s.delivered + 3) continue;
      const t = trip(npcKey(p), p.station, s, { npc: p, mine: false }); keep.add(t.key);
    }
    for (const [k, t] of trips) if (!keep.has(k) || T >= t.back) { if (t.mesh >= 0) free(t); if (!keep.has(k) || T >= t.back + 1) trips.delete(k); }
    live = [...trips.values()].filter((t) => T >= t.out && T < t.back && STATIONS[t.sid]);
  }
  // the bay a van leaves from: the one the fleet stops showing when it goes (the fleet hides its bays from the end of its
  // order, so the n-th van out at that moment takes the n-th bay from the end)
  function bayFor(t) {
    const O = orders[t.sid], S = AMAZON_SITES[t.sid], h = ((t.out % 24) + 24) % 24;
    let n = 0; for (const u of trips.values()) if (u.sid === t.sid && u.out <= t.out && u.back > t.out && (u.out < t.out || u.key <= t.key)) n++;
    const home = vansHomeAt(h, O.bays.length, S.seed);
    return O.bays[O.order[Math.min(O.order.length - 1, Math.max(0, home - n))]];
  }

  // ---- planning a way: the roads, the van's line, its heights, its timing
  function heightsOf(P) {
    const n = Math.max(2, Math.ceil(P.L / STEP) + 1), H = new Float32Array(n), o = {};
    for (let i = 0; i < n; i++) {
      sampleDrive(P, i * STEP, o);
      if (o.hide) { H[i] = NaN; continue; }
      let y = overY(o.x, o.z); if (y == null) y = meshHeightAt(o.x, o.z);
      for (const r of railsNear(o.x, o.z, 3)) if (Math.abs(r.y - y) < 1.2) y = Math.max(y, r.y);    // (over a level crossing)
      H[i] = y;
    }
    // a road climbs to the rails gently: no step steeper than 1 in 8 up to a crossing
    const k = STEP / 8;
    for (let i = 1; i < n; i++) if (H[i - 1] - k > H[i]) H[i] = H[i - 1] - k;
    for (let i = n - 2; i >= 0; i--) if (H[i + 1] - k > H[i]) H[i] = H[i + 1] - k;
    return H;
  }
  // how far along the line a van is at each vertex in time: seconds for each stretch (slower where it is seen)
  function timesOf(P, secs) {
    let Lv = 0, Lh = 0; for (let i = 0; i < P.n - 1; i++) { const l = P.s[i + 1] - P.s[i]; if (P.hide[i]) Lh += l; else Lv += l; }
    let vv = P.L / Math.max(1, secs), vh = vv;
    if (vv > VMAX && Lh > 0) { vv = Math.max(VMAX, Lv / (0.85 * secs)); vh = Lh / Math.max(1, secs - Lv / vv); }
    const tc = new Float64Array(P.n);
    for (let i = 1; i < P.n; i++) tc[i] = tc[i - 1] + (P.s[i] - P.s[i - 1]) / (P.hide[i - 1] ? vh : vv);
    return tc;
  }
  function plan(t, px, pz) {
    t.tried = true;
    const S = AMAZON_SITES[t.sid]; if (!S || !S.lot) return;
    const stop = destOf(t, px, pz); if (!stop) { failed++; return; }
    const bay = bayFor(t);
    // (softenJumps, roadleg.js: where the roads do not reach, the van drives on out of sight down the road's line before it
    //  is hidden, and comes back into sight far down the kerb line it is going to, not right by the door)
    const P = softenJumps(drivePath(planWay(yardWay(S, bay), stop.inn))), Q = softenJumps(drivePath(planWay(stop.on, yardWay(S, bay, true))));
    t.stop = stop; t.leave = t.arr + stop.dwell; t.back = t.leave + (t.arr - t.out);
    t.P = P; t.PH = heightsOf(P); t.Pt = timesOf(P, (t.arr - t.out) * HOUR);
    t.Q = Q; t.QH = heightsOf(Q); t.Qt = timesOf(Q, (t.back - t.leave) * HOUR);
    planned++;
  }

  // ---- where a van is at time T
  const _o = { x: 0, z: 0, yaw: 0, hide: false, i: 0 };
  // u (0..1 of the time) -> 0..1 of the way, starting and stopping gently (6 s each end)
  function prog(u, secs) {
    const a = Math.min(0.25, 6 / Math.max(1, secs)); u = Math.min(1, Math.max(0, u));
    if (u < a) return u * u / (2 * a * (1 - a));
    if (u > 1 - a) return 1 - (1 - u) * (1 - u) / (2 * a * (1 - a));
    return (u - a / 2) / (1 - a);
  }
  function along(P, tc, k) {                                // the distance along P at k (0..1) of its time
    const tt = k * tc[P.n - 1]; let lo = 0, hi = P.n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tc[m] <= tt) lo = m; else hi = m; }
    const seg = tc[lo + 1] - tc[lo];
    return P.s[lo] + (seg > 0 ? (tt - tc[lo]) / seg : 0) * (P.s[lo + 1] - P.s[lo]);
  }
  const hAt = (H, d) => { const f = d / STEP, i = Math.min(H.length - 2, Math.max(0, Math.floor(f))), k = Math.min(1, Math.max(0, f - i)); return H[i] + (H[i + 1] - H[i]) * k; };
  function place(t, T) {
    let P, H, d, stand = false;
    if (T < t.arr) { const secs = (t.arr - t.out) * HOUR; P = t.P; H = t.PH; d = along(P, t.Pt, prog((T - t.out) / (t.arr - t.out), secs)); }
    else if (T < t.leave) { P = t.P; H = t.PH; d = P.L; stand = true; }
    else { const secs = (t.back - t.leave) * HOUR; P = t.Q; H = t.QH; d = along(P, t.Qt, prog((T - t.leave) / (t.back - t.leave), secs)); }
    sampleDrive(P, d, _o);
    if (stand && t.stop) { t.x = t.stop.x; t.z = t.stop.z; t.yaw = Math.atan2(t.stop.fx, t.stop.fz); }
    else { t.x = _o.x; t.z = _o.z; t.yaw = _o.yaw; }
    t.hide = _o.hide;
    const y = hAt(H, d);
    if (y !== y) { t.hide = true; return; }                  // (NaN: on a jump)
    const ya = hAt(H, Math.max(0, d - 2.6)), yb = hAt(H, Math.min(P.L, d + 2.6));
    t.y = y; t.pitch = ya === ya && yb === yb ? Math.atan2(yb - ya, 5.2) * (P.rev[_o.i] ? -1 : 1) : 0;
    t.d = d; t.moving = !stand && T < t.back;
  }
  // a van not planned: on the straight line, out and back (the phone map only)
  function rough(t, T) {
    const St = STATIONS[t.sid], e = t.end || [St.x, St.z];
    const k = T < t.arr ? (T - t.out) / (t.arr - t.out) : T < t.leave ? 1 : 1 - (T - t.leave) / (t.back - t.leave);
    t.x = St.x + (e[0] - St.x) * k; t.z = St.z + (e[1] - St.z) * k; t.yaw = Math.atan2(e[0] - St.x, e[1] - St.z) + (T >= t.leave ? Math.PI : 0); t.hide = true;
  }

  // ---- the van models: made once, lent to the nearest vans in sight
  function free(t) { const s = pool[t.mesh]; if (s) { s.trip = null; s.van.visible = false; } t.mesh = -1; }
  function lend(t) {
    let i = -1; for (let k = 0; k < pool.length; k++) if (!pool[k].trip) { i = k; break; }
    if (i < 0) { if (pool.length >= POOL) return; const van = buildAmazonVan({ fixed: false }); van.name = 'amazon-van-driving'; van.rotation.order = 'YXZ'; root.add(van); pool.push({ van, trip: null }); i = pool.length - 1; }
    pool[i].trip = t; pool[i].van.visible = true; t.mesh = i;
  }

  let tick = 0, lastT = null;
  function update(dt, px = 0, pz = 0) {
    const T = now();
    if ((tick -= dt) <= 0 || lastT == null || Math.abs(T - lastT) > 0.05) {
      tick = 1; gather(T);
      // plan the ways of the vans near you (a few a second)
      let n = 0;
      for (const t of live) {
        if (t.tried || n >= 2) continue;
        const St = STATIONS[t.sid], e = t.end;
        const near = Math.hypot(St.x - px, St.z - pz) < NEAR || (e && Math.hypot(e[0] - px, e[1] - pz) < NEAR) || (e && segDist(px, pz, St.x, St.z, e[0], e[1]) < NEAR * 0.6);
        if (near) { const t0 = performance.now(); try { plan(t, px, pz); } catch (e) { failed++; t.P = null; } planMs = Math.max(planMs, performance.now() - t0); n++; }
      }
    }
    lastT = T;
    // where each planned van is, and how far from you
    const V2 = VIEW * VIEW;
    for (let i = 0; i < live.length; i++) {
      const t = live[i];
      if (!t.P) { t.d2 = Infinity; if (t.mesh >= 0) free(t); continue; }
      place(t, T);
      t.d2 = t.hide ? Infinity : (t.x - px) * (t.x - px) + (t.z - pz) * (t.z - pz);
      if (t.mesh >= 0 && t.d2 > V2 * 1.1) free(t);
    }
    // lend the free models to the nearest vans that have none
    for (let k = 0; k < POOL; k++) {
      let best = null;
      for (let i = 0; i < live.length; i++) { const t = live[i]; if (t.mesh < 0 && t.d2 < V2 && (!best || t.d2 < best.d2)) best = t; }
      if (!best) break;
      let spare = pool.length < POOL; for (let j = 0; j < pool.length; j++) if (!pool[j].trip) spare = true;
      if (!spare) {
        // all lent: take one back from a van further away
        let far = null; for (let j = 0; j < pool.length; j++) if (!far || pool[j].trip.d2 > far.trip.d2) far = pool[j];
        if (far.trip.d2 <= best.d2) break;
        free(far.trip);
      }
      lend(best);
    }
    for (let j = 0; j < pool.length; j++) {
      const s = pool[j], t = s.trip; if (!t) continue;
      if (!trips.has(t.key) || t.hide) { free(t); continue; }
      s.van.position.set(t.x, t.y + 0.02, t.z); s.van.rotation.set(-t.pitch, t.yaw, 0);
      const w = s.van.userData.wheels;
      if (w && t.moving && t.lastD != null) { const sp = t.d - t.lastD; for (let i = 0; i < w.length; i++) w[i].rotation.x += sp / 0.36; }
      t.lastD = t.d;
    }
  }
  const segDist = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, k = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / l2)); return Math.hypot(ax + dx * k - px, az + dz * k - pz); };

  // ---- what the others ask
  function out(sid) { const T = now(); let n = 0; for (const t of live) if (t.sid === sid && T >= t.out && T < t.back) n++; return n; }
  function dots() {
    const T = now(), list = [];
    for (const t of live) { if (t.P) place(t, T); else rough(t, T); list.push({ x: t.x, z: t.z, yaw: t.yaw, mine: !!t.mine, station: t.sid }); }
    return list;
  }
  function at(key) {
    const t = trips.get(key), T = now();
    if (!t || !t.P) return null;
    return T >= t.arr && T < t.leave ? 'stand' : T >= t.leave ? 'gone' : null;
  }
  const stopOf = (key) => { const t = trips.get(key); return t && t.stop ? t.stop.npcStop || null : null; };
  function state() {
    const T = now();
    return { T, out: live.length, planned, failed, planMs: +planMs.toFixed(1), models: pool.length, shown: pool.filter((s) => s.trip).length,
      byStation: Object.fromEntries(Object.keys(STATIONS).map((id) => [id, out(id)])),
      vans: live.map((t) => ({ key: t.key, mine: !!t.mine, station: t.sid, planned: !!t.P, way: t.P ? Math.round(t.P.L) : null, x: +t.x.toFixed(1), z: +t.z.toFixed(1), y: +t.y.toFixed(2), hide: t.hide, shown: t.mesh >= 0,
        phase: T < t.arr ? 'out' : T < t.leave ? 'stop' : 'back', out: t.out, arr: t.arr, leave: t.leave, back: t.back })) };
  }
  return { update, out, dots, at, stopOf, state, trips, get count() { return live.length; }, plan: (key) => { const t = trips.get(key); if (t) plan(t, 1e9, 1e9); return t || null; } };
}
