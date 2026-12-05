// dev/test-tickets.mjs — the ticket rules (src/tickets.js) on their own, with no game: node dev/test-tickets.mjs
//
// A made-up fleet (two gate jets at each of the five airports, one New York jet each way) and a clock we turn by hand.
// What is checked: the timetable and its routes, one-stop connections, who may board which aeroplane and when,
// a missed flight against a late aeroplane, the second leg of a connection waiting for you, the clock when the sky
// is held, the sleep pod, and the four-ticket limit.
globalThis.window = {};
const { createTickets } = await import('../src/tickets.js');

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log('FAIL: ' + what); } };

const HUB_IDS = ['hub_houston', 'hub_austin', 'hub_sa', 'hub_telluride', 'hub_aspen'];
const CITY = { hub_houston: 'GALVESTON', hub_austin: 'AUSTIN', hub_sa: 'SAN ANTONIO', hub_telluride: 'TELLURIDE', hub_aspen: 'ASPEN' };
const AT = { hub_houston: [0, 0], hub_austin: [-3000, -1500], hub_sa: [-2100, 300], hub_telluride: [-10400, -4000], hub_aspen: [-9000, -6500] };

function world({ gateJets = true, fits = undefined } = {}) {
  window.__tcnm_bookedFlights = [];
  const hubs = {};
  for (const id of HUB_IDS) hubs[id] = { city: CITY[id], x: AT[id][0], z: AT[id][1], gateDoors: [0, 1, 2, 3, 4, 5].map((g) => ({ gate: g, x: AT[id][0] + g * 30, z: AT[id][1] })) };
  const plane = (o) => ({ phase: 'park', pax: 0, ticket: null, waitT: 60, plane: { userData: { airline: 'tcnm', airlineName: 'TCNM Airways' } }, ...o });
  const airliners = [
    plane({ role: 'ny_to', homeId: 'hub_austin', atId: 'hub_austin', gateIdx: 5, homeGate: 5 }),
    plane({ role: 'ny_from', homeId: 'ny', atId: 'ny', gateIdx: 0 }),
  ];
  if (gateJets) for (const id of HUB_IDS) for (const g of [0, 1]) airliners.push(plane({ role: 'gate', homeId: id, atId: id, gateIdx: g, homeGate: g }));
  const w = { t: 0.25, held: false, said: [], hubs, airliners };
  w.tk = createTickets({ airliners, hubs, hubIds: HUB_IDS, nyPos: () => ({ x: 20000, z: 0 }), clock: () => w.t, held: () => w.held, fits, toast: (m) => w.said.push(m) });
  // let `m` game minutes go by, a minute at a time, as the game does (riding = the aeroplane you sit in)
  w.pass = (m, riding = null) => { for (let i = 0; i < Math.round(m * 2); i++) { w.t += 0.5 / 1440; w.tk.update(1, riding); } };
  w.pass(1);
  return w;
}
const lastSaid = (w) => w.said[w.said.length - 1] || '';

// ---- 1. routes and the timetable
{
  const w = world(), tk = w.tk;
  ok(!tk.hasRoute('hub_aspen', 'hub_telluride') && !tk.hasRoute('hub_telluride', 'hub_aspen'), 'no direct flight between the two mountain airports');
  ok(tk.hasRoute('hub_austin', 'ny') && tk.hasRoute('ny', 'hub_austin') && !tk.hasRoute('hub_sa', 'ny'), 'New York only from and to Austin');
  for (const a of HUB_IDS) for (const b of HUB_IDS) {
    if (!tk.hasRoute(a, b)) continue;
    const rows = tk.timetable({ fromId: a, toId: b, horizon: 130 });
    ok(rows.length >= 3, `${a} to ${b}: at least three departures in 130 minutes (got ${rows.length})`);
    ok(rows.every((r, i) => i === 0 || r.depAbs - rows[i - 1].depAbs === 40), `${a} to ${b}: one every 40 minutes`);
    ok(rows.every((r) => r.depAbs >= tk.nowAbs() + 2 && r.arrAbs > r.depAbs && r.no && r.gate), `${a} to ${b}: each row has a number, a gate and times ahead of now`);
  }
  const all = tk.timetable({ horizon: 60 });
  ok(new Set(all.map((r) => r.id)).size === all.length, 'no two rows in the timetable have the same id');
  ok(tk.timetable({ fromId: 'hub_aspen', toId: 'hub_telluride', horizon: 500 }).length === 0, 'the timetable has no Aspen to Telluride flight');
  const again = tk.timetable({ fromId: 'hub_austin', toId: 'hub_sa', horizon: 60 })[0], same = tk.timetable({ fromId: 'hub_austin', toId: 'hub_sa', horizon: 60 })[0];
  ok(again.no === same.no && again.gateIdx === same.gateIdx && again.depAbs === same.depAbs, 'asking twice gives the same flight (number, gate, time)');
}

