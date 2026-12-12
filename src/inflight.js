// inflight.js — the snack-and-show round on long flights. On any flight longer than two minutes (real time, from
// pushback to the gate), once the aeroplane is up at cruise and the seat-belt sign is off, a cabin attendant comes
// out of the galley pushing a trolley down the aisle, stops by each few rows, and stops at YOUR row. Press E by the
// trolley for the Snack & Show menu: free snacks and drinks, a few treats paid with Phone Pay, and four short shows
// for the screen on the seat in front. The trolley goes back to the galley before the descent.
//
//   const fx = createInflight({ toast, applePay, cabin })      cabin: planecabin.js
//   fx.update(dt, { f, alt, tripSec })                         every frame while you are in a cabin (alt: metres above ground)
//   fx.near()  fx.use()  fx.prompt()                           E by the trolley; the prompt line while near it
//   fx.reset()                                                 you left the aeroplane
//
// Everything lives in the aeroplane's own frame (+z nose), added to the cabin's group, so it is dropped with the
// cabin. The trolley and attendant are one solid block in the cabin plan while out, so you cannot walk through them.
import * as THREE from 'three';
import { stockRefusal, stockBought } from './stockrule.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { buildGalleyCart, CART } from './gfx/trolley.js';
import { cabinMat } from './gfx/cabin.js';
import { playShow, SHOWS, stopShow } from './inflightshows.js';

export const MIN_TRIP_S = 120;            // "flights that last longer than two minutes" (real seconds, pushback to gate)
const CRUISE_M = 150;                     // above this the seat-belt sign is off (planecabin/main.js use the same)
const SPEED = 0.55, BACK_SPEED = 0.9;     // metres a second down the aisle (a slow walk with a heavy cart)
const RIG_SCALE = 0.63;                   // the rig is about 2.7 units tall: 0.63 makes a 1.7 m person

const SNACKS = [
  { id: 'pretzels', name: 'Pretzels', emoji: '🥨', price: 0, say: 'A little bag of salty pretzels. Crunch!' },
  { id: 'cookies', name: 'Caramel cookies', emoji: '🍪', price: 0, say: 'Two caramel cookies in a packet. They go perfectly with a drink.' },
  { id: 'oj', name: 'Orange juice', emoji: '🍊', price: 0, say: 'A cup of orange juice with ice. Cold and fresh.' },
  { id: 'aj', name: 'Apple juice', emoji: '🧃', price: 0, say: 'A cup of apple juice.' },
  { id: 'water', name: 'Water', emoji: '💧', price: 0, say: 'A cup of water. Flying makes you thirsty.' },
  { id: 'lemonade', name: 'Lemonade', emoji: '🍋', price: 0, say: 'A fizzy lemonade, poured over ice.' },
  { id: 'brownie', name: 'Chocolate brownie', emoji: '🍫', price: 2, say: 'A warm chocolate brownie, still soft in the middle.' },
  { id: 'icecream', name: 'Ice cream cup', emoji: '🍦', price: 3, say: 'A little tub of vanilla ice cream with a wooden spoon.' },
  { id: 'cheese', name: 'Cheese & crackers', emoji: '🧀', price: 3, say: 'A snack box: cheese, crackers, grapes and a mini cookie.' },
];

