// dev/airport/trips.js — the steps of an airline trip, done the way a player does them (runs in the page, after lib.js).
// Each step returns a plain object with what happened and `fail: [...]` for anything that is not as it should be.
// dev/airport/run-trips.mjs strings them together and takes the pictures.
(() => {
  const T = window.TCNM, AT = window.AT, tk = T.tickets;
  const hub = (id) => (id === 'ny' ? T.nyAirport : T.bigAirportsFx.byId[id]);
  const amen = (id, kind) => T.bigAirportsFx.amenities.filter((a) => a.hubId === id && a.kind === kind);
  const feet = () => { const p = AT.pos(); return { ...p, floor: +T.groundHeightAt(p.x, p.z, p.y + 0.6).toFixed(2) }; };
  const onFloor = (out) => { const f = feet(); out.at = f; if (Math.abs(f.y - f.floor) > 0.35) out.fail.push(`not standing on the floor: feet at ${f.y}, floor at ${f.floor}`); };
  const step = (fn) => (...a) => { const out = { fail: [] }; try { fn(out, ...a); } catch (e) { out.fail.push('threw: ' + (e && e.stack || e)); } const errs = AT.errors(); if (errs.length > (AT._errSeen || 0)) { out.fail.push('page errors: ' + errs.slice(AT._errSeen || 0).join(' | ')); AT._errSeen = errs.length; } out.toasts = AT.takeToasts().filter((t) => !/^Now entering/.test(t)); return out; };
  const walk = (out, what, x, z, near) => { const r = AT.walkTo(x, z, { near }); out.walks = out.walks || []; out.walks.push(`${what}: ${r.ok ? `${r.metres} m in ${r.seconds} s` : 'FAILED, ' + r.why}`); if (!r.ok) out.fail.push(`could not walk to ${what}: ${r.why}`); return r.ok; };
  const expect = (out, cond, msg) => { if (!cond) out.fail.push(msg); };
  const said = (out, re) => AT.toasts.some((t) => re.test(t));

  // a clean start: no tickets, not screened, no suitcase; stand on the curb outside the doors
  AT.tArrive = step((out, id) => {
    for (const k of tk.list().slice()) tk.cancel(k.id);
    T.setScreened(false);
    const s = T.suitcase; s.state = 'none'; s.items.length = 0; s.hub = null; s.flying = false;
    const A = hub(id);
    AT.place(A.terminalFront.x, A.terminalFront.z);
    AT.frames(20);
    onFloor(out);
    out.city = A.city;
  });

  // the souvenir shop gives a free shirt packed in a suitcase: now there is a bag to check in
  AT.tSuitcase = step((out, id) => {
    const A = hub(id), sv = amen(id, 'souvenir')[0];
    T.ownedShirts.delete('city:' + A.city);
    if (!sv) { out.fail.push('no souvenir shop at this airport'); return; }
    out.airside = !!sv;
    walk(out, 'the souvenir shop', sv.x, sv.z, 3);
    const e = AT.pressE(); out.pressed = e.label;
    expect(out, T.suitcase.state === 'carry', `no suitcase after the souvenir shop (prompt was "${e.label}")`);
    onFloor(out);
  });

  // everything that must refuse you when you hold no ticket
  AT.tNoTicket = step((out, id) => {
    const A = hub(id);
    expect(out, tk.from(id).length === 0, 'the test expected no ticket here');
    // 1. the check-in desk
    const b = A.bagdrops[1];
    walk(out, 'a check-in desk', b.x, b.z, 2.2);
    let e = AT.pressE(); out.desk = e.label; out.deskSaid = e.said;
    { const ov = document.getElementById('phone-overlay'); if (getComputedStyle(ov).display !== 'none') document.getElementById('phone-close').click(); }   // (the desk opened its ticket sale: close it, buying nothing)
    // 2. security
    T.setScreened(false);
    const L = A.lanes[1];
    walk(out, 'a security lane', L.x, L.z, 0.8);
    AT.frames(10);
    out.security = AT.toasts.slice(-2);
    expect(out, !T.screened, 'security cleared you with no ticket');
    expect(out, said(out, /no ticket|Boarding pass|suitcase/i), 'security said nothing when you walked in with no ticket');
    // 3. a gate with an aeroplane at it
    // (an aeroplane that is staying a while; if it has gone by the time you have walked there, try the next one)
    const parked = () => T.airliners.filter((a) => a.phase === 'park' && a.atId === id && A.gateDoors.some((g) => g.gate === a.gateIdx)).sort((p, q) => q.waitT - p.waitT)[0];
    if (!parked()) out.waitedForAnAeroplaneSec = AT.until(() => !!parked(), 400, 1 / 20, 20);      // (a quiet airport: wait for one to come in, as a player would)
    let f = parked(), d = null;
    for (let tries = 0; f && tries < 3; tries++) {
      d = A.gateDoors.find((g) => g.gate === f.gateIdx);
      walk(out, 'gate ' + d.label, d.x, d.z, 2.4);
      if (f.phase === 'park' && f.atId === id) break;
      f = parked();
    }
    if (!f) { out.fail.push('no aeroplane parked at any gate to try'); return; }
    T.setScreened(true);                                   // even if you got past security somehow
    const s0 = T.suitcase.state; if (s0 === 'carry') T.suitcase.state = 'none';
    e = AT.pressE(); out.gate = e.label; out.gateSaid = e.said;
    T.suitcase.state = s0;
    expect(out, T.mode === 'walk' && !T.getRidden(), 'YOU BOARDED WITH NO TICKET at the gate');
    expect(out, e.said.some((t) => /No ticket, no boarding/.test(t)), `the gate did not say "No ticket, no boarding" (it said ${JSON.stringify(e.said)})`);
    T.setScreened(false);
  });

  // book on the phone, with the real buttons. Picks the first flight that leaves at least `lead` game minutes from now.
  AT.tPhoneBook = step((out, fromId, toId, lead = 14) => {
    const ov = document.getElementById('phone-overlay');
    if (getComputedStyle(ov).display === 'none') document.getElementById('phone-open-btn').click();
    window.__tcnm_openApp('airport');                 // (the phone opens on its home screen: tap the Airport app)
    ov.querySelector('[data-tab="search"]').click();
    const set = (sel, v) => { const e = ov.querySelector(sel); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
    set('#s-from', fromId); set('#s-to', toId);
    const rows = [...ov.querySelectorAll('#s-res .ph-row')];
    out.offered = rows.map((r) => r.innerText.replace(/\s+/g, ' '));
    out.note = (ov.querySelector('#s-res .ph-empty') || {}).innerText || '';
    const mins = (r) => { const m = /leaves in (\d+) min/.exec(r.innerText); return m ? +m[1] : 99; };
    const direct = rows.filter((r) => /leaves in/.test(r.innerText));
    const row = direct.length ? (direct.find((r) => mins(r) >= lead) || direct[direct.length - 1]) : rows[0];
    if (!row) { out.fail.push(`the phone offered no flight ${fromId} to ${toId}`); return; }
    row.click();
    out.passes = [...ov.querySelectorAll('#phone-content > div')].map((d) => d.innerText.replace(/\s+/g, ' ')).filter((t) => /BOARDING PASS/.test(t));
    out.tickets = tk.list().map((k) => ({ no: k.no, from: k.fromId, to: k.toId, gate: k.gate, leavesIn: Math.round(k.depAbs - tk.nowAbs()), leg: k.leg, legs: k.legs }));
    AT.lastTickets = out.tickets;
    expect(out, out.tickets.length > 0, 'no ticket after booking');
    expect(out, out.passes.length === out.tickets.length, `My Flights shows ${out.passes.length} boarding passes for ${out.tickets.length} tickets`);
    expect(out, out.tickets.length && out.tickets[0].from === fromId && out.tickets[out.tickets.length - 1].to === toId, 'the ticket is not for the trip asked for');
  });
  // the boarding pass: open My Flights (the picture is taken after this) and read the pass
  AT.tPass = step((out) => {
    const ov = document.getElementById('phone-overlay');
    if (getComputedStyle(ov).display === 'none') document.getElementById('phone-open-btn').click();
    window.__tcnm_openApp('airport');
    ov.querySelector('[data-tab="myflights"]').click();
    out.pass = [...ov.querySelectorAll('#phone-content > div')].map((d) => d.innerText.replace(/\s+/g, ' ')).filter((t) => /BOARDING PASS/.test(t))[0] || '';
    const k = tk.list()[0];
    expect(out, !!k && out.pass.includes(k.no) && out.pass.includes('Gate ' + k.gate), `the boarding pass does not show flight ${k && k.no} and gate ${k && k.gate}: "${out.pass}"`);
    expect(out, !/DELAYED/.test(out.pass) || !k.plane, 'the boarding pass says DELAYED while the aeroplane is at the gate');
  });
  AT.tPhoneClose = step(() => { const ov = document.getElementById('phone-overlay'); if (getComputedStyle(ov).display !== 'none') document.getElementById('phone-close').click(); });

  // buy at the check-in desk (the ticket desk), with the real buttons
  AT.tDeskBook = step((out, fromId, toId, lead = 14) => {
    const A = hub(fromId), b = A.bagdrops[2];
    walk(out, 'a check-in desk', b.x, b.z, 2.2);
    onFloor(out);
    const s0 = T.suitcase.state; T.suitcase.state = 'none';       // (with a suitcase in hand the desk asks for a ticket: the same sale)
    const e = AT.pressE(); out.desk = e.label; T.suitcase.state = s0;
    const ov = document.getElementById('phone-overlay');
    if (getComputedStyle(ov).display === 'none') { out.fail.push(`the desk did not open the ticket sale (prompt "${e.label}", said ${JSON.stringify(e.said)})`); return; }
    out.title = (ov.querySelector('#phone-title') || ov.querySelector('b') || {}).innerText;
    const rows = [...ov.querySelectorAll('#phone-content .ph-row')];
    out.offered = rows.map((r) => r.innerText.replace(/\s+/g, ' '));
    const city = tk.city(toId);
    const mins = (r) => { const m = /leaves in (\d+) min/.exec(r.innerText); return m ? +m[1] : 99; };
    const mine = rows.filter((r) => r.innerText.includes('→ ' + city));
    const row = mine.find((r) => mins(r) >= lead) || mine[mine.length - 1];
    if (!row) { out.fail.push(`the desk has no flight to ${city} in the next hour`); return; }
    row.click();
    const bb = ov.querySelector('#phone-book'); if (bb) bb.click();
    out.tickets = tk.list().map((k) => ({ no: k.no, from: k.fromId, to: k.toId, gate: k.gate, leavesIn: Math.round(k.depAbs - tk.nowAbs()) }));
    expect(out, out.tickets.length === 1 && out.tickets[0].to === toId, 'no ticket after buying at the desk');
  });

  // take a ticket for a flight that leaves from a gate whose name matches (Galveston's Concourse B: "B"), straight from the timetable
  AT.tBookGate = step((out, fromId, letter, lead = 38) => {
    const row = tk.timetable({ fromId, horizon: 160 }).find((r) => String(r.gate).startsWith(letter) && r.depAbs - tk.nowAbs() >= lead);
    if (!row) { out.fail.push(`the timetable has no flight from a ${letter} gate in the next 160 minutes`); return; }
    tk.book(row);
    out.tickets = tk.list().map((k) => ({ no: k.no, from: k.fromId, to: k.toId, gate: k.gate, leavesIn: Math.round(k.depAbs - tk.nowAbs()) }));
    AT.lastTickets = out.tickets;
    expect(out, out.tickets.length === 1, 'no ticket after booking');
  });

  // bag drop: hand the suitcase in
  AT.tBagDrop = step((out, id) => {
    const A = hub(id), b = A.bagdrops[0];
    walk(out, 'BAG DROP', b.x, b.z, 2.2);
    const e = AT.pressE(); out.pressed = e.label;
    expect(out, T.suitcase.state === 'checked' && T.suitcase.hub === id, `the suitcase was not checked in (prompt "${e.label}")`);
    onFloor(out);
  });

  // security, then the gate on the ticket
  AT.tSecurity = step((out, id) => {
    const A = hub(id), L = A.lanes[2];
    walk(out, 'a security lane', L.x, L.z, 0.8);
    AT.frames(10);
    expect(out, T.screened, 'security did not clear you with a ticket');
    onFloor(out);
  });
  AT.tGate = step((out, id) => {
    const A = hub(id), k = tk.from(id)[0];
    if (!k) { out.fail.push('no ticket from here any more (did the flight leave?)'); return; }
    let g = tk.gatePos(k);
    walk(out, 'gate ' + k.gate, g.x, g.z, 2.4);
    { const gn = tk.gatePos(k); if (Math.hypot(gn.x - g.x, gn.z - g.z) > 2) { g = gn; walk(out, 'the gate it changed to on the way, ' + k.gate, g.x, g.z, 2.4); } }
    onFloor(out);
    out.leavesIn = Math.round(k.depAbs - tk.nowAbs());
    // boarding not open yet: the gate must say when it opens, and must not let you on
    if (!(k.plane && tk.forPlane(k.plane).ok)) {
      const e = AT.pressE(); out.early = { prompt: e.label, said: e.said };
      expect(out, !T.getRidden(), 'the gate let you board before boarding opened');
      expect(out, /starts boarding|as soon as its aeroplane is in/.test(e.label + ' ' + e.said.join(' ')), `before boarding opens the gate does not say when it starts (prompt "${e.label}", said ${JSON.stringify(e.said)})`);
      if (T.getRidden()) return;
    }
    // wait for boarding to open (the gate may change: follow it)
    const waited = AT.until(() => !tk.list().includes(k) || (k.plane && tk.forPlane(k.plane).ok), 700);
    out.waitedGameSec = waited;
    if (!tk.list().includes(k)) { out.fail.push('the ticket was dropped while waiting at the gate'); return; }
    const g2 = tk.gatePos(k);
    if (Math.hypot(g2.x - g.x, g2.z - g.z) > 2) walk(out, 'the new gate ' + k.gate, g2.x, g2.z, 2.4);
    out.prompt = AT.prompt();
    out.plane = k.plane && k.plane.plane.userData.planeName;
    expect(out, /show your boarding pass and board|is boarding — walk down the jet bridge/.test(out.prompt), `at the gate with boarding open the prompt is "${out.prompt}"`);
  });

  // board and ride to the other end
  AT.tFly = step((out) => {
    const mine = tk.list().find((x) => x.plane && tk.forPlane(x.plane).ok);
    const want = mine && mine.toId;
    const e = AT.pressE(); out.pressed = e.label;
    const f = T.getRidden();
    if (!f) { out.fail.push(`did not board (said ${JSON.stringify(e.said)})`); return; }
    out.to = f.toId; out.plane = f.plane.userData.planeName; out.ticketTo = want;
    AT.frames(40, 1 / 20);
    out.panel = (document.getElementById('hud-train') || {}).innerText.replace(/\s+/g, ' ');
    // height over the ground all the way: never under it, and it must really leave the ground
    let low = 1e9, high = -1e9;
    const secs = AT.until(() => { const p = f.plane.position, alt = p.y - T.heightAt(p.x, p.z); if (f.phase === 'fly') { low = Math.min(low, alt); high = Math.max(high, alt); } return !T.getRidden(); }, 1500, 1 / 20, 5);
    out.flightGameSec = secs; out.lowestOverGround = +low.toFixed(1); out.highestOverGround = Math.round(high);
    if (secs < 0) { out.fail.push('still in the air after 25 minutes'); return; }
    if (low < -1.5) out.fail.push(`the aeroplane went ${(-low).toFixed(1)} m under the ground`);
    if (high < 40) out.fail.push(`the aeroplane never climbed above ${Math.round(high)} m`);
    AT.frames(20);
    out.mode = T.mode;
    expect(out, T.mode === 'walk', 'not on foot after landing');
    // did it land where the ticket says?
    { const p = AT.pos(); let best = null, bd = 1e9; for (const id of [...T.PUBLIC_AIRPORTS.map((h) => h.id), 'ny']) { const A = hub(id); const d = Math.hypot(A.security.x - p.x, A.security.z - p.z); if (d < bd) { bd = d; best = id; } } out.landedAt = best; if (want && best !== want) out.fail.push(`landed at the wrong airport: the ticket says ${want}, this is ${best}`); }
    onFloor(out);
  });
  // board the way a player does now: walk down the jet bridge into the door, sit down, fly, and at the other end get
  // up and walk off onto that airport's jet bridge (gateops.js parks you at whichever gate is free there)
  AT.tBridgeFly = step((out) => {
    const k = tk.list().find((x) => x.plane && tk.forPlane(x.plane).ok);
    if (!k) { out.fail.push('no ticket whose aeroplane is boarding'); return; }
    const f = k.plane, want = k.toId, A = hub(f.atId), bz = A.bridgeAt && A.bridgeAt(f.gateIdx);
    out.plane = f.plane.userData.planeName; out.to = want;
    if (!bz || !bz.docked) { out.fail.push(`gate ${k.gate}: no jet bridge docked at the aeroplane`); return; }
    // (the 1 m walking grid of lib.js cannot always thread the sloping tunnel, whose walls stand 0.35 m off its 1.6 m
    // floor: if the walk stalls, the test steps onto the bridge's floor at the door and notes it, so the rest is tested)
    { const r = AT.walkTo(bz.door.x, bz.door.z, { near: 0.6 }); out.bridgeWalk = r.ok ? `${r.metres} m` : 'grid walk stalled: ' + r.why;
      if (!r.ok && T.getMode() !== 'cabin') { AT.place(bz.stepIn.x, bz.stepIn.z, bz.floor); out.bridgeWalk += '; placed in the cab, ' + AT.walkTo(bz.door.x, bz.door.z, { near: 0.5 }).ok; } }
    AT.frames(10);
    out.modeAboard = T.getMode();
    if (T.getMode() !== 'cabin') { out.fail.push(`walked to the door but not aboard (mode ${T.getMode()}, said ${JSON.stringify(AT.toasts.slice(-2))})`); return; }
    T.departCabin(f);                                   // (sitting down: what C does in the seat)
    let low = 1e9, high = -1e9, pushed = false;
    const secs = AT.until(() => {
      const p = f.plane.position, alt = p.y - T.heightAt(p.x, p.z);
      if (f.g && f.g.kind === 'push') pushed = true;
      if (f.phase === 'fly') { low = Math.min(low, alt); high = Math.max(high, alt); }
      return want === 'ny' ? T.getRidden() !== f : f.phase === 'park' && f.atId === want;   // (in New York you are put out at the terminal and the jet goes home)
    }, 1800, 1 / 20, 5);
    out.flightGameSec = secs; out.pushedBack = pushed; out.lowestOverGround = +low.toFixed(1); out.highestOverGround = Math.round(high);
    if (secs < 0) { out.fail.push(`not parked at ${want} after 30 minutes (phase ${f.phase}, ${f.g ? f.g.kind : 'air'})`); return; }
    expect(out, pushed, 'it never pushed back from the gate (gateops.js)');
    if (low < -1.5) out.fail.push(`the aeroplane went ${(-low).toFixed(1)} m under the ground`);
    if (high < 40) out.fail.push(`the aeroplane never climbed above ${Math.round(high)} m`);
    AT.frames(20);
    if (want === 'ny') { out.mode = T.getMode(); expect(out, T.getMode() === 'walk', 'not on foot in New York'); onFloor(out); return; }
    out.arrGate = f.gateIdx;
    expect(out, T.getMode() === 'cabin', `landed but not still in the cabin to walk off (mode ${T.getMode()})`);
    T.exitCabin(f);                                     // (getting up and stepping out of the door)
    AT.frames(10);
    const B = hub(want), bz2 = B.bridgeAt && B.bridgeAt(f.gateIdx);
    out.offOnBridge = !!(bz2 && bz2.docked);
    expect(out, out.offOnBridge, 'no jet bridge at the arrival gate: you came off on the apron side');
    onFloor(out);
    const asp = B.arrivalSpot(f.gateIdx);
    walk(out, 'up the jet bridge into the terminal', asp.x, asp.z, 2);
    out.landedAt = want;
  });
  // the part of a flight between the gate and take-off, for a picture
  AT.tBoardOnly = step((out) => { const e = AT.pressE(); out.pressed = e.label; const f = T.getRidden(); if (!f) { out.fail.push('did not board'); return; } AT.until(() => f.phase === 'fly' && f.plane.position.y - T.heightAt(f.plane.position.x, f.plane.position.z) > 60, 400); });

  // baggage claim, then out of the front doors
  AT.tClaim = step((out, id) => {
    const A = hub(id), s = T.suitcase;
    expect(out, s.state === 'belt' && s.hub === id, `the suitcase is not on a belt here (state ${s.state}, at ${s.hub})`);
    if (s.state !== 'belt') return;
    const c = A.claims[s.belt || 0];
    out.belt = (s.belt || 0) + 1;
    walk(out, 'baggage claim ' + out.belt, c.x, c.z, (c.S || 6) + 3.5);
    // stand by the belt and wait for the bag to come round
    const w = AT.until(() => /grab your suitcase/.test(T.getNearest() || ''), 120, 1 / 20, 4);
    if (w < 0) {
      const L = A.terminal.myBagLocal, [bx, bz] = L ? A.toWorld(L.x, L.z) : [0, 0];
      walk(out, 'the suitcase on the belt', bx, bz, 3.5);
    }
    out.prompt = AT.prompt();
    onFloor(out);
  });
  AT.tGrab = step((out, id) => {
    const e = AT.pressE(); out.pressed = e.label;
    expect(out, T.suitcase.state === 'none', `the suitcase did not come off the belt (prompt "${e.label}")`);
    const A = hub(id);
    walk(out, 'the way out to the curb', A.terminalFront.x, A.terminalFront.z, 3);
    onFloor(out);
  });

  // after the first leg of a connection: are you airside with the next boarding pass, and is the suitcase going on?
  AT.tConnect = step((out, id) => {
    const k = tk.from(id)[0];
    out.next = k && { no: k.no, to: k.toId, gate: k.gate, leavesIn: Math.round(k.depAbs - tk.nowAbs()) };
    expect(out, !!k, 'no ticket for the second leg after landing');
    expect(out, T.screened, 'not airside after landing: security again');
    out.suitcase = { state: T.suitcase.state, hub: T.suitcase.hub };
    expect(out, T.suitcase.state === 'checked' && T.suitcase.hub === id, `the suitcase is not checked through (state ${T.suitcase.state}, at ${T.suitcase.hub})`);
    expect(out, k && k.depAbs - tk.nowAbs() >= 14, 'less than 14 minutes to make the connection');
    onFloor(out);
  });

  // ---- New York International (one gate, no bag drop: the crew take the suitcase at the aeroplane)
  AT.tNyNoTicket = step((out) => {
    const A = T.nyAirport;
    T.setScreened(false);
    walk(out, 'New York security', A.security.x, A.security.z, 3);
    AT.frames(10);
    expect(out, !T.screened, 'New York security cleared you with no ticket');
    const f = T.airliners.find((a) => a.role === 'ny_from' && a.phase === 'park');
    if (!f) { out.fail.push('no aeroplane at New York'); return; }
    T.setScreened(true);
    walk(out, 'the aeroplane at the New York gate', f.plane.position.x, f.plane.position.z, 13);
    const e = AT.pressE(); out.gate = e.label; out.gateSaid = e.said;
    expect(out, !T.getRidden(), 'YOU BOARDED WITH NO TICKET at New York');
    expect(out, e.said.some((t) => /No ticket, no boarding/.test(t)), `New York did not say "No ticket, no boarding" (it said ${JSON.stringify(e.said)})`);
    T.setScreened(false);
  });
  AT.tNySecurity = step((out) => {
    const A = T.nyAirport;
    walk(out, 'New York security', A.security.x, A.security.z, 3);
    AT.frames(10);
    expect(out, T.screened, 'New York security did not clear you with a ticket');
    onFloor(out);
  });
  AT.tNyGate = step((out) => {
    const k = tk.from('ny')[0];
    if (!k) { out.fail.push('no ticket from New York any more'); return; }
    const f = T.airliners.find((a) => a.role === 'ny_from' && a.phase === 'park');
    if (!f) { out.fail.push('no aeroplane at New York'); return; }
    walk(out, 'the aeroplane at the New York gate', f.plane.position.x, f.plane.position.z, 13);
    onFloor(out);
    out.leavesIn = Math.round(k.depAbs - tk.nowAbs());
    if (!(k.plane && tk.forPlane(k.plane).ok)) { const e = AT.pressE(); out.early = { prompt: e.label, said: e.said }; expect(out, !T.getRidden(), 'boarded before boarding opened'); if (T.getRidden()) return; }
    AT.until(() => !tk.list().includes(k) || (k.plane && tk.forPlane(k.plane).ok), 700);
    if (!tk.list().includes(k)) { out.fail.push('the ticket was dropped while waiting at the gate'); return; }
    out.prompt = AT.prompt();
    expect(out, /show your boarding pass and board/.test(out.prompt), `at the New York gate with boarding open the prompt is "${out.prompt}"`);
  });
  // landed in New York: the suitcase comes with you (there is no claim hall there)
  AT.tNyArrived = step((out) => {
    onFloor(out);
    out.suitcase = { state: T.suitcase.state, hub: T.suitcase.hub, flying: T.suitcase.flying };
    expect(out, T.suitcase.state === 'none' && !T.suitcase.flying, `after landing in New York the suitcase is ${T.suitcase.state}`);
    const A = T.nyAirport, p = AT.pos();
    out.fromFront = Math.round(Math.hypot(p.x - A.terminalFront.x, p.z - A.terminalFront.z));
  });

  // ---- what a reload keeps: read after the page has been loaded again
  AT.tState = step((out) => {
    out.tickets = tk.list().map((k) => k.no + ' ' + k.from + ' to ' + k.to);
    out.suitcase = { ...T.suitcase };
    out.screened = T.screened;
  });
  // a checked suitcase whose ticket is gone: the desk hands it back
  AT.tBagBack = step((out, id) => {
    const A = hub(id), b = A.bagdrops[0];
    AT.place(A.terminalFront.x, A.terminalFront.z); AT.frames(20);
    walk(out, 'BAG DROP', b.x, b.z, 2.2);
    const e = AT.pressE(); out.pressed = e.label;
    expect(out, T.suitcase.state === 'carry', `the desk did not hand the suitcase back (prompt "${e.label}", said ${JSON.stringify(e.said)})`);
  });
  return 'trips ready';
})()
