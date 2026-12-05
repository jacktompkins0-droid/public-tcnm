// dev/airport/misc.js — smaller airport checks, run in the page after lib.js and trips.js:
//   node dev/airport/session.mjs js dev/airport/lib.js ; js dev/airport/trips.js ; js dev/airport/misc.js ; run "AT.mLounge('hub_austin')" …
// AT.mLounge(hub)   the badge lounge: the walls are solid, the door stays shut without the badges and opens with them
// AT.mSleep(hub)    the sleep pod with a ticket: you are woken when boarding opens, the ticket is still good
// AT.mClock(hub)    with the sky running, times are clock times; with the sky held they are "in N min"
// AT.mGmenu(hub)    the G menu with a suitcase on a belt: part 1 opens it; AT.mGmenu2() reads it and uses the entry
(() => {
  const T = window.TCNM, AT = window.AT, tk = T.tickets;
  const hub = (id) => T.bigAirportsFx.byId[id];
  const BF = () => (T.badges ? T.badges() : null);
  const am = (id, kind) => T.bigAirportsFx.amenities.find((a) => a.hubId === id && a.kind === kind);
  const wrap = (fn) => (...a) => { const out = { fail: [] }; try { fn(out, ...a); } catch (e) { out.fail.push('threw: ' + (e && e.stack || e)); } const errs = AT.errors(); if (errs.length > (AT._errSeen || 0)) { out.fail.push('page errors: ' + errs.slice(AT._errSeen || 0).join(' | ')); AT._errSeen = errs.length; } return out; };
  const stand = (a) => { AT.place(a.x, a.z, hub(a.hubId).gateDoors[0] && AT.pos().y); AT.frames(8); };

  AT.mLounge = wrap((out, id, kind = 'lounge10') => {
    hub(id).lanes;
    const door = am(id, kind), inside = T.bigAirportsFx.amenities.find((a) => a.hubId === id && a.kind === 'loungeout' && Math.hypot(a.x - door.to.x, a.z - door.to.z) < 0.5);
    if (!door || !inside) { out.fail.push('no lounge door here'); return; }
    // get to the door on foot from the nearest gate
    const g = hub(id).gateDoors[2];
    T.setScreened(true); AT.place(g.x, g.z); AT.frames(10);
    const w = AT.walkTo(door.x, door.z, { near: 1.0 }); out.walkToDoor = w.ok ? `${w.metres} m` : 'FAILED ' + w.why;
    if (!w.ok) { out.fail.push('could not walk to the lounge door: ' + w.why); return; }
    // the room is closed: there is no way in on foot
    const w2 = AT.walkTo(inside.x, inside.z, { near: 0.6 }); out.walkIn = w2.ok ? 'WALKED IN' : 'no way in (' + w2.why + ')';
    if (w2.ok) out.fail.push('you can walk into the lounge without the door opening');
    AT.walkTo(door.x, door.z, { near: 1.0 });
    const have = BF() ? BF().list.filter((b) => BF().earned(b.id)).length : null; out.badges = have;
    let e = AT.pressE(); out.shut = { prompt: e.label, said: e.said };
    const p0 = AT.pos();
    if (Math.hypot(p0.x - inside.x, p0.z - inside.z) < 1 && have != null && have < 10) out.fail.push('the door opened without the badges');
    if (!/stays shut/.test(e.said.join(' ')) && have != null && have < 10) out.fail.push('the door did not say why it stays shut');
    // now with the badges (the test says every badge is earned)
    if (!BF()) { out.fail.push('cannot reach the badges to test the open door'); return; }
    const bf = BF(), real = bf.earned; bf.earned = () => true;
    try {
      AT.walkTo(door.x, door.z, { near: 1.0 });
      e = AT.pressE(); out.open = { prompt: e.label, said: e.said };
      AT.frames(10);
      const p = AT.pos(); out.inside = { x: +p.x.toFixed(1), y: p.y, z: +p.z.toFixed(1), floor: +T.groundHeightAt(p.x, p.z, p.y + 0.6).toFixed(2) };
      if (Math.hypot(p.x - inside.x, p.z - inside.z) > 1.2) out.fail.push('with the badges the door did not let you in');
      if (Math.abs(p.y - out.inside.floor) > 0.35) out.fail.push('inside the lounge you are not on the floor');
      out.promptInside = AT.prompt();
    } finally { bf.earned = real; }
  });
  AT.mLoungeOut = wrap((out) => { const p0 = AT.pos(); const e = AT.pressE(); out.pressed = e.label; out.said = e.said; AT.frames(10); const p = AT.pos(); out.moved = +Math.hypot(p.x - p0.x, p.z - p0.z).toFixed(1); if (out.moved < 2) out.fail.push('could not leave the lounge'); });

  AT.mSleep = wrap((out, id) => {
    hub(id).lanes;
    for (const k of tk.list().slice()) tk.cancel(k.id);
    const pod = am(id, 'sleeppod'); if (!pod) { out.fail.push('no sleep pod here'); return; }
    const row = tk.timetable({ fromId: id, horizon: 200 }).find((r) => r.depAbs - tk.nowAbs() > 70);
    tk.book(row);
    const k = tk.from(id)[0], before = tk.nowAbs();
    out.ticket = `${k.no} to ${k.to}, leaves in ${Math.round(k.depAbs - before)} min`;
    AT.place(pod.x, pod.z); AT.frames(8); AT.takeToasts();
    const e = AT.pressE(); out.prompt = e.label; out.said = e.said;
    AT.frames(20);
    out.sleptMin = Math.round(tk.nowAbs() - before);
    out.leavesInAfter = Math.round(k.depAbs - tk.nowAbs());
    if (!tk.list().includes(k)) out.fail.push('the ticket was lost while you slept');
    if (out.sleptMin < 5) out.fail.push('the sleep pod did not let you sleep with ' + out.ticket);
    if (out.leavesInAfter < 20 || out.leavesInAfter > 27) out.fail.push(`you were woken with ${out.leavesInAfter} min to go, not when boarding opens (25)`);
    const e2 = AT.pressE(); out.again = e2.said;                 // boarding is open now: no more napping
    if (Math.round(k.depAbs - tk.nowAbs()) < out.leavesInAfter - 2) out.fail.push('a second nap ate into boarding time');
    tk.cancel(k.id);
  });

  AT.mClock = wrap((out, id) => {
    for (const k of tk.list().slice()) tk.cancel(k.id);
    T.weatherFx.setSky('auto'); AT.frames(5);
    const row = tk.timetable({ fromId: id, horizon: 120 }).find((r) => r.depAbs - tk.nowAbs() > 40);
    AT.takeToasts(); tk.book(row); out.running = AT.takeToasts()[0] || '';
    if (!/leaves at \d{1,2}:\d\d (AM|PM)/.test(out.running)) out.fail.push('with the sky running the booking does not give a clock time');
    out.clock = (document.querySelector('#hud-time, #hud-clock') || {}).innerText || '';
    const t0 = tk.nowAbs(); AT.frames(200, 1 / 20); out.tenSecondsIsMin = +(tk.nowAbs() - t0).toFixed(2);
    T.weatherFx.setSky('day'); AT.frames(5);
    const k = tk.list()[0];
    out.heldGate = tk.at(k.depAbs);
    if (!/^in \d/.test(out.heldGate)) out.fail.push('with the sky held the time is not given as "in N min"');
    const t1 = tk.nowAbs(); AT.frames(200, 1 / 20); out.heldTenSecondsIsMin = +(tk.nowAbs() - t1).toFixed(2);
    if (out.heldTenSecondsIsMin < 1.5) out.fail.push('the ticket clock stands still while the sky is held');
    tk.cancel(k.id);
  });

  // G menu, part 1: put a suitcase on a belt at `id` (as after a flight), stand far away, press G
  AT.mGmenu = wrap((out, id) => {
    const A = hub(id); A.lanes;
    const c = T.suitcase; c.items.length = 0; c.items.push('city:AUSTIN'); c.state = 'belt'; c.hub = id; c.belt = 0; c.flying = false; A.terminal.putMyBag(0);
    AT.place(A.terminalFront.x + 60, A.terminalFront.z + 60); AT.frames(30);
    out.from = AT.pos();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG', key: 'g', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyG', key: 'g', bubbles: true }));
    AT.frames(5);                                                // (the suitcase entry is added on the next frame)
  });
  AT.mGmenu2 = wrap((out, id) => {
    const list = document.getElementById('tp-list');
    out.menuOpen = !!list && getComputedStyle(list).display !== 'none' && list.offsetParent !== null;
    out.entries = list ? list.children.length : 0;
    const b = list && list.querySelector('[data-luggage]');
    out.entry = b ? b.innerText.replace(/\s+/g, ' ') : null;
    if (!out.menuOpen) out.fail.push('G did not open the teleport menu with a suitcase on a belt');
    if (!b) { out.fail.push('the menu has no "Your suitcase" entry'); return; }
    b.click(); AT.frames(20);
    const A = hub(id), cl = A.claims[0], p = AT.pos();
    out.toClaim = Math.round(Math.hypot(p.x - cl.x, p.z - cl.z));
    out.at = { ...p, floor: +T.groundHeightAt(p.x, p.z, p.y + 0.6).toFixed(2) };
    if (out.toClaim > 25) out.fail.push(`"Your suitcase" left you ${out.toClaim} m from the claim belt`);
    if (Math.abs(p.y - out.at.floor) > 0.4) out.fail.push('after it you are not on a floor');
    const c = T.suitcase; A.terminal.putMyBag(-1); c.state = 'none'; c.items.length = 0; c.hub = null;
    for (const el of document.querySelectorAll('#tp-menu, #teleport-menu')) el.style.display = 'none';
  });
  return 'misc ready';
})()