// ---- 2. connections
{
  const w = world(), tk = w.tk;
  const c = tk.connections('hub_aspen', 'hub_telluride');
  ok(c.length >= 1, 'Aspen to Telluride has a one-stop trip');
  ok(c.every((x) => x.legs.length === 2 && x.legs[0].toId === x.via && x.legs[1].fromId === x.via && x.legs[1].toId === 'hub_telluride'), 'each one changes at one airport');
  ok(c.every((x) => x.legs[1].depAbs >= x.legs[0].arrAbs + 25), 'at least 25 minutes to change aeroplanes');
  ok(c.every((x, i) => i === 0 || x.arrAbs >= c[i - 1].arrAbs), 'the earliest arrival is first');
  const ny = tk.connections('hub_sa', 'ny');
  ok(ny.length === 1 && ny[0].via === 'hub_austin', 'San Antonio to New York goes through Austin');
}

// ---- 3. boarding: none, early, wrong, ok; then a missed flight
{
  const w = world(), tk = w.tk;
  const g0 = w.airliners.find((f) => f.role === 'gate' && f.homeId === 'hub_austin' && f.gateIdx === 0);
  const g1 = w.airliners.find((f) => f.role === 'gate' && f.homeId === 'hub_austin' && f.gateIdx === 1);
  ok(tk.forPlane(g0).why === 'none' && !tk.forPlane(g0).ok, 'no ticket: refused, reason "none"');
  const row = tk.timetable({ fromId: 'hub_austin', toId: 'hub_sa', horizon: 120 }).find((r) => r.depAbs - tk.nowAbs() > 45);
  ok(tk.book(row), 'a flight can be booked');
  ok(/Booked/.test(lastSaid(w)) && lastSaid(w).includes(row.no), 'booking says the flight number');
  const k = tk.from('hub_austin')[0];
  ok(k && k.no === row.no && !k.plane, 'the ticket is held, with no aeroplane picked yet');
  ok(tk.forPlane(g0).why === 'early' && tk.forPlane(g1).why === 'early', 'before an aeroplane is picked the gate says "early", not "wrong aeroplane"');
  ok(!tk.book(row) && /already/.test(lastSaid(w)), 'the same flight cannot be booked twice');
  w.pass(k.depAbs - tk.nowAbs() - 28);                         // 28 minutes to go: picked and held, boarding not open
  ok(k.plane && k.plane.ticket === k && k.plane.waitT === Infinity, 'from 30 minutes ahead an aeroplane is held at the gate for the ticket');
  ok(k.plane.gateIdx === k.gateIdx, 'the gate on the ticket is the gate the aeroplane stands at');
  ok(tk.forPlane(k.plane).why === 'early', 'held but more than 25 minutes to go: "early"');
  const other = k.plane === g0 ? g1 : g0;
  ok(tk.forPlane(other).why === 'wrong', 'the other aeroplane at this airport: "wrong"');
  ok(tk.status(k) === 'ON TIME', 'status ON TIME');
  w.pass(4);                                                   // 24 minutes to go
  ok(tk.forPlane(k.plane).ok === true && tk.status(k) === 'BOARDING', 'boarding opens 25 minutes before');
  const f = k.plane;
  w.pass(30);                                                  // you never went
  ok(tk.list().length === 0 && /left without you/.test(lastSaid(w)), 'not aboard at departure: it leaves without you and says so');
  ok(f.ticket === null && f.waitT === 1, 'the aeroplane is let go');
}

// ---- 4. boarding and landing use the ticket up
{
  const w = world(), tk = w.tk;
  const row = tk.timetable({ fromId: 'hub_sa', toId: 'hub_houston', horizon: 60 })[0];
  tk.book(row);
  const k = tk.from('hub_sa')[0];
  w.pass(Math.max(0, k.depAbs - tk.nowAbs() - 10));
  const f = k.plane;
  ok(f && tk.forPlane(f).ok, 'ten minutes before: may board');
  ok(tk.onBoard(f) === k && tk.list().length === 0 && f.ticket === null, 'boarding uses the ticket');
  w.pass(40, f);
  ok(!w.said.some((m) => /left without you/.test(m)), 'no "left without you" while you are aboard');
  ok(tk.onLand('hub_houston') === null, 'landing on a one-flight trip: nothing more to catch');
}

