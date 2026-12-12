// cardealers.js — buy a Porsche, a Lamborghini or a Papaya Racing on your phone (one app each), a flatbed brings it to the
// mansion you pick, and from then on that model is in the 🚗 Drive menu as many times as you like (Michael, 10 Dec 2026).
// The cars and what you own are in dealercat.js; the models are the shared road-car builder's types (gfx/roadcar.js:
// p911, gt3rs, p918, taycan, cayenne, temerario, revuelto, urus, artura, m750s, w1).
//
// Where a car stands at a home is worked out the first time one is delivered there, from the home's anchor (the spot
// where parcel vans stop, or the F1 garage's apron on the two mountain tops): the nearest spot where a car fits clear
// of every blocker, the rails and steep ground, with a 45 m straight run in front of it that the flatbed fits along (it
// backs down that run, tips its deck, lets the car roll off, and drives away up it). Three cars stand side by side.
// If no spot with a run is clear, the nearest spot a car fits is used and the car is simply there.
// If you are more than SEE metres from the home when you buy, the car is just waiting for you when you come.
//
//   const fx = createCarDealers({ scene, cars, buildCar, homes, toast, isDriving, defaultHome })
//   fx.env.charge(merchant, coins, onPaid, label)   how it is paid (main.js: Phone Pay); a test may swap it
//   (a car is made like any shop thing: stockRule says when one is out, which ship is late and when it is back)
//   fx.order(id, paint, home)    buy one; fx.update(dt, px, pz)
//   fx.driveOptions()            the owned models for the Drive menu: [{ model, color, name, label, brand }]
//   fx.spots(home)  fx.state()  fx.finishNow()   for tests
import * as THREE from 'three';
import { BLOCKERS, meshHeightAt, heightAt, groundHeightAt, railsNear } from './world.js';
import { buildTowTruck } from './gfx/towtruck.js';
import { leg, legHeights, placeOnLeg, runSecs, easeRun } from './roadleg.js';
import { registerPhoneApp } from './phone.js';
import { stockRefusal, stockBought } from './stockrule.js';
import { BRANDS, BRAND_IDS, CAR_BY_ID, PAINT_BY_ID, SLOTS_PER_HOME, carsOf, paintsOf, createGarage } from './dealercat.js';

const SAVE = 'tcnm_dealer_cars_v1';
const SEE = 420;                                   // m: nearer than this and you see the flatbed come
const CAR = { hw: 1.25, hl: 2.75 }, TRUCK = { hw: 1.4, hl: 4.7 };   // footprints with a margin (half sizes)
const BACK = 9.85;                                 // m from the car's middle to the flatbed's middle when it lets it off
const RUN = 36;                                    // m the flatbed backs in (and drives out again)
const GAP = 3.1;                                   // m between cars standing side by side
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

// ---- is there room? (the same tests the River Shop vans use to find a kerb, amazonnpc.js)
function solidAt(x, z, y, pad = 0.2) {
  for (let i = 0; i < BLOCKERS.length; i++) {
    const b = BLOCKERS[i], dx = x - b.cx, dz = z - b.cz;
    if (Math.abs(dx) > b.halfW + b.halfL + 2 || Math.abs(dz) > b.halfW + b.halfL + 2) continue;
    if (b.topY < y + 0.3 || b.botY > y + 3) continue;
    const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
    if (Math.abs(lx) < b.halfW + pad && Math.abs(lz) < b.halfL + pad) return true;
  }
  return false;
}
// a box of half sizes (hw, hl) standing at (x, z) and pointing along (fx, fz): clear, on ground that is not steep?
function fits(x, z, fx, fz, F, y0, slope = 0.55) {
  const y = y0 ?? meshHeightAt(x, z);
  for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) {
    const px = x + fx * F.hl * a - fz * F.hw * b, pz = z + fz * F.hl * a + fx * F.hw * b;
    if (solidAt(px, pz, y)) return false;
    const g = meshHeightAt(px, pz);
    if (Math.abs(g - y) > slope) return false;
    if (groundHeightAt(px, pz, g + 3) > Math.max(g, heightAt(px, pz)) + 0.1) return false;   // a platform, deck or kerb you walk on (not a blocker)
  }
  return railsNear(x, z, F.hl + 2.5).length === 0;
}
function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L2));
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}

