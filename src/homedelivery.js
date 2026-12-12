// homedelivery.js — things you order online come to your door: the Four Seasons Mail Room (as before) or any of your
// mansions. Asked for by Michael on 9 Dec 2026: "when I order something there is delivery to most of my mansions. The
// mansions include the Aspen mansion, the Durango mansion, the Telluride mansion, and any mansions that are large."
//
// The address is picked once in the 📦 Orders app ("Deliver to") and kept (localStorage tcnm_ship_to_v1); every online
// shop that sends through the Four Seasons order desk (the Orders app, Big Mart.com and Red Store.com, the Rosso Racing app) uses
// it, and so can any other app (the River Shop app) through send().
//
// When a parcel for a mansion is ready, the carrier's van (GoFo, Fast Express, USPS, or a van another app hands over) pulls up
// where a van can stop for that house, and the courier wheels the parcel to the front door on a dolly, along the way a
// person really walks there: up the stair from Jack's Station, up the car lift from Jack's road, up the gondola at
// Aspen, by the valley helicopter to the Sky Mansion. The boxes stay by the door (saved in tcnm_porch_v1) until you
// walk up and press E; then they go in your backpack. If you are far away the parcel is simply waiting when you come.
//
//   const fx = createHomeDelivery({ scene, homes, toast, give })
//   fx.homes  [{ id, name, short, emoji }]          fx.address() / fx.setAddress(id)    fx.home(id)
//   fx.pickerHTML() / fx.bindPicker(el, repaint)      a "Deliver to" chooser for any phone app
//   fx.send(homeId, [{ id, name, emoji }], { carrier, van, look, words })   -> true when it is on its way
//     (van: a function that builds a van, or a van group, for a carrier that is not GoFo, Fast Express or USPS; false: the van is
//     standing there already, amazonvans.js; look: courier clothes)
//   fx.runTime(homeId) -> seconds from the van stopping to the courier back in it
//   fx.porch(homeId) -> parcels waiting           fx.collect(homeId)         fx.update(dt, x, y, z)    fx.near(x, z)
//   fx.state()  for tests
//
// A home: { id, name, short, emoji, door: [x, z], y, face, van: { x, z, yaw } | null, way: [[x, z] | [x, z, y] ...],
//   how }. `way` runs from the van's back doors to the door; a point with its own y is held at that height (a lift or a
// helicopter ride is two points at the same x, z), the rest stand on what is walkable there (groundHeightAt).
import * as THREE from 'three';
import { stopLegs, placeStop, runSecs, easeRun } from './roadleg.js';
import { groundHeightAt, meshHeightAt } from './world.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { buildCarrierVan, courierLook } from './gfx/carriervan.js';
import { buildHandTruck, carton } from './gfx/warehousekit.js';
import { CARRIERS } from './supplychain.js';

export const SHIP_KEY = 'tcnm_ship_to_v1';
export const PORCH_KEY = 'tcnm_porch_v1';
export const MAIL_ROOM = 'fourseasons';
const SEE = 380;                 // nearer than this when the parcel is ready: you see the van come
const SPEED = 1.6, LIFT_V = 1.4, PULL = 5, PULL_S = 14, PAUSE = 2.2;
const MAX_SHOWN = 9;

