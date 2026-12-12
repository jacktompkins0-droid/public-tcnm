// f1showroom.js — the Grand Prix Collection showroom in the TX Speedway paddock, and the life-size Rosso Racing F2004 on its
// plinth beside it. Inside: a glass pavilion with four cars on show and a sales desk; at the desk you pick a car,
// pick where it goes (Jack's Mansion in Durango, the Sky Mansion at Telluride, Aspen Lodge, or the Grand Prix Plaza
// in Austin), pay with Apple Pay (BONO makes it free) and it is built and sent from the Houston factory
// (f1delivery.js). You can ride along with it.
//   buildF1Showroom(scene, env) -> { amenities(px, pz), update(dt, px, pz), open(), footprints }
//   env: { at(a, n) -> [x, z] (cotalayout.js), yawN (the yaw that faces -n), heightAt, addBlocker, addWalkable,
//          addInterior, collection, delivery, applePay, toast, promoOn }
import { ferrariPrice } from './ferraricard.js';
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { buildF1Car } from './gfx/f1car.js';
import { sign } from './terminal.js';
import { F1_CARS, HOMES, HOME_IDS, carById } from './f1collection.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 40) => new THREE.CylinderGeometry(rt, rb, h, s);
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0xcfe8f2, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
const LIT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const FLOOR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.05 });

// the showroom: a = -102..-72, n = 140..158 (front at n 142, facing -n), the F2004 plinth at a -55, n 146
export const SHOWROOM = { a: -87, n: 150, w: 28, d: 14, h: 5.6 };
export const F2004_PLINTH = { a: -55, n: 147, r: 4.2 };