// the spots at one home: up to three cars side by side, each with the flatbed's run in front of it
export function planSpots(home, { carsNear = () => false } = {}) {
  const A = home.anchor, keep = home.avoid || [];
  const free = (x, z) => !keep.some(([a, b, r]) => distSeg(x, z, a, b) < r) && !carsNear(x, z, 3.2);
  const okCar = (x, z, fx, fz) => free(x, z) && fits(x, z, fx, fz, CAR);
  const okRun = (x, z, fx, fz) => {
    const y = meshHeightAt(x, z);
    for (let s = BACK; s <= BACK + RUN + 9; s += 1.5) { const cx = x + fx * s, cz = z + fz * s; if (!fits(cx, cz, fx, fz, TRUCK, meshHeightAt(cx, cz), 0.8)) return false; if (Math.abs(meshHeightAt(cx, cz) - y) > 2.5 + s * 0.06) return false; }
    return true;
  };
  // directions: the anchor's own first (the way vans and trucks already come and go), then round the clock
  const dirs = [];
  const a0 = A.yaw;
  for (let k = 0; k < 16; k++) { const da = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8; dirs.push(a0 + da, a0 + Math.PI + da); }
  const cands = [];
  for (let r = 0; r <= 26; r += 2) for (let k = 0; k < (r ? Math.max(8, Math.round(r * 1.6)) : 1); k++) {
    const th = k / Math.max(8, Math.round(r * 1.6)) * Math.PI * 2;
    cands.push([A.x + Math.cos(th) * r, A.z + Math.sin(th) * r, r]);
  }
  let best = null, loose = null;
  for (const [x, z] of cands) {
    for (let i = 0; i < dirs.length; i++) {
      const fx = Math.sin(dirs[i]), fz = Math.cos(dirs[i]);
      if (!okCar(x, z, fx, fz)) continue;
      if (!loose) loose = { x, z, fx, fz };
      if (!okRun(x, z, fx, fz)) continue;
      best = { x, z, fx, fz }; break;
    }
    if (best) break;
  }
  const base = best || loose;
  if (!base) return { slots: [], run: false };
  const { fx, fz } = base, px = fz, pz = -fx, slots = [];
  for (const k of [0, 1, -1, 2, -2, 3, -3]) {
    if (slots.length >= SLOTS_PER_HOME) break;
    const x = base.x + px * GAP * k, z = base.z + pz * GAP * k;
    if (k && !okCar(x, z, fx, fz)) continue;
    if (k && slots.some((s) => Math.hypot(s.x - x, s.z - z) < GAP - 0.2)) continue;
    // a side slot without a clear run still takes a car: it is just there, no flatbed
    slots.push({ x, z, y: meshHeightAt(x, z), yaw: Math.atan2(fx, fz), fx, fz, run: !!best && (!k || okRun(x, z, fx, fz)) });
  }
  return { slots, run: !!best };
}