// ---------------------------------------------------------------- the places
// Each home's numbers were read off the game (docs/OVERHAUL.md "Deliveries to the mansions"); Jack's and the Collection
// Mansion come from their own builders so they follow if those move.
export function deliveryHomes({ jack, collection, lift, glass = [] } = {}) {
  const H = [{ id: MAIL_ROOM, name: 'Four Seasons Mail Room, Austin', short: 'Four Seasons', emoji: '🏨', mailRoom: true }];
  if (jack && jack.door && jack.station) {
    // the van stops at the end of Jack's road beside Jack's Station; the courier climbs the long stair to the front door
    const d = jack.door, zs = Math.sign(d.z - jack.station.z) || 1;            // (the door is 2 m out from the glass front)
    H.push({ id: 'jack', name: "Jack's Mansion, Durango", short: "Jack's Mansion", emoji: '🏡',
      door: [d.x + 3.8, d.z + zs * 1.1], y: d.y, face: Math.PI, van: jack.van || null, way: jack.way || null,
      how: "up the stair from Jack's Station" });
  }
  if (collection && collection.door && lift) {
    const d = collection.door;
    H.push({ id: 'collection', name: "Jack's Collection Mansion, Durango", short: 'Collection Mansion', emoji: '🏛️',
      door: [d.x + 2.6, d.z - 3.4], y: d.y, face: -Math.PI / 2, van: lift.van, way: [...lift.way, [d.x - 1.5, d.z - 3.4], [d.x + 0.8, d.z - 3.4]],
      how: 'up the car lift from Jack\'s road', sorter: true });
  }
  H.push(
    // Jack's Aspen Lodge on its peak: the van stops below the gondola's valley station (its platform stands 3 m up on the
    // old shelf), the courier rides the gondola up with the parcel and wheels it across the terrace
    { id: 'aspen', name: "Jack's Aspen Lodge, Aspen", short: 'Aspen Lodge', emoji: '🏔️',
      door: [-635.8, 1396.6], y: 112.05, face: Math.PI,
      van: { x: -1004, z: 1375.5, yaw: Math.PI / 2 }, way: [[-1007.6, 1375.5, 'ride'], [-1004, 1386, 'ride'], [-660, 1401, 'ride'], [-660, 1398], [-645, 1396.6], [-637.4, 1396.6]],
      how: 'up the gondola from the valley station' },
    // the Sky Mansion above Telluride: the van meets the helicopter at the valley pad, the helicopter takes the parcel up
    { id: 'sky', name: 'Sky Mansion, Telluride', short: 'Sky Mansion', emoji: '🚁',
      door: [-3945.8, -1719.2], y: null, face: 0,
      van: { x: -3676, z: -1478, yaw: Math.PI / 2 }, way: [[-3679.6, -1478], [-3690, -1473], [-3690, -1470, 'ride'], [-3976, -1704, 'ride'], [-3966, -1712], [-3950, -1719.2], [-3947.6, -1719.2]],
      how: 'up in the helicopter from the valley pad' },
  );
  // the big glass mansions by the little airports: the van stops beside the terrace, the courier walks round the pool
  glass.forEach((g, i) => {
    const c = Math.cos(g.yaw), s = Math.sin(g.yaw), W = (lx, lz) => [g.x + lx * c + lz * s, g.z - lx * s + lz * c];
    const [dx, dz] = W(2.6, 4.1), fy = groundHeightAt(dx, dz, 400);
    // the van stands beside the terrace: east, west or in front past the pool, wherever the ground is level and nearest
    // the terrace's height (some of these houses sit on a slope)
    const SIDES = [
      { at: [21.5, 2], dir: [0, -1], way: [[21.5, 5.6], [16.6, 5.6], [15.8, 5.6], [5.8, 4.6], [4.0, 4.6]], pile: [2.6, 4.1] },
      { at: [-21.5, 2], dir: [0, -1], way: [[-21.5, 5.6], [-16.6, 5.6], [-15.8, 5.6], [-5.8, 4.6], [-4.0, 4.6]], pile: [-2.6, 4.1] },
      { at: [10, 19.5], dir: [-1, 0], way: [[13.6, 18.3], [13.6, 15.4], [6.6, 13.2], [6.6, 4.6], [4.0, 4.6]], pile: [2.6, 4.1] },
    ];
    const score = (sd) => { const hs = [-3, 0, 3].map((k) => { const [x, z] = W(sd.at[0] + sd.dir[0] * k, sd.at[1] + sd.dir[1] * k); return meshHeightAt(x, z); });
      return Math.abs(fy - 0.5 - (hs[0] + hs[1] + hs[2]) / 3) + 4 * (Math.max(...hs) - Math.min(...hs)); };
    const sd = SIDES.reduce((a, q) => (score(q) < score(a) ? q : a), SIDES[0]);
    const [vx, vz] = W(...sd.at), dwx = sd.dir[0] * c + sd.dir[1] * s, dwz = -sd.dir[0] * s + sd.dir[1] * c;
    H.push({ id: 'glass_' + i, name: g.name, short: g.name, emoji: '🏠', glass: true,
      door: W(...sd.pile), y: fy, face: g.yaw,
      van: { x: vx, z: vz, yaw: Math.atan2(dwx, dwz) }, way: sd.way.map((q) => W(...q)),
      how: 'from the drive beside the terrace' });
  });
  return H;
}

