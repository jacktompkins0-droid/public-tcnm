// dev/airport/side.js — the things round the airports that are not the airline trip: the rides (Skyway, island
// ferry, undersea subway, Alpine Tram, baggage stairs, sky lifts) and the things you press E at (shops, vending,
// lounges, sleep pod, information desk, controller). Runs in the page after lib.js; dev/airport/run-side.mjs calls it.
//
// A ride is taken from where its prompt stands: press E, let the game run until you are on foot again (or press E
// to get off when it has stopped for good), and report where you ended up and whether you stand on a floor.
(() => {
  const T = window.TCNM, AT = window.AT;
  const feet = () => { const p = AT.pos(); return { x: Math.round(p.x), y: +p.y.toFixed(2), z: Math.round(p.z), floor: +T.groundHeightAt(p.x, p.z, p.y + 0.6).toFixed(2), terrain: +T.heightAt(p.x, p.z).toFixed(2) }; };
  const find = (kind, where, n = 0) => T.bigAirportsFx.amenities.filter((a) => a.kind === kind && (!where || a.hubId === where || (a.airport || '').includes(where) || (a.label || '').includes(where)))[n];
  const standAt = (a) => { T.player.spawn(a.x, a.z); if (a.y != null) T.player.group.position.y = a.y; T.player.vel.set(0, 0, 0); T.player.onGround = true; if (T.mode !== 'walk') T.setMode('walk'); AT.frames(5); };
  const newErrors = (out) => { const e = AT.errors(); if (e.length > (AT._errSeen || 0)) { out.fail.push('page errors: ' + e.slice(AT._errSeen || 0).join(' | ')); AT._errSeen = e.length; } };

  AT.sList = () => { for (const h of T.PUBLIC_AIRPORTS) T.bigAirportsFx.byId[h.id].lanes; const n = {}; for (const a of T.bigAirportsFx.amenities) { const k = a.kind + ' @ ' + (a.hubId || a.airport || ''); n[k] = (n[k] || 0) + 1; } return n; };

  // press E at a thing and say what it did
  AT.sPress = (kind, where, n = 0) => {
    const out = { fail: [], kind, where };
    try {
      for (const h of T.PUBLIC_AIRPORTS) T.bigAirportsFx.byId[h.id].lanes;
      const a = find(kind, where, n);
      if (!a) { out.fail.push('there is no such thing'); return out; }
      standAt(a);
      out.at = feet();
      if (Math.abs(out.at.y - out.at.floor) > 0.4) out.fail.push(`its prompt is not on a floor: feet ${out.at.y}, floor ${out.at.floor}`);
      AT.takeToasts();
      const coins = T.coins;
      const e = AT.pressE(); out.prompt = e.label; out.said = e.said;
      AT.frames(5);
      out.coins = T.coins - coins;
      for (const id of ['store-menu', 'phone-overlay']) { const el = document.getElementById(id); if (el && getComputedStyle(el).display !== 'none') { out.opened = id + ': ' + el.innerText.replace(/\s+/g, ' ').slice(0, 160); el.style.display = 'none'; } }
      if (!out.prompt) out.fail.push('no prompt where the thing stands');
      else if (!out.said.length && !out.opened && T.mode === 'walk') out.fail.push('pressing E did nothing you can see');
      if (/Nothing happens/.test(out.said.join(' '))) out.fail.push('it says "Nothing happens"');
      if (T.mode !== 'walk') { out.mode = T.mode; T.setMode('walk'); }
    } catch (err) { out.fail.push('threw: ' + (err && err.stack || err)); }
    newErrors(out);
    return out;
  };

  // take a ride from its boarding prompt to the end
  AT.sRide = (kind, where, n = 0, maxSec = 900) => {
    const out = { fail: [], kind, where };
    try {
      for (const h of T.PUBLIC_AIRPORTS) T.bigAirportsFx.byId[h.id].lanes;
      const a = find(kind, where, n);
      if (!a) { out.fail.push('there is no such ride'); return out; }
      standAt(a);
      out.from = feet();
      AT.takeToasts();
      // a car or boat that is not in yet: wait for it as a player does (up to two game minutes)
      out.waitedGameSec = AT.until(() => /Press E/.test(T.getNearest() || ''), 120, 1 / 20, 10);
      if (/call the/.test(T.getNearest() || '')) { const c = AT.pressE(); out.called = c.label; out.calledSaid = c.said; out.cameAfterGameSec = AT.until(() => /ride the/.test(T.getNearest() || ''), 240, 1 / 20, 10); }   // the train is at the other end: call it and wait
      const e = AT.pressE(); out.prompt = e.label; out.said = e.said.slice();
      AT.frames(10);
      out.modeAfterE = T.mode;
      // (where you are in the world: aboard a car you are its child, and your own position does not change)
      const world = () => { const g = T.player.group; T.scene.updateMatrixWorld(true); const w = g.getWorldPosition(g.position.clone()); return { x: w.x, y: w.y, z: w.z }; };
      const p0 = world();
      let far = 0, lowest = 1e9, still = 0, last = world();
      const secs = AT.until(() => {
        const w = world(); far = Math.max(far, Math.hypot(w.x - p0.x, w.z - p0.z));
        lowest = Math.min(lowest, w.y - T.heightAt(w.x, w.z));
        still = Math.hypot(w.x - last.x, w.z - last.z) < 0.02 ? still + 1 : 0; last = w;
        return T.mode === 'walk' || still > 60;                    // off again, or stopped for 30 game seconds
      }, maxSec, 1 / 20, 10);
      out.rideGameSec = secs;
      if (T.mode !== 'walk') {                                     // stopped but still aboard: get off as a player does
        out.stoppedAboard = true;
        const e2 = AT.pressE(); out.offPrompt = e2.label; out.said.push(...e2.said);
        AT.frames(20);
        if (T.mode !== 'walk') { out.fail.push(`cannot get off: still "${T.mode}" after pressing E (prompt "${e2.label}")`); T.setMode('walk'); }
      }
      AT.frames(20);
      out.said.push(...AT.takeToasts());
      out.to = feet();
      out.moved = Math.round(Math.hypot(out.to.x - out.from.x, out.to.z - out.from.z, out.to.y - out.from.y));   // (a lift moves you up)
      out.farthest = Math.round(far);
      if (out.modeAfterE === 'walk' && out.moved < 5) out.fail.push(`pressing E did not take you anywhere (prompt "${out.prompt}")`);
      if (Math.abs(out.to.y - out.to.floor) > 0.4) out.fail.push(`after the ride you are not on a floor: feet ${out.to.y}, floor ${out.to.floor}`);
      if (out.to.y < out.to.terrain - 1.5 && out.to.floor < out.to.terrain - 1.5 && !/subway|under/i.test(kind)) out.fail.push('after the ride you are under the ground');
      out.instant = out.modeAfterE === 'walk' && out.moved >= 5;   // moved in one jump: no ride was shown
    } catch (err) { out.fail.push('threw: ' + (err && err.stack || err)); if (T.mode !== 'walk') T.setMode('walk'); }
    newErrors(out);
    return out;
  };
  return 'side ready';
})()