export function createInflight({ toast, applePay, cabin }) {
  const S = { f: null, phase: 'idle', up: 0, z: 0, ax: 0, zStart: 0, zEnd: 0, zMine: null, stopT: 0, nextStop: 0, wait: 0, served: false, g: null, rig: null, solid: null, panel: null, greeted: false };

  function reset() {
    if (S.g && S.g.parent) S.g.parent.remove(S.g);
    if (S.solid && cabin.plan) { const i = cabin.plan.solids.indexOf(S.solid); if (i >= 0) cabin.plan.solids.splice(i, 1); }
    closePanel(); stopShow();
    Object.assign(S, { f: null, phase: 'idle', up: 0, g: null, rig: null, solid: null, served: false, greeted: false });
  }

  // the aisle the trolley uses: the one beside your row, and the stretch of it that is clear of seats, galleys and crew
  function plan() {
    const P = cabin.plan, me = cabin.mySeat;
    if (!P || P.freighter || !P.rows.length) return false;
    const row = (me && P.rows.find((r) => r.seats.includes(me))) || P.rows[Math.floor(P.rows.length / 2)];
    const xs = [];
    for (let k = 0; k < row.seats.length - 1; k++) if (row.seats[k].g !== row.seats[k + 1].g) xs.push((row.seats[k].x + row.seats[k + 1].x) / 2);
    if (!xs.length) return false;
    const mx = me ? me.x : 0;
    S.ax = xs.reduce((a, b) => (Math.abs(b - mx) < Math.abs(a - mx) ? b : a));
    const hw = CART.w / 2 + 0.03;
    const free = (z) => !P.solids.some((b) => b !== S.solid && S.ax + hw > b.x0 && S.ax - hw < b.x1 && z > b.z0 && z < b.z1);
    const z0 = row.z0 + 0.3;
    if (!free(z0)) return false;
    let a = z0, b = z0;
    while (a + 0.1 < P.bounds.zMax && free(a + 0.1)) a += 0.1;     // forward to the galley / divider
    while (b - 0.1 > P.bounds.zMin && free(b - 0.1)) b -= 0.1;     // back to the rear galley
    // the trolley (0.81 m) and the attendant behind it (about 0.6 m) both have to fit
    S.zStart = a - 1.1; S.zEnd = b + CART.d / 2 + 0.7;
    if (S.zStart - S.zEnd < 2) return false;
    S.zMine = me ? Math.min(S.zStart, Math.max(S.zEnd, me.z0 + 0.3)) : null;
    return true;
  }

  function build(f) {
    const g = new THREE.Group();
    const u = f.plane.userData, liv = (u.cabin && u.cabin.tail) || 0x1f4d7a;
    const cart = buildGalleyCart({ color: liv, accent: 0xd9b13b, mat: cabinMat() });
    cart.userData.noAO = true;
    g.add(cart);
    const rig = makeRig();
    dressRig(rig, { shirt: 0x1d2738, pants: 0x1d2738, skin: [0xf0c8a0, 0xc68a5a, 0x8d5a3b, 0xe0b184][(u.planeName || '').length % 4], hair: 0x2a1d14, shoes: 0x111111, shortSleeve: false, hatStyle: 'none' });
    rig.root.scale.setScalar(RIG_SCALE);
    const who = new THREE.Group(); who.add(rig.root);
    who.position.z = CART.d / 2 + 0.3;                              // behind the trolley, hands on its handle
    who.rotation.y = Math.PI;                                       // facing aft, the way it goes
    g.add(who);
    g.traverse((o) => { if (o.isMesh) { o.userData.noAO = true; o.raycast = () => {}; } });
    S.rig = rig; S.who = who; S.cart = cart;
    return g;
  }

  // where the player is in the cabin (their seat when sitting)
  function me() { const s = cabin.seated; return s ? { x: s.x, z: s.z0 + 0.3, seated: true } : { ...cabin.pos, seated: false }; }

  function setSolid() {
    const P = cabin.plan; if (!P) return;
    if (!S.solid) { S.solid = { tag: 'trolley' }; P.solids.push(S.solid); }
    const hw = CART.w / 2 + 0.02;
    // the cart and the attendant behind it (forward of it going aft, aft of it going back)
    const back = S.phase === 'back';
    Object.assign(S.solid, { x0: S.ax - hw - 0.05, x1: S.ax + hw + 0.05, z0: S.z - CART.d / 2 - (back ? 0.55 : 0), z1: S.z + CART.d / 2 + (back ? 0 : 0.55) });
  }

  function update(dt, { f, alt, tripSec }) {
    if (!f || cabin.plane !== f) { if (S.f) reset(); return; }
    if (S.f !== f) { reset(); S.f = f; }
    const P = cabin.plan;
    if (!P) return;
    const cruising = f.phase !== 'park' && alt > CRUISE_M;
    if (S.phase === 'idle') {
      S.up = cruising ? S.up + dt : 0;
      if (S.up > 6 && tripSec >= MIN_TRIP_S && plan() && !(Math.abs(me().x - S.ax) < 0.6 && Math.abs(me().z - S.zStart) < 1.4 && !cabin.seated)) {
        S.g = build(f); cabin.group.add(S.g);
        S.z = S.zStart; S.phase = 'out'; S.nextStop = S.z - 2.4; S.stopT = 0; S.served = false; S.greeted = false;
        toast('🔔 *ding* "Ladies and gentlemen, the seat-belt sign is off. We will be coming down the aisle with snacks, drinks and the Snack & Show screen menu. Sit back and relax!"', 7500);
      }
      return;
    }
    if (S.phase === 'done') return;
    // the descent: pack up and go back to the galley quickly
    if (S.phase !== 'back' && !cruising) S.phase = 'back';
    const p = me();
    let v = 0;
    if (S.phase === 'out') {
      const atMine = S.zMine != null && !S.served && Math.abs(S.z - S.zMine) < 0.12;
      if (atMine) {
        S.wait += dt;
        if (!S.greeted) { S.greeted = true; toast('🧑‍✈️ "Hello there! Would you like a snack or a drink? I can also put on a show for your screen." · E — Snack & Show', 7000); }
        if (S.wait > 30) { S.served = true; S.wait = 0; }        // (you did not want anything: it moves on)
      } else if (S.stopT > 0) S.stopT -= dt;                    // serving the rows here
      else {
        const target = S.zMine != null && !S.served && S.zMine < S.z ? Math.max(S.zMine, S.z - SPEED * dt) : S.z - SPEED * dt;
        // someone standing in the aisle just in front: wait for them
        const blocked = !p.seated && Math.abs(p.x - S.ax) < 0.5 && p.z < S.z && S.z - CART.d / 2 - p.z < 0.45;
        if (!blocked) { v = (S.z - target) / Math.max(dt, 1e-4); S.z = target; }
        if (S.z <= S.nextStop) { S.stopT = 2.5; S.nextStop = S.z - 2.4; }
        if (S.z <= S.zEnd) { S.phase = 'back'; S.served = true; }
      }
    } else if (S.phase === 'back') {
      const blocked = !p.seated && Math.abs(p.x - S.ax) < 0.5 && p.z > S.z && p.z - (S.z + CART.d / 2) < 0.45;
      if (!blocked) { const nz = Math.min(S.zStart, S.z + BACK_SPEED * dt); v = (nz - S.z) / Math.max(dt, 1e-4); S.z = nz; }
      if (S.z >= S.zStart - 1e-3) {                              // back in the galley: put away
        S.phase = 'done'; closePanel();
        if (S.g && S.g.parent) S.g.parent.remove(S.g);
        if (S.solid) { const i = P.solids.indexOf(S.solid); if (i >= 0) P.solids.splice(i, 1); S.solid = null; }
        return;
      }
    }
    // pose: the trolley in the aisle; the attendant behind it (going aft) or in front pulling it (going back)
    S.g.position.set(S.ax, P.floorY, S.z);
    const back = S.phase === 'back';
    // going aft she is on the forward side pushing it; going back to the front she is on the aft side, still behind it
    S.who.position.z = back ? -(CART.d / 2 + 0.3) : CART.d / 2 + 0.3;
    S.who.rotation.y = back ? 0 : Math.PI;
    animateHuman(S.rig, { speed: Math.abs(v) / RIG_SCALE }, dt);
    // hands on the handle (arms forward and bent), or offering a snack while stopped at your row
    const offer = S.phase === 'out' && S.zMine != null && Math.abs(S.z - S.zMine) < 0.12 && !S.served;
    S.rig.armL.rotation.x = -0.85; S.rig.armL.userData.elbow.rotation.x = -0.55;
    S.rig.armR.rotation.x = offer ? -1.25 : -0.85; S.rig.armR.userData.elbow.rotation.x = offer ? -0.2 : -0.55;
    if (offer) S.rig.armR.rotation.z = 0.35 * Math.sign(p.x - S.ax || 1); else S.rig.armR.rotation.z = 0;
    S.rig.head.rotation.y = offer ? 0.5 * Math.sign(-(p.x - S.ax) || 1) : 0;
    setSolid();
  }

  function near() {
    if (!S.g || S.phase === 'idle' || S.phase === 'done' || !S.g.parent) return false;
    const p = me();
    return Math.abs(p.z - S.z) < 1.3 && Math.abs(p.x - S.ax) < 1.9;
  }
  function prompt() { return near() && !S.panel ? '🥨 E — Snack & Show: snacks, drinks and a show for your screen' : ''; }

  // ---------------------------------------------------------------- the menu
  function closePanel() { if (S.panel) { S.panel.remove(); S.panel = null; } if (S.keys) { window.removeEventListener('keydown', S.keys, true); S.keys = null; } }
  function use() {
    if (!near()) return false;
    closePanel();
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:10003;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-family:-apple-system,"Segoe UI",sans-serif;color:#fff';
    const btn = 'display:flex;align-items:center;gap:10px;width:100%;text-align:left;margin:0 0 6px;padding:10px 12px;border-radius:12px;border:2px solid #333;background:#2c2c2e;color:#fff;font:600 15px inherit;cursor:pointer';
    el.innerHTML = `<div style="width:min(460px,94vw);max-height:90vh;overflow:auto;background:#1c1c1e;border-radius:20px;padding:16px 16px 12px;box-shadow:0 12px 40px #000">
      <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:19px">🥨 Snack &amp; Show</b><button data-x style="background:#3a3a3c;color:#fff;border:0;border-radius:12px;padding:6px 10px;cursor:pointer">Close</button></div>
      <p style="color:#8e8e93;font-size:13px;margin:4px 0 10px">"What would you like? Snacks and drinks are free. Treats are paid with Phone Pay."</p>
      <h4 style="margin:6px 0;color:#c7c7cc;font-size:13px">SNACKS AND DRINKS</h4>
      ${SNACKS.map((x, i) => `<button data-snack="${i}" style="${btn}"><span style="font-size:24px">${x.emoji}</span><span style="flex:1">${x.name}</span><span style="color:${x.price ? '#ffd23b' : '#30d158'}">${x.price ? x.price + '🪙 ·  Pay' : 'FREE'}</span></button>`).join('')}
      <h4 style="margin:12px 0 6px;color:#c7c7cc;font-size:13px">SHOWS ON YOUR SCREEN</h4>
      ${SHOWS.map((s, i) => `<button data-show="${i}" style="${btn}"><span style="font-size:24px">${s.icon}</span><span style="flex:1">${s.name}<br><span style="font:500 12px inherit;color:#8e8e93">${s.blurb}</span></span><span style="color:#0a84ff">▶ Play</span></button>`).join('')}
    </div>`;
    document.body.appendChild(el);
    S.panel = el;
    for (const ev of ['pointerdown', 'mousedown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());
    el.addEventListener('click', (e) => { if (e.target === el) closePanel(); });
    el.querySelector('[data-x]').onclick = closePanel;
    el.querySelectorAll('[data-snack]').forEach((b) => b.onclick = () => {
      const x = SNACKS[+b.dataset.snack];
      const done = () => { S.wait = Math.max(S.wait, 18); toast(`${x.emoji} ${x.say}`, 5000); };      // (the trolley stays a little longer, in case you want a show too)
      closePanel();
      const thing = { id: 'inflight_' + x.id, name: x.name, emoji: x.emoji, look: 'pack', price: x.price }, no = stockRefusal(thing);
      if (no) { toast(no, 9000); return; }                                           // (the trolley was loaded from the same kitchens as the shops)
      if (x.price && applePay) applePay.charge('Snack & Show trolley', x.price, () => { stockBought(thing); done(); }, `${x.emoji} ${x.name}`);
      else done();
    });
    el.querySelectorAll('[data-show]').forEach((b) => b.onclick = () => {
      const s = SHOWS[+b.dataset.show];
      closePanel(); S.wait = Math.max(S.wait, 18);
      playShow(s);
      toast(`📺 "${s.name}" is on your screen. Enjoy the show! (Esc stops it)`, 4500);
    });
    S.keys = (e) => { if (e.code === 'Escape' || e.code === 'KeyE') { closePanel(); e.stopPropagation(); e.preventDefault(); } };
    setTimeout(() => { if (S.panel) window.addEventListener('keydown', S.keys, true); }, 0);
    return true;
  }

  return { update, near, use, prompt, reset, get state() { return { phase: S.phase, z: S.z, ax: S.ax, zMine: S.zMine, zStart: S.zStart, zEnd: S.zEnd, served: S.served }; }, SNACKS };
}