// ---- 5. a late aeroplane is a delay, not a missed flight
{
  const w = world({ gateJets: false }), tk = w.tk;
  const row = tk.timetable({ fromId: 'hub_sa', toId: 'hub_houston', horizon: 60 })[0];
  tk.book(row);
  const k = tk.from('hub_sa')[0], dep0 = k.depAbs;
  w.pass(dep0 - tk.nowAbs() - 20);
  ok(tk.status(k) === 'DELAYED', 'boarding time with no aeroplane at the gate: DELAYED');
  w.pass(21);
  ok(tk.list().includes(k) && k.depAbs > dep0 && k.delayed, 'departure time with no aeroplane: the ticket is kept and put back');
  ok(w.said.some((m) => /DELAYED/.test(m)) && !w.said.some((m) => /left without you/.test(m)), 'it says DELAYED, never "left without you"');
  const late = { role: 'gate', homeId: 'hub_sa', atId: 'hub_sa', gateIdx: 3, homeGate: 3, phase: 'park', pax: 0, ticket: null, waitT: 60, plane: { userData: {} } };
  w.airliners.push(late);
  w.pass(1);
  ok(k.plane === late && k.gateIdx === 3 && w.said.some((m) => /Gate change/.test(m)), 'when an aeroplane comes in it takes the flight, and the gate change is announced');
  ok(k.depAbs - tk.nowAbs() >= 7 && tk.forPlane(late).ok, 'you get at least 8 minutes to board it');
}

// ---- 6. a connection: the second flight waits for you
{
  const w = world(), tk = w.tk;
  const c = tk.connections('hub_aspen', 'hub_telluride')[0];
  ok(tk.book(c.legs) && tk.list().length === 2, 'a connection is two tickets');
  ok(/1 stop/.test(lastSaid(w)), 'booking a connection says where you change');
  const [k1, k2] = tk.list();
  ok(k1.trip === k2.trip && k1.leg === 1 && k2.leg === 2, 'both tickets belong to one trip');
  w.pass(k1.depAbs - tk.nowAbs() - 5);
  const f1 = k1.plane;
  ok(f1 && tk.forPlane(f1).ok, 'first flight boards');
  tk.onBoard(f1);
  // the first flight takes far longer than planned: the second must not leave
  w.pass(k2.depAbs - tk.nowAbs() + 30, f1);
  ok(tk.list().includes(k2), 'the second flight does not leave while you are in the air on the first');
  ok(!w.said.some((m) => /left without you/.test(m)), 'and nothing says it left');
  const got = tk.onLand(c.via);
  ok(got === k2 && k2.depAbs - tk.nowAbs() >= 14.5, 'on landing the second flight gives you at least 15 minutes');
  ok(k2.plane && k2.plane.atId === c.via && tk.forPlane(k2.plane).ok, 'its aeroplane is at the gate and boarding');
  // miss the first flight of another connection: the whole trip goes
  const w2 = world(), t2 = w2.tk;
  t2.book(t2.connections('hub_aspen', 'hub_telluride')[0].legs);
  const second = t2.list()[1];
  w2.pass(t2.list()[0].depAbs - t2.nowAbs() + 2);
  ok(t2.list().length === 0 && /rest of that trip is cancelled/.test(lastSaid(w2)), 'missing the first flight cancels the trip');
  ok(!second.plane, 'the second flight holds no aeroplane');
}

// ---- 7. the Sky button holding Day, Sunset or Night must not stop the airline's clock
{
  const w = world(), tk = w.tk;
  const row = tk.timetable({ fromId: 'hub_austin', toId: 'hub_aspen', horizon: 60 })[0];
  ok(/^\d{1,2}:\d\d (AM|PM)$/.test(tk.fmt(row.depAbs)) && /^at \d/.test(tk.at(row.depAbs)), 'times read as a clock time when the sky runs');
  w.held = true;
  ok(/^in \d+ min$/.test(tk.fmt(row.depAbs)) && /^in \d+ min$/.test(tk.at(row.depAbs)), 'while the sky is held, times read "in N min"');
  tk.book(row);
  const k = tk.from('hub_austin')[0];
  w.pass(k.depAbs - tk.nowAbs() - 20);
  ok(k.plane && tk.forPlane(k.plane).ok, 'boarding still opens with the sky held');
}

