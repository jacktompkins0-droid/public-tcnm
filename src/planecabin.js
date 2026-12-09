// planecabin.js — walking about inside an airliner, like inside the trains: down the aisle, into your seat, into the
// toilet at the front while the aeroplane is parked, and out of the front door onto the jet bridge when you land.
//
//   const cabin = createPlaneCabin({ toast })
//   cabin.enter(f, { mySeat, business, first, seed })  first: an upgraded ticket, seated at the front (its mySeat)   build the cabin (gfx/cabin.js) inside f.plane and stand you at the door
//   cabin.update(dt, wx, wz, { parked, doorOpen })  walk (world-space input); returns 'exit' when you step out of the door
//   cabin.sit() / cabin.stand()                 the nearest empty seat of your class, or get up
//   cabin.eye(out)                              where your eyes are, in the aeroplane's frame (first-person camera)
//   cabin.leave()                               take the cabin away again
//
// Everything is in the aeroplane's own frame, so it all moves with it in the air. The cabin is only ever built for the
// aeroplane you are in, and dropped when you leave it.
import * as THREE from 'three';
import { buildCabin } from './gfx/cabin.js';

const WALK = 1.5, RADIUS = 0.16;

export function createPlaneCabin({ toast }) {
  const S = { f: null, cab: null, P: null, x: 0, z: 0, seated: null, mySeat: null, cls: 'economy', first: false, lavK: 0, lavWarned: 0, bob: 0, flushT: 0 };

  function enter(f, o = {}) {
    if (S.f) leave();
    const c = f.plane.userData.cabin;
    if (!c) return false;
    S.cls = o.business ? 'business' : 'economy';
    S.first = !!o.first;
    const cab = buildCabin(c, { business: true, seed: o.seed || 1, mySeat: o.mySeat });
    // your seat: the one you were given if it is in this cabin, else a free one of your class near the middle
    const P = cab.plan;
    let mine = P.seats.find((s) => s.label === o.mySeat && s.cls === S.cls && !s.taken);
    if (!mine && S.first) {
      // First Class (a ticket upgraded on the phone): the front cabin, or the front row of a small aeroplane that has none
      if (!P.seats.some((s) => s.cls === 'business')) S.cls = 'economy';
      const front = P.seats.filter((s) => s.cls === S.cls && !s.taken).sort((p, q) => p.row - q.row);
      mine = P.seats.find((s) => s.label === o.mySeat && s.cls === S.cls && !s.taken) || front[0] || null;
    }
    if (!mine) {
      const free = P.seats.filter((s) => s.cls === S.cls && !s.taken);
      if (!free.length && S.cls === 'business') S.cls = 'economy';
      const pool = free.length ? free : P.seats.filter((s) => !s.taken);
      mine = pool[Math.floor(pool.length * 0.45)] || null;
    }
    S.mySeat = mine;
    f.plane.add(cab.group);
    const hump = f.plane.getObjectByName('hump'); if (hump) hump.visible = false;   // (a jumbo's upper deck reaches down into the main deck)
    S.f = f; S.cab = cab; S.P = P; S.seated = null; S.lavK = 0;
    S.x = P.hwAt(P.door0, 0.9) - 0.55; S.z = P.door0;
    if (o.atSeat && mine) sitIn(mine);
    return true;
  }
  function leave() {
    if (!S.f) return;
    S.f.plane.remove(S.cab.group);
    const hump = S.f.plane.getObjectByName('hump'); if (hump) hump.visible = true;
    S.cab.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    S.f = null; S.cab = null; S.P = null; S.seated = null;
  }

  // is the circle at (x, z) clear of every solid block (the toilet door only while it is shut)?
  function clear(x, z) {
    const P = S.P, r = RADIUS;
    if (z < P.bounds.zMin + r || z > P.bounds.zMax - r) return false;
    const hw = P.hwAt(z, 1.0) - 0.22;
    const atDoor = Math.abs(z - P.door0) < 0.4;
    if (x < -hw || (x > hw && !(atDoor && x < hw + 0.5))) return false;
    for (const b of P.solids) {
      if (b.tag === 'lavdoor' && S.lavK > 0.85) continue;
      if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false;
    }
    return true;
  }
  const inLav = () => { const L = S.P.lav; return S.x > L.x0 && S.x < L.x1 && S.z > L.z0 && S.z < L.z1; };

  function update(dt, wx, wz, st = {}) {
    if (!S.f) return null;
    const P = S.P, L = P.lav;
    // the toilet door slides open when you come up to it (only while parked; in the air the seat-belt sign is on)
    const nearLav = Math.abs(S.z - L.doorZ) < 0.9 && S.x < L.x1 + 1.0 && S.x > L.x0;
    const want = st.parked && (nearLav || inLav()) ? 1 : 0;
    S.lavK += Math.sign(want - S.lavK) * Math.min(Math.abs(want - S.lavK), dt * 2.2);
    S.cab.setLavOpen(S.lavK);
    S.cab.setDoorOpen(!!st.doorOpen);
    if (S.flushT > 0) S.flushT -= dt;
    if (S.seated) return null;
    const yaw = S.f.plane.rotation.y, cos = Math.cos(yaw), sin = Math.sin(yaw);
    const lx = wx * cos - wz * sin, lz = wx * sin + wz * cos;
    const moving = Math.hypot(lx, lz) > 0.01;
    if (moving) {
      const nx = S.x + lx * WALK * dt, nz = S.z + lz * WALK * dt;
      if (clear(nx, nz)) { S.x = nx; S.z = nz; }
      else if (clear(nx, S.z)) S.x = nx;
      else if (clear(S.x, nz)) S.z = nz;
      else if (!st.parked && nearLav && lx < 0 && performance.now() - S.lavWarned > 6000) { S.lavWarned = performance.now(); toast('🚻 The seat-belt sign is on: the toilet opens again when we are parked at the gate.', 4500); }
      S.bob += dt * 8;
    }
    // out of the front door, onto the jet bridge
    if (st.doorOpen && Math.abs(S.z - P.door0) < 0.4 && S.x > P.hwAt(P.door0, 0.9) - 0.12) return 'exit';
    return null;
  }

  function sitIn(s) {
    S.seated = s;
  }
  // sit in the nearest empty seat of your class within reach of where you stand (your own seat first)
  function sit() {
    if (!S.f || S.seated) return null;
    const P = S.P;
    let best = null, bd = 1e9;
    for (const s of P.seats) {
      const dz = Math.abs(s.z0 + 0.3 - S.z), dx = Math.abs(s.x - S.x);
      if (dz > 0.6 || dx > 1.8) continue;
      const d = dx + dz * 2 - (s === S.mySeat ? 1 : 0);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best) return { ok: false, msg: S.mySeat ? `💺 Your seat is ${S.mySeat.label}: ${wayTo(S.mySeat)}.` : '💺 Find an empty seat.' };
    if (best.cls !== S.cls && best.cls === 'business') return { ok: false, msg: `💺 ${best.label} is First Class: upgrade when you book (⬆ Upgrade on your phone) to sit at the front. Your seat is ${S.mySeat ? S.mySeat.label : 'further back'}.` };
    if (best.taken) {
      const free = P.seats.find((s) => s.z0 === best.z0 && !s.taken && s.cls === S.cls && Math.abs(s.x - S.x) < 1.8);
      if (!free) return { ok: false, msg: `💺 Someone is sitting in ${best.label}. ${S.mySeat ? 'Yours is ' + S.mySeat.label + ': ' + wayTo(S.mySeat) + '.' : ''}` };
      best = free;
    }
    sitIn(best);
    return { ok: true, seat: best };
  }
  // straight into your own seat (the crew sit you down for landing)
  function sitMine() {
    if (!S.f || S.seated) return;
    const s = S.mySeat && !S.mySeat.taken ? S.mySeat : S.P.seats.find((q) => !q.taken);
    if (s) sitIn(s);
  }
  function stand() {
    if (!S.seated) return;
    const P = S.P, s = S.seated;
    // step back out into the nearest aisle beside the row
    const sec = across(P, s);
    S.x = sec; S.z = s.z0 + 0.3;
    if (!clear(S.x, S.z)) for (let k = 1; k < 12 && !clear(S.x, S.z); k++) S.z += 0.1 * (k % 2 ? k : -k);
    S.seated = null;
  }
  // the aisle closest to seat s
  function across(P, s) {
    let best = 0, bd = 1e9;
    for (const x of aisleXs(P, s)) { const d = Math.abs(x - s.x); if (d < bd) { bd = d; best = x; } }
    return best;
  }
  function aisleXs(P, s) {
    const row = P.rows.find((r) => r.seats.includes(s));
    if (!row) return [0];
    const xs = [], seats = row.seats;
    for (let k = 0; k < seats.length - 1; k++) if (seats[k].g !== seats[k + 1].g) xs.push((seats[k].x + seats[k + 1].x) / 2);
    return xs.length ? xs : [0];
  }
  function wayTo(s) {
    const d = s.z0 + 0.3 - S.z, side = s.x > 0 ? 'on the left' : 'on the right';
    if (Math.abs(d) < 0.8) return `right here, ${side}`;
    return `${Math.abs(d) < 3 ? 'a few' : Math.round(Math.abs(d) / 0.8)} rows ${d > 0 ? 'toward the front' : 'further back'}, ${side}`;
  }

  // eyes in the aeroplane's frame: standing in the aisle, or sitting in the seat
  function eye(out) {
    const P = S.P;
    if (S.seated) return out.set(S.seated.x, P.floorY + (S.seated.cls === 'business' ? 1.26 : 1.22), S.seated.z0 + (S.seated.cls === 'business' ? 0.3 : 0.24));
    // keep the head under the curved lining: small cabins (turboprops) have under 1.9 m of headroom off-centre
    const r = P.rl(S.z), roof = P.yc(S.z) + Math.sqrt(Math.max(0, r * r - S.x * S.x));
    const y = Math.min(P.floorY + P.eyeStand, roof - 0.24);
    return out.set(S.x, y + Math.sin(S.bob) * 0.012, S.z);
  }
  function flush() {
    if (!S.f || !inLav()) return false;
    S.flushT = 1.5;
    toast(['🚽 Whoosh! The vacuum toilet flushes with a loud SHHHUP.', '🧼 You wash your hands. The little sink smells of lemon soap.', '🪞 You check your hair in the mirror. Looking good.'][Math.floor(Math.random() * 3)], 3500);
    return true;
  }
  function prompt(st = {}) {
    if (!S.f) return '';
    const mine = S.mySeat ? `Your seat: ${S.mySeat.label}${S.first ? ' (First Class)' : S.cls === 'business' ? ' (Business)' : ''}` : '';
    if (S.seated) return st.parked && st.arrived ? `${mine} · C — stand up, then walk out of the front door` : st.parked ? `💺 ${S.seated.label} · the crew are closing the doors… · C — stand up` : `✈ ${st.status || ''} · C — stand up and walk about · mouse — look out of the window`;
    if (inLav()) return '🚻 F — flush · wash your hands · walk out when you are done';
    const L = S.P.lav;
    if (st.parked && Math.abs(S.z - L.doorZ) < 1.2 && S.x < 0.6 && S.x > L.x1 - 0.2) return '🚻 The toilet: walk in (the door opens for you) · ' + mine;
    return `WASD — walk · C — sit down · ${mine}${st.arrived ? ' · the way out is the front door' : st.parked ? ' · the toilet is at the front' : ''}`;
  }

  return {
    enter, leave, update, sit, sitMine, stand, eye, flush, prompt,
    get plane() { return S.f; }, get seated() { return S.seated; }, get mySeat() { return S.mySeat; }, get cls() { return S.cls; }, get first() { return S.first; },
    get plan() { return S.P; }, get group() { return S.cab ? S.cab.group : null; }, get inLav() { return !!S.f && inLav(); }, get pos() { return { x: S.x, z: S.z }; },
    set pos(p) { S.x = p.x; S.z = p.z; },
  };
}
