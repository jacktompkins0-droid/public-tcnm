// tickets.js — airline tickets for the big airports: a real timetable, boarding passes, connecting flights.
//
//   The phone (phone.js) books from timetable() / connections(). A ticket is a boarding pass for one flight
//   (one leg); a connecting trip is two tickets with the same `trip`. Booking never moves you.
//   Rules the game enforces with it (main.js):
//     • BAG DROP and SECURITY want a ticket that leaves from this airport (you "show your phone").
//     • A gate only lets you board the aeroplane your ticket is for. No ticket, no boarding.
//     • The aeroplane for a ticket is picked and held at its gate ahead of time (assign()); if you are not
//       aboard by departure it leaves without you and the ticket is gone (and the rest of that trip with it).
//     • First Class: the Upgrade button (phone or ticket desk) costs UPGRADE_PRICE coins for the whole trip and gives a
//       seat in the front cabin (t.cls 'first', t.seat '1A'..'2D'); planecabin.js seats you there.
//     • Landing on the first leg of a connection keeps you airside (no second security) and the second leg
//       waits at least 15 game minutes for you.
//
// Time is GAME time (weather.js: a 24-hour day lasts 128 real minutes, so a game hour is 5 min 20 s).
// nowAbs() counts game minutes since the session started, so a ticket survives midnight.
// `clock` must be the clock that always runs (weather's clockT), not the sky's hour: with the sky held at Day,
// Sunset or Night (the Sky button) the sky's hour stands still, and boarding would never open. While the sky is
// held (`held()` true) the clock on the screen stands still too, so times are given as "in 12 min", not "3:40 PM".
// A sleep pod wakes you when boarding opens (napFor), instead of sleeping through your flight.
// Tickets are not saved: closing the game drops them (a checked suitcase is handed back at bag drop).
//
// Routes: every pair of the five big airports, except the two mountain regionals (Aspen and Telluride) which,
// like the real ones, have no flight to each other; plus Austin–New York. So "Aspen to Telluride" and
// "anywhere but Austin to New York" are connecting trips, through one of the hubs.

const MOUNTAIN = new Set(['hub_aspen', 'hub_telluride']);
const EVERY = 40;            // each route leaves every 40 game minutes
const BOARD_OPEN = 25;       // boarding opens this many game minutes before departure
const HOLD_AHEAD = 30;       // the aeroplane is picked and held at the gate from this far ahead
const MIN_CONNECT = 25;      // game minutes to walk between gates
const LATE_PLANE = 8;        // an aeroplane that reaches the gate late still gives you this long to board
const DELAY = 10;            // no aeroplane at the gate at departure time: the flight is put back by this much
const MAX_TICKETS = 4;
export const UPGRADE_PRICE = 30;   // coins: the Upgrade button on a booking puts the whole trip in First Class (the seats at the front)
const AIRPORT_CODE = { hub_houston: 'GLS', hub_austin: 'AUS', hub_sa: 'SAT', hub_telluride: 'TEX', hub_aspen: 'ASE', ny: 'NYC' };
const CODE = { tcnm: 'TC', jack: 'JK', lonestar: 'LS', sunliner: 'SN', silver: 'SV', bluebird: 'BB', cactus: 'CJ', mesa: 'MW', gulf: 'GS', rio: 'RG', peak: 'PX' };