// ---- 8. the sleep pod
{
  const w = world(), tk = w.tk;
  ok(tk.napFor('hub_austin', 300).minutes === 300, 'no ticket: sleep the whole nap');
  const row = tk.timetable({ fromId: 'hub_austin', toId: 'hub_sa', horizon: 200 }).find((r) => r.depAbs - tk.nowAbs() > 100);
  tk.book(row);
  const k = tk.from('hub_austin')[0];
  const nap = tk.napFor('hub_austin', 300);
  ok(nap.ticket === k && nap.minutes === Math.floor(k.depAbs - 25 - tk.nowAbs()) && nap.minutes < 300, 'with a ticket: woken when boarding opens');
  w.pass(nap.minutes + 2);
  ok(tk.list().includes(k) && tk.napFor('hub_austin', 300).minutes === 0, 'boarding open: no nap, and the ticket is still good');
}

// ---- 9. four tickets at most; cancelling frees the aeroplane
{
  const w = world(), tk = w.tk;
  const rows = tk.timetable({ fromId: 'hub_houston', horizon: 60 });
  for (const r of rows.slice(0, 4)) tk.book(r);
  ok(tk.list().length === 4, 'four tickets can be held');
  ok(!tk.book(rows[4]) && tk.list().length === 4 && /4 tickets/.test(lastSaid(w)), 'a fifth is refused with the reason');
  const k = tk.list()[0];
  w.pass(Math.max(0, k.depAbs - tk.nowAbs() - 26));
  const f = k.plane;
  tk.cancel(k.id);
  ok(tk.list().length === 3 && (!f || f.ticket === null), 'cancelling gives the ticket up and lets the aeroplane go');
}

// ---- 10. an aeroplane that does not fit the gates where the ticket goes is never given the flight
{
  // at San Antonio the jet on gate 0 is "wide"; wide jets do not fit Galveston
  const fits = (f, hubId) => !(f.wide && hubId === 'hub_houston');
  const w = world({ fits }), tk = w.tk;
  const wide = w.airliners.find((f) => f.role === 'gate' && f.homeId === 'hub_sa' && f.gateIdx === 0), narrow = w.airliners.find((f) => f.role === 'gate' && f.homeId === 'hub_sa' && f.gateIdx === 1);
  wide.wide = true;
  const rows = tk.timetable({ fromId: 'hub_sa', toId: 'hub_houston', horizon: 200 });
  ok(rows.every((r) => r.gateIdx === 1), 'the timetable posts San Antonio to Galveston at the gate of the jet that fits');
  tk.book(rows[0]);
  const k = tk.from('hub_sa')[0];
  w.pass(Math.max(0, k.depAbs - tk.nowAbs() - 20));
  ok(k.plane === narrow, 'the ticket to Galveston gets the narrow jet');
  // only the wide jet is at home: the flight is delayed, the wide jet is not used
  const w2 = world({ fits }), t2 = w2.tk;
  const wide2 = w2.airliners.find((f) => f.role === 'gate' && f.homeId === 'hub_sa' && f.gateIdx === 0), narrow2 = w2.airliners.find((f) => f.role === 'gate' && f.homeId === 'hub_sa' && f.gateIdx === 1);
  wide2.wide = true; narrow2.phase = 'fly'; narrow2.atId = null;
  t2.book(t2.timetable({ fromId: 'hub_sa', toId: 'hub_houston', horizon: 200 })[0]);
  const k2 = t2.from('hub_sa')[0], dep = k2.depAbs;
  w2.pass(dep - t2.nowAbs() + 1);
  ok(!k2.plane && wide2.ticket === null && k2.depAbs > dep && w2.said.some((m) => /DELAYED/.test(m)), 'with only a wide jet at the gate the Galveston flight is delayed, not flown by it');
  // the same wide jet may fly to Austin
  t2.book(t2.timetable({ fromId: 'hub_sa', toId: 'hub_austin', horizon: 200 })[0]);
  const k3 = t2.from('hub_sa').find((x) => x.toId === 'hub_austin');
  w2.pass(Math.max(0, k3.depAbs - t2.nowAbs() - 20));
  ok(k3.plane === wide2, 'the wide jet still flies to an airport where it fits');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