// ---------------------------------------------------------------- the service
export function createHomeDelivery({ scene, homes, toast = () => {}, give = () => {} }) {
  const byId = Object.fromEntries(homes.map((h) => [h.id, h]));
  let ship = MAIL_ROOM; try { const v = localStorage.getItem(SHIP_KEY); if (v && byId[v]) ship = v; } catch (e) { /* first visit */ }
  let porchSave = {}; try { porchSave = JSON.parse(localStorage.getItem(PORCH_KEY) || '{}') || {}; } catch (e) { porchSave = {}; }
  const savePorch = () => { try { localStorage.setItem(PORCH_KEY, JSON.stringify(porchSave)); } catch (e) { /* this visit only */ } };
  const root = new THREE.Group(); root.name = 'home-delivery'; scene.add(root);
  const amen = [];
  const yOf = (h) => { if (h.y == null) h.y = groundHeightAt(h.door[0], h.door[1], 400); return h.y; };

  // the boxes by each door, and the E to take them in
  for (const h of homes) {
    if (h.mailRoom) continue;
    h.pile = new THREE.Group(); h.pile.name = 'porch-' + h.id; root.add(h.pile); h.pileBuilt = false;
    h.a = { x: h.door[0], z: h.door[1], r: 2.6, on: false, label: '', use: () => collect(h.id) };
    amen.push(h.a);
    h.queue = []; h.run = null;
  }
  function pileUp(h) {
    const n = (porchSave[h.id] || []).length, y = yOf(h);
    h.pile.position.set(h.door[0], y, h.door[1]); h.pile.rotation.y = h.face || 0;
    while (h.pile.children.length < Math.min(n, MAX_SHOWN)) {
      const k = h.pile.children.length, b = carton(k);
      b.position.set(((k % 3) - 1) * 0.5, 0.17 + Math.floor(k / 3) * 0.34, (Math.floor(k / 3) % 2) * 0.06); b.rotation.y = (k * 0.37) % 0.3 - 0.15;
      h.pile.add(b);
    }
    while (h.pile.children.length > Math.min(n, MAX_SHOWN)) h.pile.remove(h.pile.children[h.pile.children.length - 1]);
    h.a.y = y; h.a.on = n > 0;
    h.a.label = `📦 Press E — take in your ${n === 1 ? 'parcel' : n + ' parcels'} (${(porchSave[h.id] || []).slice(0, 3).map((p) => p.emoji).join(' ')}${n > 3 ? ' …' : ''})`;
  }
  homes.forEach((h) => { if (!h.mailRoom) pileUp(h); });

  function collect(id) {
    const h = byId[id], got = porchSave[id] || [];
    if (!h || !got.length) return false;
    for (const p of got) give(p.id);
    delete porchSave[id]; savePorch(); pileUp(h);
    toast(`📦 You take in ${got.length === 1 ? 'your parcel' : `${got.length} parcels`} at ${h.short}: ${got.map((p) => p.emoji + ' ' + p.name).join(', ')} ${got.length > 1 ? 'are' : 'is'} in your backpack.${h.sorter ? ' The sorting stand in the lobby puts each thing in its own room.' : ''}`, 7500);
    return true;
  }
  function land(h, parcels) {
    porchSave[h.id] = [...(porchSave[h.id] || []), ...parcels.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji }))];
    savePorch(); pileUp(h);
  }

  // ---- a run: the van pulls in, the courier wheels the boxes to the door, comes back, the van goes
  function makeRun(h, job, px, pz) {
    const carrier = job.opts.carrier || 'fedex', known = !!CARRIERS[carrier];
    const v0 = job.opts.van, van = v0 === false ? null : typeof v0 === 'function' ? v0() : v0 && v0.isObject3D ? v0 : buildCarrierVan(known ? carrier : 'fedex', { fixed: true });     // (another app's van: a builder, or a ready group; false: the van is there already, amazonvans.js)
    const g = new THREE.Group(); g.name = 'home-delivery-run-' + h.id; root.add(g);
    const rig = makeRig(); dressRig(rig, job.opts.look || courierLook(known ? carrier : 'fedex', h.id.length)); rig.root.scale.setScalar(0.63);
    const man = new THREE.Group(); man.add(rig.root); g.add(man);
    const dolly = buildHandTruck(3); dolly.group.position.set(0, 0, 0.62); man.add(dolly.group);
    if (h.van && van) { van.rotation.y = h.van.yaw; g.add(van); }
    const { legs, L } = legsOf(h);
    // the van drives in from out of sight and away out of sight again (roadleg.js: along the roads where they reach, or the
    // longest clear run along its own line), not just 14 m in and out
    const road = h.van && van ? stopLegs({ x: h.van.x, z: h.van.z, fx: Math.sin(h.van.yaw), fz: Math.cos(h.van.yaw) }) : null;
    return { h, job, g, van, rig, man, dolly, legs, oneWay: L, t: 0, y: yOf(h), landed: false, vanY: h.van ? meshHeightAt(h.van.x, h.van.z) : 0,
      road, IN: road ? runSecs(road.inP.L) : PULL, OUT: road ? runSecs(road.outP.L) : PULL };
  }
  // the way as legs: walk, or ride (lift, gondola, helicopter: the courier is carried, then gets off)
  function legsOf(h) {
    const pts = (h.way || []).map((p) => ({ x: p[0], z: p[1], ride: p[2] === 'ride' }));
    const legs = []; let L = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), ride = a.ride && b.ride;
      const t = ride ? Math.max(6, len / 22) : len / SPEED;                                     // (a ride takes its own time)
      legs.push({ a, b, len, ride, t }); L += t;
    }
    return { legs, L };
  }
  // seconds from the van stopping to the courier back in it (amazonvans.js keeps the van there that long)
  const runTime = (id) => { const h = byId[id]; return h && !h.mailRoom ? PULL + 2 * legsOf(h).L + PAUSE + PULL : 0; };
  function at(run, t, out) {                              // where the courier is t seconds along the way out
    for (const l of run.legs) {
      if (t <= l.t) { const k = l.t ? t / l.t : 1; out.x = l.a.x + (l.b.x - l.a.x) * k; out.z = l.a.z + (l.b.z - l.a.z) * k; out.ride = l.ride ? l : null; out.k = k; out.yaw = Math.atan2(l.b.x - l.a.x, l.b.z - l.a.z); return out; }
      t -= l.t;
    }
    const l = run.legs[run.legs.length - 1]; out.x = l.b.x; out.z = l.b.z; out.ride = null; out.yaw = Math.atan2(l.b.x - l.a.x, l.b.z - l.a.z); return out;
  }
  const _p = { x: 0, z: 0, yaw: 0, ride: null, k: 0 };
  function step(run, dt) {
    run.t += dt;
    const h = run.h, T1 = run.IN, T2 = T1 + run.oneWay, T3 = T2 + PAUSE, T4 = T3 + run.oneWay, T5 = T4 + run.OUT;
    const t = run.t;
    if (h.van && run.van && run.road) {                  // in from out of sight, stop, and away out of sight
      if (t < T1) placeStop(run.van, run.road, 'in', easeRun(t, T1));
      else if (t < T4) placeStop(run.van, run.road, 'in', 1);
      else placeStop(run.van, run.road, 'out', easeRun(t - T4, run.OUT));
      const w = run.van.userData.wheels; if (w && (t < T1 || t >= T4)) for (const q of w) q.rotation.x += dt * 25;
    }
    let moving = false, loaded = true;
    if (t < T1) { run.man.visible = false; }
    else if (t < T2) { at(run, t - T1, _p); moving = !_p.ride; run.man.visible = true; }
    else if (t < T3) { at(run, run.oneWay, _p); loaded = false; if (!run.landed) { run.landed = true; land(h, run.job.parcels); } }
    else if (t < T4) { at(run, run.oneWay - (t - T3), _p); _p.yaw += Math.PI; loaded = false; moving = !_p.ride; }
    else run.man.visible = false;
    if (run.man.visible) {
      const y = _p.ride ? null : groundHeightAt(_p.x, _p.z, (run.lastY ?? run.y) + 0.9);
      // riding: carried up or down between the two ends of the ride, at the height each end stands at
      if (_p.ride) { const l = _p.ride; l.ya ??= groundHeightAt(l.a.x, l.a.z, 2000); l.yb ??= groundHeightAt(l.b.x, l.b.z, 2000); run.man.visible = false; run.lastY = l.ya + (l.yb - l.ya) * _p.k; }
      else run.lastY = run.lastY == null || Math.abs(y - run.lastY) < 0.45 ? y : run.lastY + Math.sign(y - run.lastY) * Math.min(Math.abs(y - run.lastY), 2.2 * dt);
      run.man.position.set(_p.x, run.lastY, _p.z); run.man.rotation.y = _p.yaw;
      run.dolly.setBoxes(loaded ? Math.min(3, run.job.parcels.length) : 0); run.dolly.tilt(moving ? 0.42 : 0);
      animateHuman(run.rig, { speed: moving ? SPEED : 0 }, dt);
    }
    return t >= T5;
  }
  const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
  function endRun(h) { const r = h.run; if (!r) return; if (!r.landed) land(h, r.job.parcels); root.remove(r.g); h.run = null; }

  // ---- send: a parcel (or a few) for one home
  function send(id, parcels, opts = {}) {
    const h = byId[id];
    if (!h || h.mailRoom || !parcels || !parcels.length) return false;
    h.queue.push({ parcels: parcels.map((p) => ({ id: p.id, name: p.name || p.id, emoji: p.emoji || '📦' })), opts });
    const who = (CARRIERS[opts.carrier] || {}).name || opts.carrierName || (opts.carrier ? opts.carrier[0].toUpperCase() + opts.carrier.slice(1) : 'The courier');
    toast(opts.words || `📦 ${who} is bringing ${parcels.map((p) => (p.emoji || '📦') + ' ' + (p.name || p.id)).join(', ')} to ${h.short}, ${h.how}. It will be waiting by the front door.`, 7500);
    return true;
  }
  let px0 = 0, pz0 = 0;
  function update(dt, px, py, pz) {
    px0 = px; pz0 = pz;
    for (const h of homes) {
      if (h.mailRoom) continue;
      const far = Math.hypot(h.door[0] - px, h.door[1] - pz) > SEE + 120 && (!h.van || Math.hypot(h.van.x - px, h.van.z - pz) > SEE + 120);
      if (h.run && far) endRun(h);
      if (!h.run && h.queue.length) {
        const job = h.queue.shift();
        const near = Math.hypot(h.door[0] - px, h.door[1] - pz) < SEE || (h.van && Math.hypot(h.van.x - px, h.van.z - pz) < SEE);
        if (near && h.way && h.way.length > 1) h.run = makeRun(h, job, px, pz);
        else land(h, job.parcels);
      }
      if (h.run && step(h.run, dt)) endRun(h);
      h.pile.visible = Math.hypot(h.door[0] - px, h.door[1] - pz) < SEE;
    }
  }

  // ---- the "Deliver to" chooser
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function setAddress(id) { if (!byId[id]) return false; ship = id; try { localStorage.setItem(SHIP_KEY, id); } catch (e) { /* this visit */ } return true; }
  function pickerHTML() {
    const main = homes.filter((h) => !h.glass), glass = homes.filter((h) => h.glass);
    const opt = (h) => `<option value="${esc(h.id)}"${h.id === ship ? ' selected' : ''}>${h.emoji} ${esc(h.name)}${(porchSave[h.id] || []).length ? ` (${porchSave[h.id].length} waiting)` : ''}</option>`;
    return `<div class="hd-pick" style="margin:8px 12px;padding:10px 12px;border-radius:12px;background:#1f2a1f;border:1px solid #30d158">
      <div style="font:600 13px sans-serif;color:#30d158;margin-bottom:6px">🚚 DELIVER TO</div>
      <select class="hd-select" style="width:100%;padding:8px;border-radius:8px;background:#2c2c2e;color:#fff;border:1px solid #48484a;font:600 14px sans-serif">
        <optgroup label="Your homes">${main.map(opt).join('')}</optgroup>${glass.length ? `<optgroup label="Glass mansions by the airfields">${glass.map(opt).join('')}</optgroup>` : ''}
      </select>
      <div style="color:#8e8e93;font-size:12px;margin-top:6px">${esc(byId[ship].mailRoom ? 'Collect it at the Mail Room counter in the hotel lobby.' : `The courier brings it ${byId[ship].how} and leaves it by the front door. Walk up and press E to take it in.`)}</div></div>`;
  }
  function bindPicker(el, repaint) {
    el.querySelectorAll('.hd-select').forEach((s) => s.addEventListener('change', () => { setAddress(s.value); toast(`🚚 Deliveries now go to ${byId[ship].name}.`, 3500); if (repaint) repaint(); }));
  }

  return {
    homes: homes.map((h) => ({ id: h.id, name: h.name, short: h.short, emoji: h.emoji })), home: (id) => byId[id] || null,
    address: () => ship, setAddress, pickerHTML, bindPicker, send, collect, update, runTime,
    porch: (id) => (porchSave[id] || []).map((p) => ({ ...p })),
    near: (x, z) => amen.filter((a) => a.on && Math.abs(a.x - x) < 20 && Math.abs(a.z - z) < 20),
    state: () => ({ address: ship, homes: homes.filter((h) => !h.mailRoom).map((h) => ({ id: h.id, door: h.door.map((v) => +v.toFixed(1)), y: +yOf(h).toFixed(2), porch: (porchSave[h.id] || []).length, queued: h.queue.length,
      run: h.run ? { t: +h.run.t.toFixed(1), oneWay: +h.run.oneWay.toFixed(1), landed: h.run.landed, courier: h.run.man.visible ? [+h.run.man.position.x.toFixed(1), +h.run.man.position.y.toFixed(1), +h.run.man.position.z.toFixed(1)] : null,
        van: h.van && h.run.van ? [+h.run.van.position.x.toFixed(1), +h.run.van.position.y.toFixed(1), +h.run.van.position.z.toFixed(1)] : null } : null })) }),
  };
}