export function buildF1Showroom(scene, env) {
  const { at, yawN, heightAt, addBlocker, addWalkable, addInterior } = env;
  const root = new THREE.Group(); root.name = 'f1-showroom'; scene.add(root);
  const S = SHOWROOM, [cx, cz] = at(S.a, S.n), y = heightAt(cx, cz) + 0.02, yaw = yawN;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const toW = (u, v) => [cx + u * c + v * s, cz - u * s + v * c];       // local u across, v out of the front
  const grp = new THREE.Group(); grp.position.set(cx, y, cz); grp.rotation.y = yaw; root.add(grp);
  const W = S.w, D = S.d, H = S.h, parts = [], lit = [], floor = [], glass = [];
  const P = (geo, color, x, yy, z, r = {}) => parts.push({ geo, color, x, y: yy, z, ...r });
  // slab and glossy floor
  P(B(W + 2, 0.5, D + 3), 0xc9c9c4, 0, -0.2, 0.5);
  floor.push({ geo: B(W - 0.4, 0.04, D - 0.4), color: 0x2a2c30, x: 0, y: 0.07, z: 0 });
  for (let k = -3; k <= 3; k++) floor.push({ geo: B(0.05, 0.045, D - 0.6), color: 0x3a3d42, x: k * 3.8, y: 0.075, z: 0 });
  // roof slab with a deep white fascia and a red stripe
  P(B(W + 1.2, 0.5, D + 2.4), 0xf4f4f0, 0, H + 0.25, 0.6);
  P(B(W + 1.22, 0.14, 0.04), 0xd3101c, 0, H + 0.1, D / 2 + 1.82);
  // back wall (solid, white) with a big lit picture wall, side walls of glass, front glass with a door
  P(B(W, H, 0.3), 0xf2f2ee, 0, H / 2, -D / 2 + 0.15);
  for (const e of [-1, 1]) P(B(0.24, H, 0.24), 0x1c1e22, e * (W / 2 - 0.12), H / 2, D / 2 - 0.12);
  for (let k = -2; k <= 2; k++) P(B(0.12, H, 0.12), 0x1c1e22, k * 5.4, H / 2, D / 2 - 0.12);
  glass.push({ geo: B(W - 0.4, H - 0.1, 0.04), color: 0xffffff, x: 0, y: H / 2, z: D / 2 - 0.12 });
  for (const e of [-1, 1]) glass.push({ geo: B(0.04, H - 0.1, D - 0.4), color: 0xffffff, x: e * (W / 2 - 0.12), y: H / 2, z: 0 });
  for (let i = 0; i < 12; i++) lit.push({ geo: CYL(0.32, 0.32, 0.03, 16), color: 0xfff6e2, x: -11 + (i % 6) * 4.4, y: H - 0.02, z: i < 6 ? -2.6 : 2.6 });
  // four cars on low round stages, a sales desk
  const stages = [[-9.6, -1.6], [-3.2, -2.2], [3.2, -2.2], [9.6, -1.6]];
  for (const [u, v] of stages) { P(CYL(2.9, 3.0, 0.22, 48), 0xe9e9e6, u, 0.16, v); lit.push({ geo: CYL(3.02, 3.02, 0.05, 48), color: 0xd3101c, x: u, y: 0.1, z: v }); }
  P(B(3.6, 1.05, 1.1), 0x16171a, 0, 0.55, 3.4); P(B(3.8, 0.06, 1.3), 0xf4f4f0, 0, 1.1, 3.4);
  lit.push({ geo: B(0.9, 0.55, 0.04), color: 0x1d6fd6, x: 0.6, y: 1.45, z: 3.2 });
  const m1 = new THREE.Mesh(mergeParts(parts), PART_MAT); m1.castShadow = true; m1.receiveShadow = true; grp.add(m1);
  grp.add(new THREE.Mesh(mergeParts(floor), FLOOR), new THREE.Mesh(mergeParts(glass), GLASS), new THREE.Mesh(mergeParts(lit), LIT));
  sign(grp, 'GRAND PRIX COLLECTION', '#16171a', '#f4f2ea', 14, 1.1, 0, H - 0.45, D / 2 + 1.83, 0, { lit: true, sub: 'LIFE-SIZE F1 CARS · DELIVERED TO YOUR DOOR' });
  sign(grp, 'BUILT IN HOUSTON · DELIVERED BY RAIL', '#d3101c', '#ffffff', 12, 1.0, 0, 3.6, -D / 2 + 0.32, 0, { lit: true });
  const show = ['sf26', 'rb22', 'vcarb03', 'mcl40'];
  stages.forEach(([u, v], i) => {
    const car = carById(show[i]), g = buildF1Car({ ...car.build, wheels: 'fixed' });
    g.position.set(u, 0.27, v); g.rotation.y = (i < 2 ? 1 : -1) * 0.5; grp.add(g);
    sign(grp, car.name.toUpperCase(), '#16171a', '#f4f2ea', 2.6, 0.42, u, 0.5, v + 3.15, 0, { lit: true, sub: `${(car.price / 1000) | 0},000 COINS` });
  });
  // walls you cannot walk through (the front is glass, with a door in the middle), a floor and a room
  addWalkable(cx, cz, yaw, W / 2, D / 2, y + 0.09);
  addInterior(cx, cz, yaw, W / 2 - 0.3, D / 2 - 0.3, y + 0.09, y + H);
  { const [bx, bz] = toW(0, -D / 2 + 0.15); addBlocker(bx, bz, yaw, W / 2, 0.25, y + H, y - 1); }
  for (const e of [-1, 1]) { const [bx, bz] = toW(e * (W / 2 - 0.12), 0); addBlocker(bx, bz, yaw, 0.2, D / 2, y + H, y - 1); }
  for (const e of [-1, 1]) { const [bx, bz] = toW(e * (W / 4 + 1.1), D / 2 - 0.12); addBlocker(bx, bz, yaw, W / 4 - 1.1, 0.15, y + H, y - 1); }
  { const [bx, bz] = toW(0, 3.4); addBlocker(bx, bz, yaw, 1.8, 0.55, y + 1.1, y - 1); }
  for (const [u, v] of stages) { const [bx, bz] = toW(u, v); addBlocker(bx, bz, yaw, 2.4, 1.2, y + 1.3, y - 1); }
  const desk = toW(0, 4.6);

  // ---- the life-size F2004 on its plinth, turning slowly ----
  const F = F2004_PLINTH, [fx, fz] = at(F.a, F.n), fy = heightAt(fx, fz);
  const plinth = new THREE.Group(); plinth.position.set(fx, fy, fz); root.add(plinth);
  {
    const p = [];
    p.push({ geo: CYL(F.r + 0.3, F.r + 0.5, 0.5, 64), color: 0x2a2c30, y: 0.25 });
    p.push({ geo: CYL(F.r, F.r + 0.1, 0.5, 64), color: 0xf4f4f0, y: 0.75 });
    const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.castShadow = true; m.receiveShadow = true; plinth.add(m);
    plinth.add(new THREE.Mesh(mergeParts([{ geo: CYL(F.r + 0.12, F.r + 0.12, 0.06, 64), color: 0xd3101c, y: 0.98 }]), LIT));
    const board = new THREE.Group(); board.position.set(0, 0, 0); board.rotation.y = yaw; plinth.add(board);
    sign(board, 'FERRARI F2004', '#d3101c', '#ffffff', 3.4, 0.6, 0, 0.62, F.r + 0.52, 0, { lit: true, sub: '2004 · 15 WINS IN 18 RACES · LIFE SIZE' });
  }
  const turn = new THREE.Group(); turn.position.y = 1.0; plinth.add(turn);
  const f2004 = buildF1Car({ model: 'f2004', number: 1, wheels: 'fixed' });
  f2004.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  turn.add(f2004);
  addBlocker(fx, fz, 0, F.r * 0.8, F.r * 0.8, fy + 2.2, fy - 1);

  // ---- the buying screen ----
  let panel = null;
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function close() { if (panel) { panel.remove(); panel = null; } }
  function open() {
    close();
    const C = env.collection, free = env.promoOn && env.promoOn();
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font:14px "Segoe UI",Verdana,sans-serif;color:#f4f2ea';
    const box = document.createElement('div');
    box.style.cssText = 'background:#16171a;border-radius:16px;padding:18px 20px;width:min(760px,94vw);max-height:88vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.6);border-top:5px solid #d3101c';
    panel.appendChild(box);
    panel.addEventListener('keydown', (e) => e.stopPropagation());
    let pick = null, home = null, ride = true;
    const draw = () => {
      const car = pick && carById(pick);
      box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font:700 20px inherit">🏎 Grand Prix Collection</div><div style="color:#9a9da3;font-size:12px">Life-size F1 cars, built in Houston and delivered by rail to your door${free ? ' · <b style="color:#4cd964">Promo: every car is free</b>' : ''}</div></div><button data-x style="background:#2a2c30;border:0;color:#fff;border-radius:10px;padding:6px 12px;cursor:pointer">Close</button></div>
      <div style="margin:12px 0 6px;color:#9a9da3;font-size:12px">1 · PICK A CAR</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px">${F1_CARS.map((c) => `<button data-car="${c.id}" style="text-align:left;background:${pick === c.id ? '#d3101c' : '#24262a'};border:0;border-radius:10px;padding:8px 10px;color:#fff;cursor:pointer"><div style="font-weight:700">${esc(c.name)}</div><div style="font-size:11px;color:${pick === c.id ? '#ffe' : '#9a9da3'}">${c.year} · ${free ? 'free' : cost(c).toLocaleString() + ' 🪙'}${!free && cost(c) < c.price ? ' · 10% off' : ''}${C.count(c.id) ? ' · you have ' + C.count(c.id) : ''}</div></button>`).join('')}</div>
      ${car ? `<div style="margin:10px 0;color:#cfd2d6;font-size:13px">${esc(car.blurb || '')}</div>` : ''}
      <div style="margin:12px 0 6px;color:#9a9da3;font-size:12px">2 · WHERE DOES IT GO?</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px">${HOME_IDS.map((h) => { const full = C.freeSlot(h) < 0; return `<button data-home="${h}" ${full ? 'disabled' : ''} style="text-align:left;background:${home === h ? '#d3101c' : full ? '#1d1e21' : '#24262a'};border:0;border-radius:10px;padding:8px 10px;color:${full ? '#666' : '#fff'};cursor:${full ? 'default' : 'pointer'}"><div style="font-weight:700">${esc(HOMES[h].name)}</div><div style="font-size:11px;color:${home === h ? '#ffe' : '#9a9da3'}">${full ? 'full' : `${C.at(h).length + C.coming(h).length} of ${HOMES[h].slots} spaces used`}${h === 'austin' ? ' · by road from Houston' : ' · by train, then flatbed'}</div></button>`; }).join('')}</div>
      <label style="display:flex;gap:8px;align-items:center;margin:12px 0;cursor:pointer"><input data-ride type="checkbox" ${ride ? 'checked' : ''}> Ride along in the flatbed from the Houston factory (about ten minutes)</label>
      <button data-buy ${car && home ? '' : 'disabled'} style="width:100%;background:${car && home ? '#fff' : '#3a3a3c'};color:${car && home ? '#000' : '#8e8e93'};border:0;border-radius:12px;padding:12px 0;font:700 16px inherit;cursor:${car && home ? 'pointer' : 'default'}">${car && home ? `Buy the ${esc(car.name)} · ${free ? 'FREE' : cost(car).toLocaleString() + ' 🪙'}` : 'Pick a car and a place'}</button>`;
      box.querySelector('[data-x]').onclick = close;
      box.querySelectorAll('[data-car]').forEach((b) => { b.onclick = () => { pick = b.dataset.car; draw(); }; });
      box.querySelectorAll('[data-home]').forEach((b) => { if (!b.disabled) b.onclick = () => { home = b.dataset.home; draw(); }; });
      box.querySelector('[data-ride]').onchange = (e) => { ride = e.target.checked; };
      const buy = box.querySelector('[data-buy]');
      if (car && home) buy.onclick = () => { const c2 = car, h2 = home, r2 = ride; close(); pay(c2, h2, r2); };
    };
    draw();
    document.body.appendChild(panel);
  }
  // the Rosso Racing UniCredit Card (ferraricard.js, from the Turn 15 Rosso Racing Cool-Down Room) takes 10% off a Rosso Racing
  function cost(car) { return car.ferrari ? ferrariPrice(car.price) : car.price; }
  function pay(car, home, ride) {
    const go = () => {
      const o = env.collection.order(car.id, home);
      if (!o) { env.toast(`🏎 ${HOMES[home].name} is full.`, 4000); return; }
      env.delivery.order(o);
      const where = HOMES[home].name;
      if (ride) { env.toast(`🏎 Your ${car.name} is being loaded at the Houston factory. Climb in — you are riding along to ${where}!`, 6500); setTimeout(() => env.delivery.rideAlongNow(), 400); }
      else env.toast(`🏎 Your ${car.name} is on its way to ${where}. It leaves the Houston factory now.`, 6500);
    };
    if (env.applePay) env.applePay.charge('Grand Prix Collection', cost(car), go, car.name + (cost(car) < car.price ? ' · 10% off, Rosso Racing UniCredit Card' : ''));
    else go();
  }

  let spin = 0;
  return {
    root, open, close, desk,
    footprints: [{ x: cx, z: cz, yaw, halfW: W / 2 + 1, halfL: D / 2 + 1.5 }, { x: fx, z: fz, yaw: 0, halfW: F.r + 0.5, halfL: F.r + 0.5 }],
    amenities(px, pz) {
      if ((px - cx) ** 2 + (pz - cz) ** 2 > 90 * 90) return [];
      return [
        { x: desk[0], z: desk[1], y: y + 0.1, r: 3.2, label: '🏎 Press E — buy a life-size F1 car', use: () => open() },
        { x: fx, z: fz, r: F.r + 2.5, label: '🏎 Press E — the Rosso Racing F2004', use: (ctx) => ctx.toast('🏎 Rosso Racing F2004, life size. The 2004 champion car: 15 wins in 18 races, a 3.0 litre V10 that revved to 19,000. Buy your own at the Grand Prix Collection next door.', 8000) },
      ];
    },
    update(dt, px, pz) {
      if ((px - fx) ** 2 + (pz - fz) ** 2 > 400 * 400) return;
      spin += dt * Math.PI * 2 / 90;
      turn.rotation.y = spin;
    },
  };
}
