// tickets.js — airline tickets for the big airports: a real timetable, boarding passes, connecting flights.
//
//   The phone (phone.js) books from timetable() / connections(). A ticket is a boarding pass for one flight
//   (one leg); a connecting trip is two tickets with the same `trip`. Booking never moves you.
//   Rules the game enforces with it (main.js):
//     • BAG DROP and SECURITY want a ticket that leaves from this airport (you "show your phone").
//     • A gate only lets you board the aeroplane your ticket is for. No ticket, no boarding.
//     • The aeroplane for a ticket is picked and held at its gate ahead of time (assign()); if you are not
//       aboard by departure it leaves without you and the ticket is gone (and the rest of that trip with it).
//     • Landing on the first leg of a connection keeps you airside (no second security) and the second leg
//       waits at least 15 game minutes for you.
//
// Time is GAME time (weather.js: a 24-hour day lasts 128 real minutes, so a game hour is 5 min 20 s).
// nowAbs() counts game minutes since the session started, so a ticket survives midnight and sleep pods.
//
// Routes: every pair of the five big airports, except the two mountain regionals (Aspen and Telluride) which,
// like the real ones, have no flight to each other; plus Austin–New York. So "Aspen to Telluride" and
// "anywhere but Austin to New York" are connecting trips, through one of the hubs.

const MOUNTAIN = new Set(['hub_aspen', 'hub_telluride']);
const EVERY = 40;            // each route leaves every 40 game minutes
const BOARD_OPEN = 25;       // boarding opens this many game minutes before departure
const HOLD_AHEAD = 30;       // the aeroplane is picked and held at the gate from this far ahead
const MIN_CONNECT = 25;      // game minutes to walk between gates
const MAX_TICKETS = 4;
const AIRPORT_CODE = { hub_houston: 'GLS', hub_austin: 'AUS', hub_sa: 'SAT', hub_telluride: 'TEX', hub_aspen: 'ASE', ny: 'NYC' };
const CODE = { tcnm: 'TC', jack: 'JK', lonestar: 'LS', sunliner: 'SN', silver: 'SV', bluebird: 'BB', cactus: 'CJ', mesa: 'MW', gulf: 'GS', rio: 'RG', peak: 'PX' };

export function createTickets({ airliners, hubs, hubIds, nyPos, clock, toast }) {
  if (!window.__tcnm_bookedFlights) window.__tcnm_bookedFlights = [];
  const tickets = () => window.__tcnm_bookedFlights;
  let abs = 0, lastT = null, acc = 0, tripN = 0;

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
  // the clock reading at an absolute game minute ("3:40 PM")
  function fmt(m) {
    const t = clock();
    const dayMin = (6 * 60 + (((t % 1) + 1) % 1) * 1440 + (m - abs)) % 1440;
    const mm = ((Math.round(dayMin) % 1440) + 1440) % 1440;
    let h = Math.floor(mm / 60); const ap = h >= 12 ? 'PM' : 'AM'; h %= 12; if (h === 0) h = 12;
    return `${h}:${String(mm % 60).padStart(2, '0')} ${ap}`;
  }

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
    const planes = routePlanes(a, b);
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
  function book(rowOrLegs) {
    const legs = Array.isArray(rowOrLegs) ? rowOrLegs : [rowOrLegs];
    const T = tickets();
    if (T.length + legs.length > MAX_TICKETS) { toast(`🎫 You can hold ${MAX_TICKETS} tickets at once. Cancel one in My Flights first.`, 5000); return false; }
    if (legs.some((r) => T.some((t) => t.id === r.id))) { toast('🎫 You already have that flight.', 3500); return false; }
    const trip = ++tripN;
    legs.forEach((r, i) => T.push(strip(r, { trip, leg: i + 1, legs: legs.length, bookedAbs: abs })));
    T.sort((p, q) => p.depAbs - q.depAbs);
    const L = legs[0];
    toast(legs.length > 1
      ? `🎫 Booked ${L.from} → ${legs[legs.length - 1].to}, 1 stop in ${legs[0].to}: ${legs.map((r) => r.no).join(' + ')}. First flight leaves ${fmt(L.depAbs)} from gate ${L.gate}.`
      : `🎫 Booked ${L.no} ${L.from} → ${L.to}, leaves ${fmt(L.depAbs)} from gate ${L.gate}. Boarding opens ${BOARD_OPEN} min before.`, 8000);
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
  function cancel(id) {
    const t = tickets().find((x) => x.id === id); if (!t) return;
    for (const o of tickets().filter((x) => x.trip === t.trip)) drop(o, 'cancel');
    toast(`🎫 ${t.legs > 1 ? 'Trip' : t.no} cancelled.`, 3000);
  }

  // pick an aeroplane for a ticket and hold it at the gate
  function assign(t) {
    if (t.plane && t.plane.ticket === t && t.plane.phase === 'park' && t.plane.atId === t.fromId) return;
    t.plane = null;
    const ok = (f) => f.phase === 'park' && f.atId === t.fromId && !f.pax && !f.ticket &&
      (t.toId === 'ny' ? f.role === 'ny_to' : t.fromId === 'ny' ? f.role === 'ny_from' : (f.role === 'gate' || f.role === 'sky'));
    const cands = airliners.filter(ok);
    if (!cands.length) return;
    cands.sort((p, q) => (q.gateIdx === t.gateIdx) - (p.gateIdx === t.gateIdx) || (q.role === 'gate') - (p.role === 'gate'));
    const f = cands[0];
    f.ticket = t; t.plane = f;
    f.toId = t.toId; f.waitT = Infinity; f.rotT = 1e9;
    if (t.fromId !== 'ny' && f.gateIdx != null && f.gateIdx !== t.gateIdx) {
      t.gateIdx = f.gateIdx; t.gate = gateLabel(t.fromId, f.gateIdx);
      toast(`🎫 Gate change: ${t.no} to ${t.to} now leaves from gate ${t.gate}.`, 6000);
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
      if (abs >= k.depAbs) {
        if (k.plane && k.plane === riddenAirliner) continue;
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
    if (!k) return { ok: false, why: from(f.atId)[0] ? 'wrong' : 'none', ticket: from(f.atId)[0] || null };
    if (k.depAbs - abs > BOARD_OPEN) return { ok: false, why: 'early', ticket: k };
    return { ok: true, ticket: k };
  }
  function onBoard(f) {
    const k = tickets().find((x) => !x.boarded && x.plane === f);
    if (!k) return null;
    k.boarded = true; f.ticket = null; k.plane = null;
    tickets().splice(tickets().indexOf(k), 1);
    return k;
  }
  // you landed at arrId: the next leg of a connection, if any (kept waiting at least 15 minutes for you)
  function onLand(arrId) {
    const k = tickets().find((x) => !x.boarded && x.fromId === arrId && x.leg > 1);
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
    if (m <= 5) return 'FINAL CALL';
    if (m <= BOARD_OPEN) return 'BOARDING';
    return 'ON TIME';
  }

  return {
    update, nowAbs, fmt, timetable, connections, book, cancel, list: tickets, from, next, forPlane, onBoard, onLand,
    gatePos, direction, status, city, ids, hasRoute, flightMin, BOARD_OPEN, MAX_TICKETS,
  };
}