// `fits(f, hubId)`: can aeroplane f use the gates at that airport? (Galveston takes the wide types at only two of
// its twenty gates. A wide jet sent there with you aboard found both taken and flew to another city instead, so a
// ticket to Galveston is only ever given an aeroplane that fits there.)
export function createTickets({ airliners, hubs, hubIds, nyPos, clock, held = () => false, fits = () => true, toast }) {
  if (!window.__tcnm_bookedFlights) window.__tcnm_bookedFlights = [];
  const tickets = () => window.__tcnm_bookedFlights;
  let abs = 0, lastT = null, acc = 0, tripN = 0;
  let inTrip = null;           // the trip whose aeroplane you are aboard now (its later legs wait for you)

  const ids = [...hubIds, 'ny'];
  const city = (id) => (id === 'ny' ? 'NEW YORK' : (hubs[id] && hubs[id].city) || id);
  const pos = (id) => (id === 'ny' ? nyPos() : hubs[id] ? { x: hubs[id].x, z: hubs[id].z } : { x: 0, z: 0 });
  const hasRoute = (a, b) => {
    if (a === b) return false;
    if (a === 'ny' || b === 'ny') return a === 'hub_austin' || b === 'hub_austin';
    return !(MOUNTAIN.has(a) && MOUNTAIN.has(b));
  };
  // game minutes from pushback to the gate at the other end. Timed in the game (5 Dec 2026): Galveston to San Antonio
  // (2.1 km) 322 real s, Galveston to Telluride (10.4 km) 369 s: about 300 s of taxi, climb-out and approach plus 1 s per 120 m.
  const flightMin = (a, b) => { const p = pos(a), q = pos(b); return Math.round((300 + Math.hypot(p.x - q.x, p.z - q.z) / 120) / 320 * 60); };

  function nowAbs() { return abs; }
  const mins = (m) => { const d = Math.max(0, Math.round(m - abs)); return d <= 0 ? 'now' : d < 60 ? `in ${d} min` : `in ${Math.floor(d / 60)} h ${d % 60} min`; };
  // the clock reading at an absolute game minute ("3:40 PM"); "in 12 min" while the sky (and the clock on screen) is held
  function fmt(m) {
    if (held()) return mins(m);
    const t = clock();
    const dayMin = (6 * 60 + (((t % 1) + 1) % 1) * 1440 + (m - abs)) % 1440;
    const mm = ((Math.round(dayMin) % 1440) + 1440) % 1440;
    let h = Math.floor(mm / 60); const ap = h >= 12 ? 'PM' : 'AM'; h %= 12; if (h === 0) h = 12;
    return `${h}:${String(mm % 60).padStart(2, '0')} ${ap}`;
  }
  // for a sentence: "at 3:40 PM" or "in 12 min"
  const at = (m) => (held() ? mins(m) : 'at ' + fmt(m));

  // the planes that "work" a route: gate jets based at the origin (NY routes: the NY shuttles)
  function routePlanes(a, b) {
    if (b === 'ny') return airliners.filter((f) => f.role === 'ny_to');
    if (a === 'ny') return airliners.filter((f) => f.role === 'ny_from');
    return airliners.filter((f) => f.role === 'gate' && f.homeId === a);
  }
  const airlineOf = (f) => (f && f.plane.userData.airline) || 'tcnm';
  const airlineName = (f) => (f && f.plane.userData.airlineName) || 'TCNM Airways';
  function gateLabel(fromId, g) {
    if (fromId === 'ny') return 'NY';
    const A = hubs[fromId]; const d = A && A.gateDoors && A.gateDoors.find((x) => x.gate === g);
    return d ? (d.label || String(g + 1)) : String((g | 0) + 1);
  }

  // one departure of route a→b at absolute minute dep
  function makeRow(a, b, dep) {
    const ri = ids.indexOf(a) * 8 + ids.indexOf(b);
    const slot = Math.round(dep / EVERY);
    let planes = routePlanes(a, b);
    const fit = planes.filter((x) => fits(x, b)); if (fit.length) planes = fit;
    const f = planes.length ? planes[slot % planes.length] : null;
    if (f && f.homeGate == null && f.atId === f.homeId && f.gateIdx != null) f.homeGate = f.gateIdx;
    const g = f ? (f.homeGate ?? f.gateIdx ?? 0) : 0;
    const air = airlineOf(f);
    const no = `${CODE[air] || 'TC'} ${100 + ri * 10 + (slot % 10)}`;
    return {
      id: `${a}>${b}@${dep}`, no, airline: air, airlineName: airlineName(f), plan: f,
      fromId: a, toId: b, from: city(a), to: city(b), fromCode: AIRPORT_CODE[a] || city(a).slice(0, 3), toCode: AIRPORT_CODE[b] || city(b).slice(0, 3),
      depAbs: dep, arrAbs: dep + flightMin(a, b), gateIdx: g, gate: gateLabel(a, g),
    };
  }
  function departures(a, b, t0, t1) {
    if (!hasRoute(a, b)) return [];
    const off = (ids.indexOf(a) * 13 + ids.indexOf(b) * 7) % EVERY;
    const out = [];
    let d = Math.ceil((t0 - off) / EVERY) * EVERY + off;
    for (; d <= t1; d += EVERY) out.push(makeRow(a, b, d));
    return out;
  }
  // every flight leaving in the next `horizon` game minutes (optionally only from / to somewhere)
  function timetable({ fromId = null, toId = null, airline = null, horizon = 60 } = {}) {
    const rows = [];
    for (const a of ids) for (const b of ids) {
      if ((fromId && a !== fromId) || (toId && b !== toId)) continue;
      rows.push(...departures(a, b, abs + 2, abs + horizon));
    }
    return rows.filter((r) => !airline || r.airline === airline).sort((p, q) => p.depAbs - q.depAbs);
  }
  // one-stop trips a→b, the first leg leaving within the hour; best (earliest arrival) first
  function connections(a, b) {
    const out = [];
    for (const x of ids) {
      if (x === a || x === b || !hasRoute(a, x) || !hasRoute(x, b)) continue;
      const leg1 = departures(a, x, abs + 2, abs + 60)[0];
      if (!leg1) continue;
      const leg2 = departures(x, b, leg1.arrAbs + MIN_CONNECT, leg1.arrAbs + MIN_CONNECT + EVERY)[0];
      if (leg2) out.push({ via: x, viaCity: city(x), legs: [leg1, leg2], depAbs: leg1.depAbs, arrAbs: leg2.arrAbs });
    }
    return out.sort((p, q) => p.arrAbs - q.arrAbs);
  }

  const strip = (r, extra) => { const { plan, ...rest } = r; return { ...rest, plane: null, boarded: false, ...extra }; };
  // a First Class seat for ticket number `no`: row 1 or 2, seat A to D (every walk-in cabin has at least four seats a row,
  // so the seat is there whatever aeroplane the flight gets; buildCabin keeps it empty for you)
  function firstSeat(no) {
    const h = [...String(no)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 17);
    return `${1 + (h % 2)}${'ABCD'[(h >>> 3) % 4]}`;
  }
  const makeFirst = (t) => { t.cls = 'first'; t.seat = firstSeat(t.no); };
  // why a booking cannot be made (null if it can): checked before an upgrade is paid for
  function whyNot(rowOrLegs) {
    const legs = Array.isArray(rowOrLegs) ? rowOrLegs : [rowOrLegs], T = tickets();
    if (T.length + legs.length > MAX_TICKETS) return `🎫 You can hold ${MAX_TICKETS} tickets at once. Cancel one in My Flights first.`;
    if (legs.some((r) => T.some((t) => t.id === r.id))) return '🎫 You already have that flight.';
    return null;
  }
  // book(row | legs, { first }) — first: true books the whole trip in First Class (the caller has taken the payment)
  function book(rowOrLegs, opt = {}) {
    const legs = Array.isArray(rowOrLegs) ? rowOrLegs : [rowOrLegs];
    const T = tickets();
    const no = whyNot(legs); if (no) { toast(no, 5000); return false; }
    const trip = ++tripN;
    legs.forEach((r, i) => { const t = strip(r, { trip, leg: i + 1, legs: legs.length, bookedAbs: abs, cls: 'economy', seat: null }); if (opt.first) makeFirst(t); T.push(t); });
    T.sort((p, q) => p.depAbs - q.depAbs);
    // a flight that is nearly due gets its aeroplane now, so the boarding pass shows the true gate and BOARDING
    // straight away (it read DELAYED until the next half second, and a gate change followed the booking message)
    const first = T.find((t) => t.trip === trip && t.leg === 1);
    if (first.depAbs - abs <= HOLD_AHEAD) assign(first, true);
    const L = first, fc = opt.first ? ' in First Class' : '';
    toast(legs.length > 1
      ? `🎫 Booked${fc} ${L.from} → ${legs[legs.length - 1].to}, 1 stop in ${legs[0].to}: ${legs.map((r) => r.no).join(' + ')}. First flight leaves ${at(L.depAbs)} from gate ${L.gate}.`
      : `🎫 Booked ${L.no} ${L.from} → ${L.to}${fc}${opt.first ? `, seat ${L.seat}` : ''}, leaves ${at(L.depAbs)} from gate ${L.gate}. Boarding opens ${BOARD_OPEN} min before.`, 8000);
    return true;
  }
  function release(t, depart) {
    const f = t.plane; t.plane = null;
    if (!f || f.ticket !== t) return;
    f.ticket = null;
    if (f.phase !== 'park') return;
    if (depart && (f.role === 'gate' || f.role === 'sky')) f.waitT = 1;          // it leaves (without you)
    else if (f.role === 'gate') { f.waitT = f.atId === f.homeId ? 600 : 4; f.rotT = 20; }
    else if (f.role === 'sky') f.waitT = 3;
  }
  function drop(t, why) {
    const T = tickets(); const i = T.indexOf(t); if (i < 0) return;
    release(t, why === 'missed');
    T.splice(i, 1);
  }
  // can this booked ticket (and the rest of its trip) still be upgraded? Not once you are aboard any leg of it.
  function canUpgrade(id) {
    const t = tickets().find((x) => x.id === id);
    return !!t && t.cls !== 'first' && !t.boarded && inTrip !== t.trip;
  }
  // upgrade a booked trip to First Class (the caller has taken the payment)
  function upgrade(id) {
    if (!canUpgrade(id)) return false;
    const t = tickets().find((x) => x.id === id);
    for (const o of tickets().filter((x) => x.trip === t.trip)) makeFirst(o);
    toast(`🥂 Upgraded! ${t.legs > 1 ? 'Your whole trip is' : t.no + ' is'} now First Class: seat ${t.seat}, at the front of the aeroplane.`, 6000);
    return true;
  }
  function cancel(id) {
    const t = tickets().find((x) => x.id === id); if (!t) return;
    for (const o of tickets().filter((x) => x.trip === t.trip)) drop(o, 'cancel');
    toast(`🎫 ${t.legs > 1 ? 'Trip' : t.no} cancelled.`, 3000);
  }

  // pick an aeroplane for a ticket and hold it at the gate
  function assign(t, quiet = false) {
    if (t.plane && t.plane.ticket === t && t.plane.phase === 'park' && t.plane.atId === t.fromId) return;
    t.plane = null;
    const ok = (f) => f.phase === 'park' && f.atId === t.fromId && !f.pax && !f.ticket && fits(f, t.toId) &&
      (t.toId === 'ny' ? f.role === 'ny_to' : t.fromId === 'ny' ? f.role === 'ny_from' : (f.role === 'gate' || f.role === 'sky'));
    const cands = airliners.filter(ok);
    if (!cands.length) return;
    cands.sort((p, q) => (!!p.swapFor) - (!!q.swapFor) || (q.gateIdx === t.gateIdx) - (p.gateIdx === t.gateIdx) || (q.role === 'gate') - (p.role === 'gate'));   // (not one that is about to give its gate to an arrival, if another will do: gateops.js)
    const f = cands[0];
    f.ticket = t; t.plane = f;
    f.toId = t.toId; f.waitT = Infinity; f.rotT = 1e9;
    if (t.depAbs - abs < LATE_PLANE) {              // it reached the gate late: you still get time to walk on
      t.depAbs = Math.round(abs + LATE_PLANE); t.arrAbs = t.depAbs + flightMin(t.fromId, t.toId);
      for (const o of tickets()) if (o.trip === t.trip && o.leg > t.leg && o.depAbs < t.arrAbs + 15) { o.depAbs = t.arrAbs + 15; o.arrAbs = o.depAbs + flightMin(o.fromId, o.toId); }
    }
    if (t.fromId !== 'ny' && f.gateIdx != null && f.gateIdx !== t.gateIdx) {
      t.gateIdx = f.gateIdx; t.gate = gateLabel(t.fromId, f.gateIdx);
      if (!quiet) toast(`🎫 Gate change: ${t.no} to ${t.to} now leaves from gate ${t.gate}.`, 6000);
    }
  }

  function update(dt, riddenAirliner) {
    const t = clock();
    if (lastT === null) lastT = t;
    abs += ((((t - lastT) % 1) + 1) % 1) * 1440;
    lastT = t;
    acc += dt; if (acc < 0.5) return; acc = 0;
    for (const k of tickets().slice()) {
      if (k.boarded) continue;
      // The second leg of a connection cannot leave while you are still on the way to it: not while the first leg
      // is unused (if that one is missed, the whole trip is cancelled below), and not while you are in the air on it
      // (its aeroplane is picked and held; onLand() then gives you at least 15 minutes).
      if (k.leg > 1 && tickets().some((o) => o.trip === k.trip && o.leg < k.leg)) continue;
      if (k.leg > 1 && inTrip === k.trip) { if (k.depAbs - abs <= HOLD_AHEAD) assign(k); continue; }
      if (abs >= k.depAbs) {
        if (k.plane && k.plane === riddenAirliner) continue;
        if (!k.plane) {                              // no aeroplane ever reached the gate: that is a delay, not a flight you missed
          assign(k);
          if (!k.plane) {
            k.depAbs = Math.round(abs + DELAY); k.arrAbs = k.depAbs + flightMin(k.fromId, k.toId); k.delayed = true;
            for (const o of tickets()) if (o.trip === k.trip && o.leg > k.leg && o.depAbs < k.arrAbs + 15) { o.depAbs = k.arrAbs + 15; o.arrAbs = o.depAbs + flightMin(o.fromId, o.toId); }
            toast(`✈ ${k.no} to ${k.to} is DELAYED: its aeroplane is late coming in. New time: ${at(k.depAbs)}, gate ${k.gate}.`, 8000);
          }
          continue;
        }
        const later = tickets().filter((o) => o.trip === k.trip && o !== k);
        drop(k, 'missed');
        for (const o of later) drop(o, 'cancel');
        toast(`✈ ${k.no} to ${k.to} has left without you${later.length ? ' (and the rest of that trip is cancelled)' : ''}. Book another flight on your phone.`, 8000);
        continue;
      }
      if (k.depAbs - abs <= HOLD_AHEAD) assign(k);
    }
  }

  // tickets that leave from this airport and have not been used
  function from(hubId) { return tickets().filter((k) => !k.boarded && k.fromId === hubId); }
  const next = () => tickets().find((k) => !k.boarded) || null;
  // the ticket that lets you board aeroplane f now (or why not)
  function forPlane(f) {
    const k = tickets().find((x) => !x.boarded && x.plane === f);
    if (!k) {
      const mine = from(f.atId)[0] || null;
      // a ticket whose aeroplane has not been picked yet is "too early", not "the wrong aeroplane"
      return { ok: false, why: !mine ? 'none' : !mine.plane ? 'early' : 'wrong', ticket: mine };
    }
    if (k.depAbs - abs > BOARD_OPEN) return { ok: false, why: 'early', ticket: k };
    return { ok: true, ticket: k };
  }
  function onBoard(f) {
    const k = tickets().find((x) => !x.boarded && x.plane === f);
    if (!k) return null;
    k.boarded = true; f.ticket = null; k.plane = null;
    tickets().splice(tickets().indexOf(k), 1);
    inTrip = k.trip;
    return k;
  }
  // you landed at arrId: the next leg of a connection, if any (kept waiting at least 15 minutes for you)
  function onLand(arrId) {
    const trip = inTrip; inTrip = null;
    const k = tickets().find((x) => !x.boarded && x.fromId === arrId && x.leg > 1 && (trip == null || x.trip === trip));
    if (!k) return null;
    if (k.depAbs < abs + 15) { k.depAbs = Math.round(abs + 15); k.arrAbs = k.depAbs + flightMin(k.fromId, k.toId); }
    assign(k);
    return k;
  }
  function gatePos(k) {
    if (!k) return null;
    if (k.fromId === 'ny') return nyPos();
    const A = hubs[k.fromId]; const d = A && A.gateDoors && A.gateDoors.find((x) => x.gate === k.gateIdx);
    return d ? { x: d.x, z: d.z } : null;
  }
  // "ahead", "to your left"… from where you stand and look
  function direction(px, pz, fx, fz, tx, tz) {
    const dx = tx - px, dz = tz - pz, d = Math.hypot(dx, dz);
    if (d < 6) return 'right here';
    const fl = Math.hypot(fx, fz) || 1;
    const c = (dx * fx + dz * fz) / (d * fl), s = (fx * dz - fz * dx) / (d * fl);
    const m = `${Math.round(d / 5) * 5} m`;
    if (c > 0.7) return `straight ahead, about ${m}`;
    if (c < -0.7) return `behind you, about ${m}`;
    return `${s > 0 ? 'to your right' : 'to your left'}, about ${m}`;
  }
  function status(k) {
    const m = k.depAbs - abs;
    if (!k.plane && m <= BOARD_OPEN) return 'DELAYED';     // boarding should be open but the aeroplane is not at the gate yet
    if (m <= 5) return 'FINAL CALL';
    if (m <= BOARD_OPEN) return 'BOARDING';
    return k.delayed ? 'DELAYED' : 'ON TIME';
  }
  // when boarding opens for ticket k
  const boardsAbs = (k) => k.depAbs - BOARD_OPEN;
  // A nap in a sleep pod at hubId: how many game minutes you may sleep (at most `want`) without missing a flight.
  // With a ticket from here you are woken when boarding opens; 0 means boarding is open now, so no nap.
  function napFor(hubId, want) {
    const k = tickets().find((x) => !x.boarded) || null;
    if (!k) return { minutes: want, ticket: null };
    return { minutes: Math.max(0, Math.min(want, Math.floor(boardsAbs(k) - abs))), ticket: k };
  }

  return {
    upgrade, canUpgrade, firstSeat, whyNot, UPGRADE_PRICE,
    update, nowAbs, fmt, timetable, connections, book, cancel, list: tickets, from, next, forPlane, onBoard, onLand,
    gatePos, direction, status, city, ids, hasRoute, flightMin, at, mins, boardsAbs, napFor, held, BOARD_OPEN, MAX_TICKETS,
  };
}