export function createCarDealers({ scene, cars, buildCar, homes = [], toast = () => {}, charge = null, isDriving = () => false, defaultHome = () => null }) {
  const env = { charge };
  const store = { get: () => JSON.parse(localStorage.getItem(SAVE) || 'null'), set: (o) => localStorage.setItem(SAVE, JSON.stringify(o)) };
  const garage = createGarage(store);
  const byId = Object.fromEntries(homes.map((h) => [h.id, h]));
  const root = new THREE.Group(); root.name = 'car-dealer-deliveries'; scene.add(root);
  const plans = new Map();
  const standing = new Map();       // n -> the parked car (cars.js entry)
  const carsNear = (x, z, r) => cars.cars.some((c) => !c.dealerN && Math.hypot(c.group.position.x - x, c.group.position.z - z) < r);
  function spots(id) {
    if (!plans.has(id)) { const h = byId[id]; plans.set(id, h ? planSpots(h, { carsNear }) : { slots: [], run: false }); }
    return plans.get(id);
  }
  let home = null;
  const pickHome = () => {
    if (home && byId[home]) return home;
    const d = defaultHome && defaultHome();
    return (d && byId[d]) ? d : homes[0] && homes[0].id;
  };
  const nameOf = (c) => `${PAINT_BY_ID[c.paint].name} ${CAR_BY_ID[c.id].name}`;

  // ---- a car standing at its home: a real drivable car (cars.js), its place saved
  function stand(c, slot) {
    const P = CAR_BY_ID[c.id], col = PAINT_BY_ID[c.paint], sp = spots(c.home).slots[slot];
    if (!P || !col || !sp) return null;
    const [car] = cars.parkCars([{ anchor: [sp.x, sp.z], y: sp.y + 0.02, heading: sp.yaw, model: P.model, color: col.c, name: `your ${col.name} ${P.short}` }]);
    car.dealerN = c.n; car.dealerHome = c.home;
    standing.set(c.n, car);
    return car;
  }
  function unstand(n) {
    const car = standing.get(n);
    standing.delete(n);
    if (car && !isDriving(car)) cars.removeCar(car);       // (the one you are driving stays until you get out)
  }
  function land(o, slot) {
    const r = garage.delivered(o.n, slot);
    if (!r) return;
    for (const g of r.gone) unstand(g.n);
    stand(r.car, slot);
  }
  const queue = [];
  let restored = false;
  function restore() {
    restored = true;
    for (const c of garage.parked()) if (!standing.has(c.n) && spots(c.home).slots[c.slot]) stand(c, c.slot);
    for (const o of garage.pending()) queue.push(o);     // bought, but the game closed before it came: it comes now
  }

  // ---- the flatbed, in the dealer's colours
  let run = null;
  function makeRun(o, slot) {
    const sp = spots(o.home).slots[slot], P = CAR_BY_ID[o.id], col = PAINT_BY_ID[o.paint], B = BRANDS[P.brand];
    const tt = buildTowTruck({ color: B.truck, accent: B.trim, name: B.door, deckSign: B.deck });
    tt.group.rotation.order = 'YXZ';
    tt.group.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.userData.noCull = true; m.__noCull = true; } });
    root.add(tt.group);
    const cargo = buildCar(P.model, col.c);
    tt.mount.add(cargo);
    tt.setDeck(0);
    const C = [sp.x + sp.fx * BACK, sp.z + sp.fz * BACK];
    // beyond the run: the way it comes from out of sight and goes back out of sight (roadleg.js: the roads, or the longest
    // clear run on along the run's line). It comes down that way nose first, turns at the top of the run and backs down.
    const end = { x: C[0] + sp.fx * (RUN + 8), z: C[1] + sp.fz * (RUN + 8), fx: sp.fx, fz: sp.fz };
    const away = leg(end, 'out', { hw: 1.6 }), awayH = legHeights(away);
    return { o, slot, sp, tt, cargo, C, t: 0, rollFrom: null, away, awayH, T_COME: runSecs(away.L, 11), T_GO: runSecs(away.L, 11) };
  }
  const _p = new THREE.Vector3();
  function placeTruck(r, s) {                 // s: metres out along the run from the stop
    const x = r.C[0] + r.sp.fx * s, z = r.C[1] + r.sp.fz * s, g = r.tt.group;
    const yF = meshHeightAt(x + r.sp.fx * 2.5, z + r.sp.fz * 2.5), yR = meshHeightAt(x - r.sp.fx * 2.5, z - r.sp.fz * 2.5);
    g.position.set(x, (yF + yR) / 2 + 0.02, z);
    g.rotation.set(-Math.atan2(yF - yR, 5), r.sp.yaw, 0);
    for (const w of r.tt.wheels || []) w.rotation.x -= (s - (r.lastS ?? s)) / 0.45;
    r.lastS = s;
  }
  const T_IN = 10, T_DOWN = 4, T_ROLL = 6, T_UP = 4, T_OUT = 11;
  const sst = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  function step(r, dt) {
    r.t += dt;
    if (r.t < r.T_COME) {                                 // down the road to the top of the run, turning round over its last 12 m
      const d = (1 - easeRun(r.t, r.T_COME)) * r.away.L;
      placeOnLeg(r.tt.group, r.away, r.awayH, d); r.tt.group.rotation.y += Math.PI * sst(4, 16, d);
      for (const w of r.tt.wheels || []) w.rotation.x -= dt * 22;
      return false;
    }
    const t = r.t - r.T_COME, TEND = T_IN + T_DOWN + T_ROLL + T_UP + T_OUT;
    if (t >= TEND) {                                      // and away up the road, out of sight
      if (t >= TEND + r.T_GO) return true;
      placeOnLeg(r.tt.group, r.away, r.awayH, easeRun(t - TEND, r.T_GO) * r.away.L);
      for (const w of r.tt.wheels || []) w.rotation.x -= dt * 22;
      return false;
    }
    if (t < T_IN) placeTruck(r, (RUN + 8) * (1 - ease(t / T_IN)));          // (backs down from the top of the run)
    else if (t < T_IN + T_DOWN) { placeTruck(r, 0); r.tt.setDeck((t - T_IN) / T_DOWN); }
    else if (t < T_IN + T_DOWN + T_ROLL) {
      if (!r.rollFrom) { r.tt.mount.updateMatrixWorld(true); r.tt.mount.getWorldPosition(_p); r.cargo.removeFromParent(); root.add(r.cargo); r.rollFrom = _p.clone(); }
      const k = ease((t - T_IN - T_DOWN) / T_ROLL), sp = r.sp;
      r.cargo.position.set(r.rollFrom.x + (sp.x - r.rollFrom.x) * k, r.rollFrom.y + (sp.y + 0.02 - r.rollFrom.y) * k, r.rollFrom.z + (sp.z - r.rollFrom.z) * k);
      r.cargo.rotation.set(0, sp.yaw, 0);
      for (const w of r.cargo.userData.wheels || []) w.rotation.x -= dt * 1.2;
    } else if (t < T_IN + T_DOWN + T_ROLL + T_UP) {
      if (r.cargo.parent) { root.remove(r.cargo); land(r.o, r.slot); arrived(r.o); }
      r.tt.setDeck(1 - (t - T_IN - T_DOWN - T_ROLL) / T_UP);
    } else if (t < T_IN + T_DOWN + T_ROLL + T_UP + T_OUT) { r.tt.setDeck(0); placeTruck(r, (RUN + 8) * ease((t - T_IN - T_DOWN - T_ROLL - T_UP) / T_OUT)); }
    return false;
  }
  function endRun(r) {
    if (r.cargo.parent) { r.cargo.removeFromParent(); land(r.o, r.slot); arrived(r.o, true); }
    root.remove(r.tt.group);
  }
  function arrived(o, quiet) {
    const h = byId[o.home];
    if (!quiet) toast(`🏁 Your ${nameOf(o)} is at ${h ? h.short : 'your home'}. Press E by it to drive, or pick it any time in 🚗 Drive.`, 8000);
  }

  function order(id, paint, homeId) {
    const P = CAR_BY_ID[id], col = PAINT_BY_ID[paint];
    if (!P || !col || col.brand !== P.brand || !byId[homeId]) return false;
    const B = BRANDS[P.brand];
    const thing = { id: 'car_' + id, name: P.name, emoji: '🏎️', look: 'car', price: P.price, store: P.brand };
    const no = stockRefusal(thing); if (no) { toast(no, 9000); return false; }
    const go = () => {
      stockBought(thing);
      const o = garage.buy(id, paint, homeId);
      queue.push(o);
      toast(`🚚 Thank you! Your ${col.name} ${P.name} is on a flatbed to ${byId[homeId].short}. Once it is there, it is in your 🚗 Drive menu for good.`, 8000);
      repaintApp();
    };
    if (env.charge) env.charge(B.dealer, P.price, go, `${P.emoji} ${P.name} · ${col.name}`); else go();
    return true;
  }

  let tick = 0;
  function update(dt, px, pz) {
    if (!restored) restore();
    if (run) {
      const far = Math.hypot(run.C[0] - px, run.C[1] - pz) > SEE + 150;
      if (far || step(run, dt)) { endRun(run); run = null; }
    }
    if (!run && queue.length) {
      const o = queue.shift(), sl = spots(o.home);
      if (!sl.slots.length) { toast(`🏁 There is no room for a car at ${byId[o.home] ? byId[o.home].short : 'that home'} right now. Pick another home.`, 8000); garage.drop(o.n); }
      else {
        const slot = garage.nextSlot(o.home, sl.slots.length);
        const sp = sl.slots[slot], near = Math.hypot(sp.x - px, sp.z - pz) < SEE;
        // the car in that slot now leaves before the new one comes (unless you are driving it)
        for (const c of garage.parked(o.home)) if (c.slot === slot) { unstand(c.n); garage.drop(c.n); }
        if (near && sp.run) run = makeRun(o, slot);
        else { land(o, slot); arrived(o); }
      }
    }
    // the cars standing far away are not drawn (they are never culled otherwise: you can drive them)
    if ((tick += dt) > 1) {
      tick = 0;
      for (const car of standing.values()) { const p = car.group.position; car.group.visible = isDriving(car) || Math.hypot(p.x - px, p.z - pz) < 700; }
    }
  }

  // ---- the 🚗 Drive menu: every model you own, as many as you like
  function driveOptions() {
    return garage.owned().map(({ id, paint }) => {
      const P = CAR_BY_ID[id], col = PAINT_BY_ID[paint];
      return { model: P.model, color: col.c, brand: P.brand, name: `your ${col.name} ${P.short}`, label: `${P.emoji} ${esc(P.name)} <span style="opacity:.7">(${esc(col.name)})</span>` };
    });
  }

  // ---- one phone app for each make
  const picks = Object.fromEntries(BRAND_IDS.map((b) => [b, { car: carsOf(b)[0].id, paint: paintsOf(b)[0].id }]));
  let repaintApp = () => {};
  function paintFor(brand) {
    const B = BRANDS[brand], list = carsOf(brand), cols = paintsOf(brand);
    return function paint(el, repaint) {
      repaintApp = () => { if (el.isConnected) paint(el, repaint); };
      const pick = picks[brand], h = pickHome(), P = CAR_BY_ID[pick.car], col = PAINT_BY_ID[pick.paint];
      const mine = garage.parked().filter((c) => CAR_BY_ID[c.id].brand === brand), waiting = garage.pending().filter((c) => CAR_BY_ID[c.id].brand === brand);
      el.innerHTML = `<div style="background:${B.bg};padding:16px 14px 12px;border-bottom:1px solid #3a3a3c">
          <div style="font:800 20px sans-serif;letter-spacing:3px;color:#fff">${esc(B.name.toUpperCase())}</div>
          <div style="color:${B.accent === '#ff8000' ? '#17181b' : B.accent};font:600 12px sans-serif;margin-top:2px">${esc(B.dealer)} · delivered to your door on a flatbed</div></div>
        <div style="padding:8px 12px 0">${list.map((c) => `<button data-car="${c.id}" style="display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px;border-radius:12px;border:2px solid ${c.id === pick.car ? B.accent : 'transparent'};background:#2c2c2e;color:#fff;cursor:pointer">
            <div style="display:flex;justify-content:space-between;font:700 15px sans-serif"><span>${c.emoji} ${esc(c.name)}</span><span style="color:${B.accent}">${c.price.toLocaleString()}🪙</span></div>
            <div style="color:#c7c7cc;font-size:12px;margin-top:3px">${esc(c.blurb)}</div><div style="color:#8e8e93;font-size:11px;margin-top:2px">${esc(c.specs)}${garage.owns(c.id) ? ' · <b style="color:#30d158">yours</b>' : ''}</div></button>`).join('')}</div>
        <div style="margin:8px 12px;padding:10px 12px;border-radius:12px;background:#2c2c2e">
          <div style="font:600 13px sans-serif;color:#c7c7cc;margin-bottom:8px">PAINT · ${esc(col.name)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px">${cols.map((c) => `<button data-col="${c.id}" title="${esc(c.name)}" style="width:34px;height:34px;border-radius:50%;cursor:pointer;background:${hex(c.c)};border:3px solid ${c.id === pick.paint ? B.accent : '#48484a'}"></button>`).join('')}</div></div>
        <div style="margin:8px 12px;padding:10px 12px;border-radius:12px;background:#1f2a1f;border:1px solid #30d158">
          <div style="font:600 13px sans-serif;color:#30d158;margin-bottom:6px">🚚 DELIVER TO</div>
          <select class="dc-home" style="width:100%;padding:8px;border-radius:8px;background:#2c2c2e;color:#fff;border:1px solid #48484a;font:600 14px sans-serif">${homes.map((x) => { const n = garage.parked(x.id).length; return `<option value="${esc(x.id)}"${x.id === h ? ' selected' : ''}>${x.emoji} ${esc(x.name)}${n ? ` (${n} car${n > 1 ? 's' : ''} there)` : ''}</option>`; }).join('')}</select>
          <div style="color:#8e8e93;font-size:12px;margin-top:6px">Up to ${SLOTS_PER_HOME} of your cars stand at each home; one more takes the oldest one's place there. Once a car is delivered, that model is in your 🚗 Drive menu as many times as you like.</div></div>
        <div style="padding:4px 12px 10px"><button data-buy style="width:100%;background:${B.accent};color:${B.ink};border:0;border-radius:12px;padding:13px;font:800 16px sans-serif;cursor:pointer">Buy the ${esc(col.name)} ${esc(P.short)} · ${P.price.toLocaleString()}🪙</button></div>
        <h4 style="margin:6px 14px;color:#c7c7cc;font:600 13px sans-serif">YOUR ${esc(B.name.toUpperCase())}S</h4>
        <div style="margin:0 12px 14px;border-radius:12px;background:#2c2c2e;overflow:hidden">${[...waiting.map((c) => ({ c, w: true })), ...mine.map((c) => ({ c, w: false }))].map(({ c, w }) => `<div style="padding:9px 12px;border-bottom:1px solid #3a3a3c;font-size:14px;display:flex;gap:10px;align-items:center"><span style="width:14px;height:14px;border-radius:50%;background:${hex(PAINT_BY_ID[c.paint].c)};flex:none"></span><span>${esc(CAR_BY_ID[c.id].name)}<br><span style="color:#8e8e93;font-size:12px">${w ? '🚚 on its way to ' : '🏡 at '}${esc(byId[c.home] ? byId[c.home].short : c.home)}</span></span></div>`).join('') || '<div style="padding:12px;color:#8e8e93;font-size:13px">None yet. Pick one above!</div>'}</div>`;
      el.querySelectorAll('[data-car]').forEach((b) => b.addEventListener('click', () => { pick.car = b.dataset.car; repaint(); }));
      el.querySelectorAll('[data-col]').forEach((b) => b.addEventListener('click', () => { pick.paint = b.dataset.col; repaint(); }));
      const sel = el.querySelector('.dc-home'); if (sel) sel.addEventListener('change', () => { home = sel.value; repaint(); });
      const buy = el.querySelector('[data-buy]');
      if (buy) buy.addEventListener('click', () => { if (window.__tcnm_closePhone) window.__tcnm_closePhone(); order(pick.car, pick.paint, pickHome()); });
    };
  }
  for (const b of BRAND_IDS) {
    const B = BRANDS[b];
    registerPhoneApp({ id: B.app, name: B.app === 'mclarencars' ? 'Papaya Racing Cars' : B.name, icon: B.icon, bg: B.bg, title: `${B.icon} ${B.name}`, paint: paintFor(b),
      get live() { return !!run || garage.pending().length > 0; } });
  }

  return {
    env, order, update, driveOptions, garage, homes: homes.map((h) => ({ id: h.id, name: h.name, short: h.short })),
    spots: (id) => spots(id),
    get run() { return run; },
    // tests: jump to the end of the delivery that is running
    finishNow() { if (run) { endRun(run); run = null; } },
    state: () => ({ owned: garage.owned(), parked: garage.parked().map((c) => ({ ...c, at: standing.get(c.n) ? standing.get(c.n).group.position.toArray().map((v) => +v.toFixed(1)) : null })), pending: garage.pending(), queue: queue.length,
      run: run ? { t: +run.t.toFixed(1), home: run.o.home, truck: run.tt.group.position.toArray().map((v) => +v.toFixed(1)) } : null }),
  };
}
