// cota-paddocklife.js — the everyday life of a real Formula 1 paddock, in all three TX Speedway paddocks.
//
// The owner asked on 12 Dec 2026: "Please add more items in the paddock like in the real paddock. I would like you to go
// watch some youtube videos of people in the paddock first. Then i would like you to add the things you see. I would like
// you to do this to all paddock buildings. The player should be able to do as much as possible with the new features."
//
// What paddock walk-throughs, team "paddock life" pages and paddock guides show, and what this file adds for it
// (docs/OVERHAUL.md has the list with sources):
//   - team staff and drivers get about on electric SCOOTERS (and bikes)  -> scooter racks; take one and RIDE it round
//     the paddock (cota-paddocklife ride: E at a rack, E again to get off; it goes back by itself if you leave); crew
//     riding scooters along the paddock roads
//   - the PIRELLI TYRE FITTING area: machines, racks of every compound, fitters, tyre sets wheeled out on trolleys
//     -> a fitting tent in the F1 paddock and one in the support paddock (F2 and F3 run Pirelli too); FIT A TYRE
//     yourself (5 steps) for the Pirelli Tyre Fitter Badge; ask the Pirelli engineer
//   - the MEDIA PEN: drivers stop at a backdrop, TV cameras and reporters with microphones -> the F1 paddock's pen now has
//     its cameras, reporters and a driver being interviewed (in turn, while the drivers are at the circuit); ASK THE
//     DRIVER one of ten questions (their answers are driverchat.js's); wave at the camera. A small pen in the support
//     paddock, and an F1 TV live position on the Turn 15 Paddock's forecourt
//   - DRIVER ARRIVALS: photographers lined up inside the gate, flashes as the drivers walk in each morning -> do your own
//     arrival walk for the Paddock Arrival Photo
//   - FREIGHT: flight cases in team colours, a fork-lift loading the trucks -> a freight yard in the F1 and support
//     paddocks; read a case's label; help the freight crew load six cases (10 coins, once a game day)
//   - HOSPITALITY food and drink, baristas -> a coffee cart in each paddock (hot chocolate, lemonade, smoothies),
//     sold through the supply chain's stock rule
//   - drivers warming up with their PHYSIO (reaction ball catches) and keepy-uppies with a football -> a warm-up corner;
//     play reaction catch with the physio (5 throws) or try keepy-uppies
//
// Places (claimed in docs/OVERHAUL.md):
//   F1 paddock (cotalayout a, n): Pirelli tent a -266..-236 n 154..172 · freight yard a -224..-192 n 150..176 · coffee
//     cart a -300 n 118 · warm-up corner a -178..-156 n 126..142 · photographers a 44..74 n 92..97 · media pen as before
//     (a -136..-124 n 116..122) · scooter racks where the static scooters were (garage middle + 8.5, n 87.4) · riders'
//     loop n 116..121 a -460..-150
//   support paddock (s along the lap, lat): stations at lat -146..-178, s 4440..5000; riders' lane lat -139
//   Turn 15 Paddock (its building frame, x out of the glass is negative): forecourt x -12..-2, z -27..27
import * as THREE from 'three';
import { siteXY, SKIN } from './cotafans.js';
import { sign } from './terminal.js';
import { makeRig, dressRig, animateHuman, settleHuman } from './gfx/human.js';
import { scooterParts, buildScooter, bikeParts, tvCameraParts, handCameraParts, tyreParts, tyreMachineParts, tyreRackParts, flightCaseParts, coffeeCartParts, COMPOUND } from './gfx/paddockkit.js';
import { createForkliftRun } from './gfx/warehousekit.js';
import { addBlocker, meshHeightAt } from './world.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { extendShop } from './shop.js';
import { stockRefusal, stockBought } from './stockrule.js';
import { TEAMS } from './cotarace.js';
import { QUESTIONS, ANSWERS } from './driverchat.js';
import { RIDE_BUSY, MEET_BUSY } from './cotaweekend.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const PIRELLI_Y = 0xf6d10a, PIRELLI_R = 0xd0021b, BLK = 0x17181b;
const SCALE = 0.64;
const _Y = new THREE.Vector3(0, 1, 0), _qy = new THREE.Quaternion(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const BALL_MAT = new THREE.MeshStandardMaterial({ color: 0xd8f03a, roughness: 0.8 }), FOOTBALL_MAT = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.6 });
// an F1 tyre lying flat on its tread side (axle up): rubber, the compound's band on top, the rim's dark centre
const flatTyre = (compound, x = 0, y = 0, z = 0) => [{ geo: CY(0.36, 0.36, 0.37, 24), color: BLK, x, y: y + 0.185, z }, { geo: new THREE.TorusGeometry(0.28, 0.012, 6, 28), color: COMPOUND[compound] ?? compound, x, y: y + 0.371, z, rx: Math.PI / 2 }, { geo: CY(0.23, 0.23, 0.372, 18), color: 0x2b2d31, x, y: y + 0.185, z }];                                                // the shared person's scale (cotafans.js person)

// ---------------------------------------------------------------- what is sold or earned here
const ex = (name, emoji, price, look, c, a, extra = {}) => ({ name, emoji, price, look, c, a, ...extra });
export const LIFE_STORES = {
  coffee: { id: 'cota_paddock_coffee', name: 'PADDOCK COFFEE CART', col: 0x1d1f23, fg: '#f2c12e', clerk: 0x1d1f23, blurb: 'What the crews drink between sessions.',
    items: [ex('Paddock Hot Chocolate', '☕', 3, 'cup', 0x6b3e26, 0xf4f4f4, { sub: 'With whipped cream' }), ex('Fresh Lemonade', '🍋', 3, 'cup', 0xf2e94e, 0xf4f4f4, { sub: 'Squeezed at the cart' }),
      ex('Papaya Smoothie', '🥭', 4, 'cup', 0xff8000, 0xf4f4f4, { sub: 'Mango, papaya and orange' }), ex('Babyccino', '🥛', 2, 'cup', 0xf4efe6, 0x6b3e26, { sub: 'Frothy milk with chocolate on top' })] },
  prizes: { id: 'cota_paddocklife_prize', name: 'PADDOCK', col: 0x17181b, fg: '#ffffff', items: [
    ex('Pirelli Tyre Fitter Badge', '🛞', 0, 'trophy', PIRELLI_Y, BLK, { sub: 'You fitted a grand prix tyre yourself in the paddock' }),
    ex('Paddock Arrival Photo', '📸', 0, 'photo', 0x17181b, 0xf4f4f4, { sub: 'Your arrival walk, snapped by the paddock photographers' }),
    ex('Freight Crew Lanyard', '🎫', 0, 'card', 0xf07a1a, 0x17181b, { sub: 'You helped load the team freight' })] },
};
extendShop({ looks: {}, stores: Object.values(LIFE_STORES) });
const PRIZE = { fitter: LIFE_STORES.prizes.items[0], photo: LIFE_STORES.prizes.items[1], lanyard: LIFE_STORES.prizes.items[2] };

// ---------------------------------------------------------------- riding a scooter: the body's pose
// (rig units: the shared rig is 2.75 tall; `sp` is speed in rig units a second). One foot forward on the deck, the other
// behind, knees soft, hands on the bars, a lean into turns.
function scooterPose(rig, sp, dt, { turn = 0 } = {}) {
  const A = rig.anim; A.t += dt;
  A.roll = (A.roll || 0) + ((Math.max(-0.3, Math.min(0.3, -turn * 0.06))) - (A.roll || 0)) * Math.min(1, dt * 5);
  const bob = Math.sin(A.t * 7) * 0.015 * Math.min(1, sp / 4);
  const leg = (L, h, k) => { L.rotation.set(h, 0, 0); L.userData.knee.rotation.x = k; L.userData.ankle.rotation.x = -h - k; };
  leg(rig.legL, -0.28, 0.3 + bob); leg(rig.legR, 0.3, 0.32 - bob);
  rig.legL.rotation.y = 0.12; rig.legR.rotation.y = -0.1;
  for (const [arm, s] of [[rig.armL, -1], [rig.armR, 1]]) { arm.rotation.set(-0.72, 0, s * 0.12); arm.userData.elbow.rotation.x = -0.42; }
  rig.chest.rotation.set(0.12, 0, A.roll); rig.hips.rotation.set(0, 0, A.roll * 0.5);
  if (rig.head) rig.head.rotation.set(-0.08, 0, 0);
}
const clearPose = (rig) => { rig.chest.rotation.set(0, 0, 0); rig.hips.rotation.set(0, 0, 0); rig.legL.rotation.y = rig.legR.rotation.y = 0; rig.root.position.y = 0; };

// a person stood still, posed by hand (arms out to hold something, etc.)
function rigAt(parent, look, x, y, z, face) {
  const rig = makeRig(); dressRig(rig, look); rig.root.scale.setScalar(SCALE);
  const h = new THREE.Group(); h.add(rig.root); h.position.set(x, y, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0);
  h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); parent.add(h); return { rig, g: h };
}
const crewLook = (t, k = 0) => ({ shirt: t.c[0], pants: k % 2 ? 0x2b2d31 : 0x1d1f23, skin: SKIN[k % SKIN.length], hatStyle: k % 3 === 0 ? 'cap' : 'none', hatColor: t.c[1], shoes: 0x1c1c20, hair: [0x3a2a1c, 0x1c1410, 0x8a5a2b, 0xd8b26a][k % 4] });
const PIRELLI_LOOK = (k) => ({ shirt: PIRELLI_Y, pants: BLK, skin: SKIN[k % SKIN.length], hatStyle: 'cap', hatColor: BLK, shoes: 0x1c1c20, hair: 0x3a2a1c });

// o: { weekend: () => W, sites: { main: { A, gy, ry, inside }, support: { fr, P, ground, closestS, g0, g1 }, t15: { W, gy, ry, toLocal } } }
export function buildPaddockLife(root, o) {
  const group = new THREE.Group(); group.name = 'paddocklife'; root.add(group);
  const amen = [], updaters = [], sites = [], zones = [];
  const rng = mulberry32(20261212);
  const W = () => (o.weekend ? o.weekend() : null);
  const driversHere = () => { const w = W(); return !w || w.drivers === 'circuit'; };
  const hourNow = () => { const w = W(); return w ? w.hour : 11; };

  // ---------------------------------------------------------------- a place: a flat frame (siteXY) at one height
  // each paddock hands us a way to get a (world x, z, ground y, turn) for a spot in its own measure
  const mk = (x, gy, z, ry) => { const S = siteXY(group, x, gy, z, ry); sites.push(S); return S; };
  const amenAt = (S, x, z, r, kind, label, use, extra = {}) => { const [wx, wz] = S.W(x, z); const a = { x: wx, z: wz, y: S.gy, r, kind, label, use, ...extra }; if (typeof label === 'function') Object.defineProperty(a, 'label', { get: label }); S.amen = S.amen || []; S.amen.push(a); amen.push(a); return a; };
  // put a builder's parts at (x, y, z) in a site, the whole lot turned by ry (each part's own turn composed after it)
  const partsAt = (S, list, x, y, z, ry = 0) => { const c = Math.cos(ry), s = Math.sin(ry); _qy.setFromAxisAngle(_Y, ry); for (const p of list) { _e.set(p.rx || 0, p.ry || 0, p.rz || 0); _q.setFromEuler(_e).premultiply(_qy); _e.setFromQuaternion(_q); S.parts.push({ ...p, x: x + (p.x || 0) * c + (p.z || 0) * s, y: y + (p.y || 0), z: z - (p.x || 0) * s + (p.z || 0) * c, rx: _e.x, ry: _e.y, rz: _e.z }); } };

  // ================================================================ SCOOTERS: racks you can take one from, and ride
  const ride = { on: false, player: null, rack: null, sc: null, zone: null };
  const racks = [];
  function scooterRack(S, x, z, face, cols, zone) {
    // a low steel rail with a sign, n scooters stood in it side by side, front wheels in the rail
    const n = cols.length, c = Math.cos(face), s = Math.sin(face);
    const across = (k) => (k - (n - 1) / 2) * 0.75;                     // side by side along the rack (across the scooters)
    const rackParts = [{ geo: B(n * 0.75 + 0.3, 0.06, 0.06), color: 0x8a9099, y: 0.42, z: 0.55 }, { geo: B(0.06, 0.42, 0.06), color: 0x8a9099, x: -(n * 0.75 + 0.3) / 2, y: 0.21, z: 0.55 }, { geo: B(0.06, 0.42, 0.06), color: 0x8a9099, x: (n * 0.75 + 0.3) / 2, y: 0.21, z: 0.55 },
      { geo: B(n * 0.75 + 0.3, 0.02, 1.5), color: 0x3a3d42, y: 0.01 }];
    partsAt(S, rackParts, x, 0, z, face);
    const meshes = cols.map(([col, acc], k) => {
      const sc = buildScooter({ color: col, accent: acc }); sc.group.position.set(x + across(k) * c, 0, z - across(k) * s); sc.group.rotation.y = face;
      sc.group.traverse((m) => { if (m.isMesh) m.castShadow = true; }); S.detail.add(sc.group); return { sc, col, acc };
    });
    const [bx, bz] = S.W(x, z); addBlocker(bx, bz, S.ry + face, (n * 0.75 + 0.3) / 2, 0.75, S.gy + 1.2);
    const rack = { S, x, z, meshes, zone, free: n };
    racks.push(rack);
    amenAt(S, x + 1.5 * s, z + 1.5 * c, 2.0, 'scooter', () => (ride.on ? '🛴 You are on a scooter: press E to get off first' : rack.free ? '🛴 Press E — take a paddock scooter and ride (E again to get off)' : '🛴 All this rack\'s scooters are out. Try the next rack'), (ctx) => takeScooter(ctx, rack));
    return rack;
  }
  function takeScooter(ctx, rack) {
    const pl = ctx.player; if (!pl || ride.on) return;
    if (pl.riding) return;
    if (!rack.free) { ctx.toast('🛴 All the scooters here are out. There is another rack along the paddock.', 3500); return; }
    const m = rack.meshes.find((q) => q.sc.group.visible); m.sc.group.visible = false; rack.free--;
    const sc = buildScooter({ color: m.col, accent: m.acc }); sc.group.scale.setScalar(1 / pl.scale); pl.body.add(sc.group);
    pl.rig.root.position.y = sc.deckY / pl.scale;
    pl.mount = { speed: 5.5, fast: 8.0, pose: (rig, sp, dt, q) => { scooterPose(rig, sp, dt, q); rig.root.position.y = sc.deckY / pl.scale; for (const w of sc.wheels) w.rotation.x += sp * pl.scale * dt / w.userData.r; } };
    Object.assign(ride, { on: true, player: pl, rack, sc, m, zone: rack.zone, toast: ctx.toast });
    ctx.toast('🛴 Off you go! WASD to ride, Shift for full speed (about 29 km/h, the paddock limit). E to get off. Scooters stay inside the paddock.', 6500);
    if (ctx.note) ctx.note('paddockscooter', 1);
  }
  function endRide(msg, toast) {
    if (!ride.on) return;
    const pl = ride.player;
    pl.mount = null; if (ride.sc.group.parent) ride.sc.group.parent.remove(ride.sc.group);
    clearPose(pl.rig);
    ride.m.sc.group.visible = true; ride.rack.free++;
    ride.on = false;
    if (msg && toast) toast(msg, 4000);
  }
  // while you ride, E anywhere gets you off (an amenity that follows you)
  const offAmen = { x: 0, z: 0, y: null, r: 1.2, kind: 'scooteroff', label: '🛴 Press E — get off the scooter (it rolls back to its rack)', use: (ctx) => endRide('🛴 You hop off. A runner takes the scooter back to its rack.', ctx.toast) };

  // crew riding scooters round a loop (world points), a rig standing on each
  function riders(path, n, ground, teams) {
    const L = [], cum = [0];
    for (let k = 1; k <= path.length; k++) { const a = path[k - 1], b = path[k % path.length]; cum.push(cum[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const total = cum[cum.length - 1];
    const list = [];
    for (let k = 0; k < n; k++) {
      const t = teams[k % teams.length], sc = buildScooter({ color: BLK, accent: t.c[0] });
      const rig = makeRig(); dressRig(rig, crewLook(t, k)); rig.root.scale.setScalar(SCALE); rig.root.position.y = sc.deckY;
      sc.group.add(rig.root); sc.group.traverse((m) => { if (m.isMesh) m.castShadow = true; }); group.add(sc.group);
      list.push({ sc, rig, s: total * k / n, v: 3.6 + (k % 3) * 0.5, yaw: 0 });
    }
    const at = (s) => { s = ((s % total) + total) % total; let i = 1; while (cum[i] < s) i++; const a = path[i - 1], b = path[i % path.length], u = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
    const R = { list, update(dt) { for (const r of list) { r.s += r.v * dt; const [x, z, yaw] = at(r.s); let d = yaw - r.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; r.yaw += d * Math.min(1, dt * 4); r.sc.group.position.set(x, ground(x, z), z); r.sc.group.rotation.y = r.yaw; scooterPose(r.rig, r.v / SCALE, dt, { turn: d / Math.max(dt, 1e-3) * 0.25 }); for (const w of r.sc.wheels) w.rotation.x += r.v * dt / w.userData.r; } },
      show(v) { for (const r of list) r.sc.group.visible = v; } };
    return R;
  }

  // ================================================================ PIRELLI tyre fitting
  // an open tent (w across z, d deep along x from its front at x0), four machines with a fitter at each, racks of tyres
  // along the back, tyre sets on trolleys waiting at the front; the Pirelli engineer's desk.
  function pirelliTent(S, x0, z0, w, d, { compounds = ['S', 'M', 'H', 'I', 'W'], label = 'PIRELLI · TYRE FITTING' } = {}) {
    // floor, posts, a flat white roof with the yellow and red valance
    S.floor.push({ geo: B(d, 0.1, w), color: 0xdedbd4, x: x0 + d / 2, y: 0.05, z: z0 });
    for (let x = x0; x <= x0 + d + 0.01; x += d / 2) for (const sd of [-1, 1]) S.box(0.14, 4.2, 0.14, 0xe8e8e8, x, 2.1, z0 + sd * (w / 2 - 0.1));
    S.box(d + 0.6, 0.12, w + 0.6, 0xf4f4f4, x0 + d / 2, 4.26, z0);
    S.box(0.08, 0.7, w + 0.6, PIRELLI_Y, x0 - 0.3, 3.9, z0); S.box(0.09, 0.12, w + 0.62, PIRELLI_R, x0 - 0.3, 3.5, z0);
    for (const sd of [-1, 1]) { S.box(d + 0.6, 0.7, 0.08, PIRELLI_Y, x0 + d / 2, 3.9, z0 + sd * (w / 2 + 0.3)); }
    S.box(0.2, 4.2, w, 0xf4f4f4, x0 + d, 2.1, z0); S.block(x0 + d, z0, 0.2, w / 2, 4.2);          // the back wall
    sign(S.group, label, '#f6d10a', '#17181b', Math.min(w - 2, 12), 0.62, x0 - 0.36, 3.9, z0, -Math.PI / 2, { lit: true, px: 1536 });
    for (const sd of [-1, 1]) for (let x = x0; x <= x0 + d + 0.01; x += d / 2) S.block(x, z0 + sd * (w / 2 - 0.1), 0.12, 0.12, 4.2);
    // racks along the back wall
    const nR = Math.max(1, Math.floor((w - 2) / 3.6));
    for (let k = 0; k < nR; k++) partsAt(S, tyreRackParts(compounds.slice(k % compounds.length).concat(compounds), { bays: 4, full: 0.85 }), x0 + d - 0.75, 0.1, z0 - (nR - 1) * 1.8 + k * 3.6, -Math.PI / 2);
    S.block(x0 + d - 0.75, z0, 0.45, nR * 1.8, 2.6);
    // four machines in a row across the middle, a fitter at each, a stack of fitted tyres beside
    const machines = [];
    const nM = Math.min(4, Math.floor(w / 3.2));
    for (let k = 0; k < nM; k++) {
      const mz = z0 - (nM - 1) * 1.6 + k * 3.2, mx = x0 + d * 0.45;
      partsAt(S, tyreMachineParts({ color: PIRELLI_R }), mx, 0.1, mz, -Math.PI / 2);
      S.block(mx, mz, 0.6, 0.6, 2.0);
      for (let j = 0; j < 3; j++) S.parts.push(...flatTyre(compounds[(k + j) % compounds.length], mx + 0.2, 0.1 + j * 0.375, mz + 1.15));
      // the tyre on the turntable (lying flat, turns while the head pulls it on)
      const holder = new THREE.Mesh(mergeParts(flatTyre(compounds[k % compounds.length])), PART_MAT);
      holder.position.set(mx, 0.1 + 0.805, mz); holder.castShadow = true; S.detail.add(holder);
      const f = rigAt(S.detail, PIRELLI_LOOK(k), mx - 1.0, 0.1, mz, Math.PI / 2);
      machines.push({ holder, f, k });
    }
    // trolleys of finished sets at the front, each four tyres high, team tags
    for (let k = 0; k < 4; k++) {
      const tz = z0 - w / 2 + 1.5 + k * 1.4;
      partsAt(S, [{ geo: B(0.9, 0.08, 1.0), color: 0x5a5f66, y: 0.3 }, { geo: B(0.05, 1.3, 0.05), color: 0x5a5f66, x: -0.42, y: 0.95, z: -0.45 }, { geo: B(0.05, 1.3, 0.05), color: 0x5a5f66, x: -0.42, y: 0.95, z: 0.45 }], x0 + 1.0, 0.1, tz);
      for (let j = 0; j < 4; j++) S.parts.push(...flatTyre(compounds[(k + j) % 3], x0 + 1.0, 0.1 + 0.34 + j * 0.375, tz));
      S.block(x0 + 1.0, tz, 0.5, 0.55, 2.0);
    }
    // the engineer's desk at the side with a laptop and the barcode scanner
    const ex0 = x0 + d * 0.8, ez = z0 + w / 2 - 1.6;
    S.box(1.6, 0.05, 0.8, 0xf4f4f4, ex0, 0.85, ez); for (const sx of [-0.7, 0.7]) S.box(0.05, 0.8, 0.7, 0x8a9099, ex0 + sx, 0.45, ez);
    S.box(0.36, 0.02, 0.26, 0x2b2d31, ex0, 0.89, ez); S.parts.push({ geo: B(0.36, 0.24, 0.02), color: 0x2b2d31, x: ex0 + 0.12, y: 1.0, z: ez, ry: Math.PI / 2, rx: -0.2 });
    S.block(ex0, ez, 0.85, 0.45, 1.0);
    const eng = rigAt(S.detail, { ...PIRELLI_LOOK(2), shirt: BLK, hatStyle: 'none' }, ex0 + 0.75, 0.1, ez, -Math.PI / 2);
    // the game: fit a tyre (at the free machine nearest the front), and the engineer's facts
    const STEPS = ['Lift the rim onto the turntable: the clamps grip it', 'Wipe the bead with tyre soap so the rubber slides on', 'Press the pedal: the table turns and the head pulls the tyre over the rim', 'Fill it with air until the bead POPS onto the rim, then set 23 psi', 'Scan the barcode: this tyre is now on the team\'s list for the weekend'];
    const gm = machines[0];
    let step = 0, spin = 0;
    amenAt(S, gm.f.g.position.x - 0.2, gm.f.g.position.z - 1.4, 1.8, 'pirellifit', () => `🛞 Press E — fit a grand prix tyre (${step + 1} of 5)`, (ctx) => {
      ctx.toast(`🛞 ${step + 1}/5 · ${STEPS[step]}.`, 4500);
      if (step === 2) spin = 4;
      step++;
      if (step === 5) {
        step = 0;
        if (ctx.owns && ctx.owns(PRIZE.fitter.id)) ctx.toast('🛞 Another one done! The fitters do one about every two and a half minutes, about 1,800 a race weekend.', 6000);
        else { ctx.give(PRIZE.fitter.id); ctx.toast('🛞 Perfect fit! The Pirelli Tyre Fitter Badge is in your backpack.', 6500); }
        if (ctx.note) ctx.note('pirellifit', 1);
      }
    });
    const FACTS = ['Every set of tyres has a barcode. The FIA reads it, so every team only uses the sets it was given.', 'About 1,800 tyres come to a grand prix, and the fitters put every one on its rim here before Friday.', 'Red is soft (fastest, wears out first), yellow medium, white hard. Green and blue are for the rain.', 'Used tyres come back here after each session. The rims go back to the team; the rubber is sent away to be recycled.', 'Before they go on the car the tyres sit in electric blankets to warm them up, so they grip from the first corner.'];
    let fact = 0;
    amenAt(S, ex0 - 0.9, ez, 1.6, 'pirelliask', '🧑‍🔧 Press E — ask the Pirelli engineer', (ctx) => { ctx.toast('🧑‍🔧 ' + FACTS[fact % FACTS.length], 7000); fact++; });
    updaters.push({ S, update(dt, t) {
      for (const m of machines) {
        const busy = m === gm ? spin > 0 : true;
        if (busy) m.holder.rotation.y += dt * (m === gm ? 3 : 1.2 + m.k * 0.2);
        const ph = t * 1.6 + m.k;
        m.f.rig.armL.rotation.x = -0.8 + Math.sin(ph) * 0.25; m.f.rig.armR.rotation.x = -0.7 - Math.sin(ph * 1.3) * 0.3;
        m.f.rig.armL.userData.elbow.rotation.x = -0.6; m.f.rig.armR.userData.elbow.rotation.x = -0.5;
      }
      if (spin > 0) spin -= dt;
      eng.rig.armR.rotation.x = -0.5 + Math.sin(t * 0.8) * 0.1;
    } });
  }

  // ================================================================ MEDIA PEN (live)
  // cams: TV cameras, reporters with microphones, and a driver at the backdrop being interviewed in turn
  // spot = the frame point where the driver stands, facing the reporters along -x
  function mediaPen(S, x, z, { drivers = 'f1', wide = 10, backdrop = false, name = 'MEDIA PEN' } = {}) {
    const RX = x - 3.4, CX = x - 5.4;                                          // where the reporters and the cameras stand
    if (backdrop) {
      S.box(0.2, 2.6, wide + 2, 0x0f2a4a, x + 1.2, 1.3, z); S.block(x + 1.2, z, 0.12, (wide + 2) / 2, 2.6);
      sign(S.group, name, '#0f2a4a', '#ffffff', Math.min(wide, 9), 0.7, x + 1.08, 2.15, z, -Math.PI / 2, { lit: false, px: 1536 });
      for (let k = 0; k < 5; k++) { S.box(0.06, 1.0, 1.9, 0xd9dbe0, x - 2.0, 0.5, z - 4 + k * 2); S.box(0.08, 0.06, 2.0, 0x8a8f96, x - 2.0, 1.02, z - 4 + k * 2); }
      S.block(x - 2.0, z, 0.1, 5, 1.1);
    }
    // two TV cameras behind the reporters, a boom microphone, four reporters
    for (const dz of [-2.6, 2.6]) { partsAt(S, tvCameraParts({ tag: dz < 0 ? 0xe10600 : 0x0b5fd1 }), CX, 0, z + dz, Math.PI / 2 - Math.sign(dz) * 0.3); S.block(CX, z + dz, 0.5, 0.5, 1.8); }
    const reps = [];
    for (let k = 0; k < 4; k++) {
      const rz = z - 2.4 + k * 1.6, r = rigAt(S.detail, { shirt: [0x2b3a55, 0xf4f4f4, 0x6b2d5c, 0x1d1f23][k], pants: 0x2b2d31, skin: SKIN[(k + 1) % 4], hatStyle: 'none', hair: [0x3a2a1c, 0xd8b26a, 0x1c1410, 0x8a5a2b][k], shoes: 0x1c1c20 }, RX, 0, rz, Math.PI / 2);
      // a microphone with its broadcaster's flag, held out at arm's length
      r.rig.armR.rotation.set(-1.35, 0, 0.18); r.rig.armR.userData.elbow.rotation.x = -0.1;
      const mic = new THREE.Mesh(mergeParts([{ geo: CY(0.016, 0.014, 0.24, 10), color: BLK, y: -0.12 }, { geo: new THREE.SphereGeometry(0.035, 12, 8), color: 0x2b2d31, y: 0.02 }, { geo: B(0.07, 0.06, 0.07), color: [0xe10600, 0x0b5fd1, 0xf2c12e, 0x16a34a][k], y: -0.05 }]), PART_MAT);
      mic.position.set(0.02, -0.5, 0.05); mic.rotation.x = Math.PI / 2 - 0.3; mic.scale.setScalar(1 / SCALE); r.rig.armR.userData.elbow.add(mic);
      reps.push(r);
    }
    // the interviewee
    const driver = rigAt(S.detail, { shirt: 0xf4f4f4, pants: 0x1d1f23, skin: SKIN[1], hatStyle: 'cap', hatColor: 0xf4f4f4, shoes: 0x1c1c20 }, x, 0, z, -Math.PI / 2);
    const list = drivers === 'f1' ? TEAMS.flatMap((t) => t.drivers.map(([n, code]) => ({ name: n, code, team: t }))) : SUPPORT_TALK;
    let cur = 0, q = 0, swapT = 0;
    const who = () => list[cur % list.length];
    const dress = () => { const d = who(), t = d.team; dressRig(driver.rig, { shirt: t.c[0], pants: 0x1d1f23, skin: SKIN[cur % 4], hatStyle: 'cap', hatColor: t.c[1], shoes: 0x1c1c20, hair: 0x3a2a1c }); animateHuman(driver.rig, { speed: 0 }, 0); };
    dress();
    const present = () => drivers !== 'f1' || (driversHere() && !RIDE_BUSY.has(who().code) && !MEET_BUSY.has(who().code));
    amenAt(S, RX - 0.3, z + 3.6, 2.2, 'mediapen', () => (present() ? `🎤 Press E — ask ${who().name}: "${(drivers === 'f1' ? QUESTIONS : SUPPORT_Q)[q % 10]}"` : '🎤 The media pen fills up when the drivers are at the circuit (Friday to Sunday, daytime)'), (ctx) => {
      if (!present()) { ctx.toast('🎤 No driver at the pen right now. They come in turn while they are at the circuit, between their sessions.', 5000); return; }
      const d = who(), Q = drivers === 'f1' ? QUESTIONS : SUPPORT_Q, A = drivers === 'f1' ? ANSWERS[d.code] : d.answers;
      const k = q % Q.length; q++;
      ctx.toast(`🎤 You: "${Q[k]}"\n${d.name}: "${A ? A[k] : 'Great question! Ask me again after the session.'}"`, 11000);
      if (ctx.note) ctx.note('mediapen', 1);
    });
    amenAt(S, CX + 0.8, z, 1.4, 'tvwave', '📺 Press E — wave to the TV camera', (ctx) => ctx.toast('📺 The red light is on: you are LIVE on the race broadcast! Somewhere a commentator says "and a big wave from the paddock".', 6000));
    updaters.push({ S, update(dt, t) {
      swapT += dt; if (swapT > 120) { swapT = 0; cur++; q = 0; dress(); }
      const here = present(); driver.g.visible = here;
      if (here) { driver.rig.armL.rotation.x = -0.25 + Math.sin(t * 2.1) * 0.25; driver.rig.armR.rotation.x = -0.15 + Math.sin(t * 1.4 + 1) * 0.2; driver.rig.head.rotation.y = Math.sin(t * 0.5) * 0.35; }
      for (const [k, r] of reps.entries()) r.rig.head.rotation.y = Math.sin(t * 0.3 + k) * 0.15;
    } });
  }

  // ================================================================ ARRIVAL PHOTOGRAPHERS
  // a rope line and photographers with long lenses facing the walkway; flashes when someone walks in
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
  const flashGeo = new THREE.SphereGeometry(0.06, 10, 8);
  let _camGeo = null; const CAM_GEO = () => _camGeo || (_camGeo = mergeParts(handCameraParts()));
  function photographers(S, x, z, n, face) {
    const len = n * 1.1 + 1, c = Math.cos(face), s = Math.sin(face);
    // rope on posts in front of them (+z of their facing)
    const fx = x + s * 0.9, fz = z + c * 0.9;
    for (let k = 0; k <= n; k++) { const o = (k - n / 2) * 1.1; partsAt(S, [{ geo: CY(0.04, 0.05, 1.0, 12), color: 0xb9a26a, y: 0.5 }, { geo: CY(0.16, 0.18, 0.05, 16), color: 0xb9a26a, y: 0.03 }], fx + o * c, 0, fz - o * s); }
    partsAt(S, [{ geo: B(len - 1, 0.05, 0.05), color: 0x7a0e1a, y: 0.92 }], fx, 0, fz, face);
    const [bx, bz] = S.W(fx, fz); addBlocker(bx, bz, S.ry + face, (len - 1) / 2, 0.15, S.gy + 1.0);
    // paving under the whole line and the walk in front of it, and a step for the back row
    partsAt(S, [{ geo: B(len + 2, 0.06, 6.2), color: 0xa9adb3, y: 0.03 }], x + s * 1.6, 0, z + c * 1.6, face);
    partsAt(S, [{ geo: B(len, 0.3, 1.0), color: 0x3a3d42, y: 0.15 }], x - s * 0.8, 0, z - c * 0.8, face);
    const shooters = [];
    for (let k = 0; k < n; k++) {
      const o = (k - (n - 1) / 2) * 1.1, back = k % 2, px = x + o * c - s * back * 0.8, pz = z - o * s - c * back * 0.8;
      const r = rigAt(S.detail, { shirt: [0x1d1f23, 0x2b3a55, 0x3a3d42, 0xf4f4f4][k % 4], pants: 0x2b2d31, skin: SKIN[k % 4], hatStyle: k % 3 ? 'none' : 'cap', hatColor: 0x1d1f23, hair: 0x3a2a1c, shoes: 0x1c1c20 }, px, back * 0.3, pz, face);
      // camera up at the eye: both arms raised, the camera in front of the face
      r.rig.armL.rotation.set(-1.45, 0, 0.45); r.rig.armR.rotation.set(-1.4, 0, -0.4); r.rig.armL.userData.elbow.rotation.x = -1.1; r.rig.armR.userData.elbow.rotation.x = -1.15;
      const hk = 1 / (SCALE * r.rig.head.scale.x);                       // (the head is scaled: undo it so the camera is real size)
      const cam = new THREE.Mesh(CAM_GEO(), PART_MAT); cam.position.set(0, 0.12 * hk, 0.1 * hk); cam.scale.setScalar(hk); r.rig.head.add(cam);
      const fl = new THREE.Mesh(flashGeo, flashMat); fl.position.set(0, 0.09, 0.04); cam.add(fl); fl.visible = false;
      shooters.push({ r, fl, t: 0 });
    }
    let burst = 0;
    const flashAll = (sec) => { burst = sec; };
    amenAt(S, x + s * 2.6, z + c * 2.6, 2.6, 'arrival', '📸 Press E — do your paddock arrival walk for the photographers', (ctx) => {
      flashAll(4);
      if (ctx.owns && ctx.owns(PRIZE.photo.id)) ctx.toast('📸 Flash, flash, flash! Looking good. (You already have your Paddock Arrival Photo.)', 4500);
      else { ctx.give(PRIZE.photo.id); ctx.toast('📸 "Over here! Over here!" Flashes everywhere. Your Paddock Arrival Photo is in your backpack.', 6500); }
      if (ctx.note) ctx.note('arrival', 1);
    });
    updaters.push({ S, update(dt) {
      const h = hourNow(), morning = driversHere() && h >= 7.5 && h < 10.5;
      if (burst > 0) burst -= dt;
      for (const p of shooters) {
        p.t -= dt;
        const rate = burst > 0 ? 6 : morning ? 0.35 : 0.02;
        if (p.t <= 0 && rng() < rate * dt * 3) { p.t = 0.08; p.fl.visible = true; } else if (p.t <= 0) p.fl.visible = false;
      }
    } });
    return { flashAll };
  }

  // ================================================================ FREIGHT: flight cases and a fork-lift
  function freightYard(S, x0, z0, w, d, cols, { label = 'FREIGHT · LOADING' } = {}) {
    // stacks of flight cases in team colours along the back, a pallet bay, a fork-lift working between the two
    S.floor.push({ geo: B(d, 0.04, w), color: 0x9c9a94, x: x0 + d / 2, y: 0.02, z: z0 });
    for (const sd of [-1, 1]) S.box(d, 0.02, 0.12, 0xf2c12e, x0 + d / 2, 0.05, z0 + sd * (w / 2 - 0.1));
    const cases = [];
    let k = 0;
    for (let z = z0 - w / 2 + 1.2; z < z0 + w / 2 - 6; z += 1.5) {
      const col = cols[k % cols.length];
      for (let j = 0; j < 2 + (k % 2); j++) { partsAt(S, flightCaseParts(1.2, 0.8, 0.8, col, { castors: j === 0 }), x0 + d - 1.0, j * 0.82 + (j ? 0.12 : 0), z, Math.PI / 2); }
      cases.push([x0 + d - 1.0, z]); k++;
    }
    S.block(x0 + d - 1.0, z0 - 3, 0.5, (w - 6) / 2, 2.6);
    sign(S.group, label, '#17181b', '#f2c12e', 6, 0.5, x0 + d - 0.3, 3.0, z0 - 3, -Math.PI / 2, { lit: false, px: 1024 });
    S.box(0.1, 3.4, 6.2, 0x2b2d31, x0 + d - 0.2, 1.7, z0 - 3);
    // loose cases ready to load: the six you can help with
    const loose = [];
    for (let j = 0; j < 6; j++) {
      const m = new THREE.Mesh(mergeParts(flightCaseParts(1.0, 0.7, 0.7, cols[j % cols.length], { castors: true })), PART_MAT);
      m.position.set(x0 + 6.0 + (j % 3) * 1.4, 0, z0 + w / 2 - 4.2 + Math.floor(j / 3) * 1.4); m.castShadow = true; S.detail.add(m); loose.push(m);
    }
    // the fork-lift: from the pallet bay to the stacks and back
    const fy = 0.04, sx = x0 + 2.2, sz = z0 + w / 2 - 1.6;
    const fl = createForkliftRun({ parent: S.group, y: fy, start: { x: sx, z: sz, yaw: Math.PI / 2 },
      steps: [['load', true], ['lift', 0.3], ['go', x0 + d - 3.2, sz], ['turn', Math.PI], ['go', x0 + d - 3.2, z0 - 2], ['turn', Math.PI / 2], ['go', x0 + d - 2.2, z0 - 2], ['lift', 1.0], ['wait', 1.2], ['load', false], ['lift', 0.1],
        ['back', x0 + d - 3.2, z0 - 2], ['turn', 0], ['go', x0 + d - 3.2, sz], ['turn', -Math.PI / 2], ['go', sx, sz], ['turn', Math.PI / 2], ['wait', 3]],
      tint: cols[0], color: 0xf2b21a, toWorld: S.W, yaw0: S.ry, addBlocker: (cx, cz, yaw, hw, hl, top, bot) => addBlocker(cx, cz, yaw, hw, hl, top, bot), topY: S.gy + 2.3 });
    fl.fl.group.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    // reading a label, and helping to load
    const LABELS = ['WHEEL GUNS ×4 · PIT STOP KIT', 'SPARE FRONT WING · HANDLE WITH CARE', 'GARAGE LIGHTS · 24 PANELS', 'LAPTOPS & SCREENS · ENGINEERING', 'TYRE BLANKETS ×32', 'COFFEE MACHINE · HOSPITALITY', 'CAR COVERS ×2', 'SPARE NOSE · CAR 2'];
    let li = 0, loaded = 0, paidDay = -1;
    amenAt(S, x0 + d - 2.2, z0 - 1, 1.8, 'freightlabel', '📦 Press E — read a flight case\'s label', (ctx) => { ctx.toast(`📦 The stencil says: ${LABELS[li % LABELS.length]}. Everything a team brings travels in cases like this, by road, sea and air, to 24 races a year.`, 7000); li++; });
    amenAt(S, x0 + 7.4, z0 + w / 2 - 6.0, 2.4, 'freightjob', () => (loaded < 6 ? `📦 Press E — help the freight crew: push case ${loaded + 1} of 6 to the fork-lift` : '📦 All loaded! Thanks for the help'), (ctx) => {
      if (loaded >= 6) { ctx.toast('📦 Everything is loaded. The crew wave you off: "Same time next race!"', 4000); return; }
      loose[loaded].visible = false; loaded++;
      if (loaded < 6) { ctx.toast(`📦 Rolled it over! ${6 - loaded} to go.`, 2500); return; }
      const w = W(), day = w ? w.weekendNo * 10 + w.day : 0;
      if (paidDay !== day && ctx.addCoins) { paidDay = day; ctx.addCoins(10); ctx.toast('📦 All six loaded! The freight crew give you 10 coins and a high five.', 6000); } else ctx.toast('📦 All six loaded! The freight crew say thanks.', 5000);
      if (ctx.owns && !ctx.owns(PRIZE.lanyard.id)) { ctx.give(PRIZE.lanyard.id); ctx.toast('🎫 And a Freight Crew Lanyard for your backpack!', 5000); }
      if (ctx.note) ctx.note('freight', 1);
      setTimeout(() => { loaded = 0; for (const m of loose) m.visible = true; }, 90000);
    });
    updaters.push({ S, update(dt) {
      const h = hourNow(), w = W(), day = w ? w.day : 1;
      const working = h < 10.5 || h > 19 || (day === 3 && h > 17);              // deliveries in the morning, pack-down at night
      fl.update(dt, working);
    } });
  }

  // ================================================================ COFFEE CART
  function coffeeCart(S, x, z, face, col = 0x1d1f23, acc = 0xf2c12e) {
    partsAt(S, coffeeCartParts({ color: col, accent: acc }), x, 0, z, face);
    const [bx, bz] = S.W(x, z); addBlocker(bx, bz, S.ry + face, 1.05, 0.55, S.gy + 2.5);
    const c = Math.cos(face), s = Math.sin(face);
    sign(S.group, 'PADDOCK COFFEE', '#17181b', '#f2c12e', 2.3, 0.3, x + s * 0.77, 2.3, z + c * 0.77, face, { lit: true, px: 1024 });
    const b = rigAt(S.detail, { shirt: 0x1d1f23, pants: 0x2b2d31, skin: SKIN[2], hatStyle: 'cap', hatColor: acc, hair: 0x1c1410, shoes: 0x1c1c20 }, x - s * 0.9, 0, z - c * 0.9, face);
    // three bar stools' worth of space in front: one amenity per drink along the counter
    LIFE_STORES.coffee.items.forEach((it, k) => {
      const o = (k - 1.5) * 0.6;
      amenAt(S, x + o * c + s * 1.3, z - o * s + c * 1.3, 0.55, 'coffee', `${it.emoji} Press E — buy a ${it.name} (${it.price} coins)`, (ctx) => {
        const no = stockRefusal(it); if (no) { ctx.toast(no, 9000); return; }
        const hand = () => { stockBought(it); if (ctx.give) ctx.give(it.id); ctx.toast(`${it.emoji} "One ${it.name}, here you go!" It is in your backpack.`, 4500); };
        if (ctx.applePay && ctx.applePay.charge) { const r = ctx.applePay.charge('Paddock Coffee', it.price, hand, it.name); if (r === null) hand(); } else hand();
      });
    });
    updaters.push({ S, update(dt, t) { b.rig.armR.rotation.x = -0.9 + Math.sin(t * 2.2) * 0.3; b.rig.armL.rotation.x = -0.6 + Math.sin(t * 1.7) * 0.2; } });
  }

  // ================================================================ WARM-UP CORNER: physio catches, keepy-uppies
  function warmUp(S, x, z, team) {
    // a mat, a box of balls, a bike on its stand, two cones; the physio and a driver throw a tennis ball back and forth
    S.parts.push({ geo: B(6, 0.03, 8), color: 0x2b5e3a, x, y: 0.015, z });
    partsAt(S, bikeParts({ color: team.c[0], accent: BLK }), x + 2.3, 0.03, z + 3.2, Math.PI / 2);
    for (const dz of [-3.2, 3.2]) S.parts.push({ geo: CY(0.04, 0.16, 0.32, 14), color: 0xf07a1a, x: x - 2.4, y: 0.19, z: z + dz });
    S.box(0.5, 0.35, 0.4, 0x1d1f23, x + 2.2, 0.2, z - 3.2);
    const ppos = [x - 0.2, z - 2.2], dpos = [x - 0.2, z + 2.2];
    const physio = rigAt(S.detail, { shirt: team.c[0], pants: BLK, skin: SKIN[0], hatStyle: 'none', hair: 0xd8b26a, shoes: 0xf4f4f4 }, ppos[0], 0.03, ppos[1], 0);
    const drv = rigAt(S.detail, { shirt: 0xf4f4f4, pants: team.c[0], skin: SKIN[2], hatStyle: 'cap', hatColor: team.c[0], hair: 0x3a2a1c, shoes: 0xf4f4f4 }, dpos[0], 0.03, dpos[1], Math.PI);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 10), BALL_MAT); ball.castShadow = true; S.detail.add(ball);
    // keepy-uppies by a crew member at the side
    const kick = rigAt(S.detail, crewLook(team, 3), x + 1.6, 0.03, z, -Math.PI / 2);
    const fb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), FOOTBALL_MAT); fb.castShadow = true; S.detail.add(fb);
    let t0 = 0;
    // the reaction catch game: E to start; the physio throws five, E when the ball reaches you
    const game = { on: false, n: 0, caught: 0, t: 0, wait: 0, flying: false, pressed: false, ctx: null };
    const pr = mulberry32(99);
    amenAt(S, dpos[0], dpos[1] + 1.4, 2.2, 'physio', () => (!game.on ? '🎾 Press E — play reaction catch with the physio (5 throws)' : game.flying ? '🎾 CATCH! Press E now!' : '🎾 Watch the physio\'s hand…'), (ctx) => {
      if (!game.on) { Object.assign(game, { on: true, n: 0, caught: 0, flying: false, wait: 1 + pr() * 2, ctx }); ctx.toast('🎾 The physio grins: "Ready? Catch it as it reaches you. Drivers do this to wake up their reactions."', 4500); return; }
      if (!game.flying) { ctx.toast('🎾 Too early! Wait for the throw.', 1800); return; }
      if (game.t > 0.42 && !game.pressed) { game.pressed = true; game.caught++; ctx.toast(`🎾 Caught! (${game.caught} of ${game.n + 1})`, 1500); }
      else if (!game.pressed) { game.pressed = true; ctx.toast('🎾 Too soon, it bounced off your hands!', 1500); }
    });
    let kc = 0; const kr = mulberry32(7);
    amenAt(S, x + 1.6, z + 1.5, 1.6, 'keepyuppy', '⚽ Press E — try keepy-uppies', (ctx) => { kc++; const n = Math.floor(2 + kr() * kr() * 40); ctx.toast(n >= 25 ? `⚽ ${n} keepy-uppies! The crew start clapping. Drivers do this in the paddock to warm up their feet and eyes.` : `⚽ ${n} keepy-uppies. ${n < 8 ? 'Not bad! Keep your eye on the ball.' : 'Nice touch!'}`, 5000); });
    updaters.push({ S, update(dt, t) {
      // idle throwing between physio and driver (paused while you play)
      const P = new THREE.Vector3(ppos[0], 0.03 + 1.25, ppos[1]), D = new THREE.Vector3(dpos[0], 0.03 + 1.25, dpos[1]);
      if (game.on) {
        drv.g.visible = false;
        const pl = new THREE.Vector3(dpos[0], 0.03 + 1.2, dpos[1] + 0.3);
        if (!game.flying) { game.wait -= dt; physio.rig.armR.rotation.x = -0.4; if (game.wait <= 0) { game.flying = true; game.t = 0; game.pressed = false; } ball.position.copy(P); }
        else {
          game.t += dt; const u = Math.min(1, game.t / 0.65);
          ball.position.lerpVectors(P, pl, u); ball.position.y += Math.sin(u * Math.PI) * 0.6; physio.rig.armR.rotation.x = -1.6;
          if (game.t > 0.95) {
            game.flying = false; game.n++; game.wait = 0.8 + pr() * 2.2;
            if (game.n >= 5) {
              game.on = false; drv.g.visible = true;
              const c = game.ctx, msg = game.caught >= 5 ? '🎾 5 out of 5! Reactions like a grand prix driver.' : `🎾 ${game.caught} out of 5. ${game.caught >= 3 ? 'Good reactions!' : 'Have another go!'}`;
              if (c) { c.toast(msg, 5000); if (c.note && game.caught >= 5) c.note('physio', 1); }
            }
          }
        }
      } else {
        drv.g.visible = driversHere();
        const cyc = 1.6, ph = ((t - t0) % (cyc * 2)) / cyc, toD = ph < 1, u = toD ? ph : ph - 1;
        const a = toD ? P : D, b = toD ? D : P;
        ball.position.lerpVectors(a, b, u); ball.position.y += Math.sin(u * Math.PI) * 0.7;
        if (!drv.g.visible) ball.position.copy(P);
        physio.rig.armR.rotation.x = toD && u < 0.15 ? -1.5 : -0.5; drv.rig.armR.rotation.x = !toD && u < 0.15 ? -1.5 : -0.6; drv.rig.armL.rotation.x = -0.5;
      }
      // the football: up and down off the right foot
      const kp = (t * 1.6) % 1, fx = kick.g.position.x - 0.35, fz = kick.g.position.z;
      fb.position.set(fx, 0.03 + 0.25 + Math.sin(kp * Math.PI) * 0.85, fz); kick.rig.legR.rotation.x = kp < 0.12 || kp > 0.92 ? -0.7 : -0.1;
    } });
  }

  // ================================================================ the three paddocks
  // ---- 1. the F1 paddock (cotalayout a, n)
  if (o.sites.main) {
    const M = o.sites.main;
    // a site at (a, n) whose local +x is +n (toward the fence) and local z is along a (sign kept in M.za)
    const site = (a, n) => { const [x0, z0] = M.A(a, n), [x1, z1] = M.A(a, n + 1), nx = x1 - x0, nz = z1 - z0, ry = Math.atan2(-nz, nx); const [xa, za] = M.A(a + 1, n); const S = mk(x0, Math.max(M.gy(a), meshHeightAt(x0, z0) + 0.02), z0, ry); const zx = Math.sin(ry), zz = Math.cos(ry); S.za = Math.sign((xa - x0) * zx + (za - z0) * zz) || 1; return S; };
    // scooter racks by every motorhome (the old static scooters' spots)
    const GP = 43.6;
    for (let t = 0; t < TEAMS.length; t++) {
      const mid = -480 + GP / 2 + t * GP, T = TEAMS[t];
      const S = site(mid + 8.5, 87.4);
      scooterRack(S, 0, 0, -Math.PI / 2, [[BLK, T.c[0]], [T.c[0], T.c[1]], [BLK, T.c[0]]], 'main');
    }
    // the Pirelli tent
    { const S = site(-251, 154); pirelliTent(S, 0, 0, 26, 14); }
    // the freight yard
    { const S = site(-208, 150); freightYard(S, 0, 0, 30, 24, TEAMS.slice(0, 6).map((t) => t.c[0])); }
    // the coffee cart
    { const S = site(-300, 120.2); coffeeCart(S, 0, 0, -Math.PI / 2); }
    // the warm-up corner (Papaya Racing's physio)
    { const S = site(-167, 134); warmUp(S, 0, 0, TEAMS[0]); }
    // photographers inside the gate, facing the walk in from the gate (toward -n)
    { const S = site(58, 95); photographers(S, 0, 0, 12, -Math.PI / 2); }
    // the media pen, now live (cotapaddock.js drew its backdrop and barriers at a -130, n 119; the driver stands in front
    // of the backdrop at n 121.2 and the reporters, cameras face +n)
    { const S = site(-130, 121.0); mediaPen(S, 0, 0, { drivers: 'f1' }); }
    // crew on scooters round the inner road
    const p = [[-455, 114], [-160, 114], [-160, 116.2], [-455, 116.2]].map(([a, n]) => M.A(a, n));
    const R = riders(p, 6, (x, z) => M.gy(M.toA(x, z)), TEAMS.slice(0, 6));
    updaters.push({ S: { center: M.A(-300, 118) }, update: (dt) => R.update(dt), show: (v) => R.show(v) });
    zones.push({ id: 'main', inside: M.inside });
  }

  // ---- 2. the support paddock (s along the lap, lat across: negative is outside)
  if (o.sites.support) {
    const F = o.sites.support;
    const site = (s, lat) => { const f = F.fr(s), [x, z] = F.P(s, lat); return mk(x, meshHeightAt(x, z) + 0.04, z, Math.atan2(f.nz, -f.nx)); };   // local +x: outward (more negative lat); z along -t or t
    // the stations stand on a paved apron behind the hospitality row (lat -133..-181), laid in 6 m pieces along the curve
    { const ap = [];
      for (let s = F.g0 + 20; s < F.g1 - 4; s += 6) { const f = F.fr(s + 3), [x, z] = F.P(s + 3, -157); ap.push({ geo: B(48, 0.1, 6.05), color: 0xb9b6ae, x, y: Math.max(meshHeightAt(...F.P(s, -133)), meshHeightAt(x, z), meshHeightAt(...F.P(s, -181))) - 0.01, z, ry: f.yaw }); }
      for (let s = F.g0 + 20; s < F.g1 - 4; s += 6) { const f = F.fr(s + 3), [x, z] = F.P(s + 3, -133.2); ap.push({ geo: B(0.25, 0.16, 6.05), color: 0xd8d6d0, x, y: meshHeightAt(x, z) + 0.08, z, ry: f.yaw }); }
      const m = new THREE.Mesh(mergeParts(ap), PART_MAT); m.receiveShadow = true; group.add(m); }
    const SUP = [{ c: [0x0b2a6b, 0x1b9be0] }, { c: [0xd4141e, 0xf2f2f2] }, { c: [0x00305f, 0xf2c300] }, { c: [0x16a34a, 0xf2f2f2] }];
    for (const s of [4440, 4720, 4990]) { const S = site(s, -146); scooterRack(S, 0, 0, -Math.PI / 2, SUP.slice(0, 3).map((t) => [BLK, t.c[0]]), 'support'); }
    { const S = site(4560, -150); pirelliTent(S, 0, 0, 22, 12, { compounds: ['S', 'M', 'H', 'W'], label: 'PIRELLI · F2 & F3 TYRES' }); }
    { const S = site(4660, -150); coffeeCart(S, 2, 0, -Math.PI / 2, 0x00305f, 0xf2c300); }
    { const S = site(4780, -150); freightYard(S, 0, 0, 26, 20, SUP.map((t) => t.c[0]), { label: 'SUPPORT FREIGHT' }); }
    { const S = site(4880, -150); warmUp(S, 4, 0, { c: [0x0b2a6b, 0x1b9be0] }); }
    { const S = site(4940, -150); mediaPen(S, 2.4, 0, { drivers: 'support', wide: 8, backdrop: true, name: 'SUPPORT MEDIA PEN' }); }
    const lane = []; for (let s = F.g0 + 10; s <= F.g1 - 10; s += 40) lane.push(F.P(s, -139.5)); for (let s = F.g1 - 10; s >= F.g0 + 10; s -= 40) lane.push(F.P(s, -141.5));
    const R = riders(lane, 4, (x, z) => meshHeightAt(x, z) + 0.04, SUP);
    updaters.push({ S: { center: F.P((F.g0 + F.g1) / 2, -150) }, update: (dt) => R.update(dt), show: (v) => R.show(v) });
    zones.push({ id: 'support', inside: (x, z) => { const s = F.closestS(x, z); if (s < F.g0 - 40 || s > F.g1 + 40) return false; const f = F.fr(s), lat = (x - f.x) * f.nx + (z - f.z) * f.nz; return lat < -64 && lat > -190; } });
  }

  // ---- 3. the Turn 15 Paddock (its building's frame: the forecourt is x -13..0 in front of the glass)
  if (o.sites.t15) {
    const T = o.sites.t15, [gx, gz] = T.W(0, 0);
    const S = mk(gx, T.gy + 0.18, gz, T.ry);
    const merc = TEAMS.find((t) => t.name === 'Silver Arrow') || TEAMS[0];
    coffeeCart(S, -8, 20, -Math.PI / 2, 0x101214, 0x00a19b);
    scooterRack(S, -3.2, 24.5, -Math.PI / 2, [[BLK, merc.c[1]], [merc.c[0], merc.c[1]], [BLK, 0xdc0000]], 't15');
    // the F1 TV live position: a presenter and a camera, a little riser with the broadcaster's board
    S.box(3, 0.2, 3, 0x2b2d31, -8.5, 0.1, -18); sign(S.group, 'F1 TV · LIVE FROM TURN 15', '#e10600', '#ffffff', 2.8, 0.36, -8.5, 1.7, -19.6, Math.PI, { lit: true, px: 1024 });
    S.box(2.9, 1.3, 0.08, 0x17181b, -8.5, 1.55, -19.55);
    partsAt(S, tvCameraParts({ tag: 0xe10600 }), -8.5, 0, -14.6, Math.PI); S.block(-8.5, -14.6, 0.5, 0.5, 1.8);
    const pres = rigAt(S.detail, { shirt: 0x2b3a55, pants: 0x1d1f23, skin: SKIN[1], hatStyle: 'none', hair: 0x8a5a2b, shoes: 0x1c1c20 }, -8.5, 0.2, -17.6, 0);
    pres.rig.armR.rotation.set(-1.2, 0, 0.15);
    const opr = rigAt(S.detail, { shirt: 0x1d1f23, pants: 0x2b2d31, skin: SKIN[3], hatStyle: 'cap', hatColor: 0xe10600, hair: 0x1c1410, shoes: 0x1c1c20 }, -8.5, 0, -13.6, Math.PI);
    opr.rig.armL.rotation.set(-0.9, 0, 0); opr.rig.armR.rotation.set(-0.9, 0, 0);
    S.block(-8.5, -18, 1.5, 1.5, 0.2);
    const LINES = ['"We are live at Turn 15, where the cars slow right down for the hairpin. Best overtaking spot on the lap!"', '"And here is a fan who has come all the way from the main paddock on the shuttle bus. Wave to everyone at home!"', '"The tyres will be the story today. Who can make the softs last? Back to you in the studio!"'];
    let li = 0;
    amenAt(S, -8.5, -16.2, 1.8, 'tvlive', '🎙 Press E — say hello to the F1 TV presenter (you are on air!)', (ctx) => { ctx.toast('🔴 LIVE · ' + LINES[li % LINES.length], 7000); li++; if (ctx.note) ctx.note('tvlive', 1); });
    updaters.push({ S, update(dt, t) { pres.rig.armL.rotation.x = -0.3 + Math.sin(t * 2) * 0.25; pres.rig.head.rotation.y = Math.sin(t * 0.4) * 0.3; } });
    zones.push({ id: 't15', inside: (x, z) => { const [lx, lz] = T.toLocal(x, z); return lx > -16 && lx < 52 && lz > -32 && lz < 32; } });
  }

  for (const S of sites) S.finish();

  // ---------------------------------------------------------------- every frame
  let t = 0;
  const centerOf = (u) => (u.S.center ? u.S.center : (u.S._c || (u.S._c = S2c(u.S))));
  const S2c = (S) => { const [x, z] = S.W(0, 0); return [x, z]; };
  function update(dt, cam) {
    t += dt;
    // the ride: off when you leave the paddock (or board something)
    if (ride.on) {
      const pl = ride.player, p = pl.group.position;
      const z = zones.find((q) => q.id === ride.zone);
      if (pl.riding || !z || !z.inside(p.x, p.z)) endRide('🛴 Scooters stay in the paddock: a runner takes it back to its rack.', ride.toast);
    }
    if (!cam) return;
    for (const u of updaters) {
      const c = centerOf(u), far = Math.hypot(cam.x - c[0], cam.z - c[1]) > 260;
      if (u.show) u.show(!far);
      if (!far) u.update(dt, t);
    }
  }
  function near(px, pz) {
    const out = [];
    if (ride.on) { const p = ride.player.group.position; offAmen.x = p.x; offAmen.z = p.z; offAmen.y = p.y; out.push(offAmen); }
    for (const a of amen) if (Math.abs(a.x - px) < 40 && Math.abs(a.z - pz) < 40) out.push(a);
    return out;
  }
  return { group, amenities: amen, near, update, ride, racks, zones, endRide: () => endRide(), state: () => ({ riding: ride.on, zone: ride.zone, racks: racks.map((r) => r.free) }) };
}

// what the support paddock's interviewees say (our own words; invented drivers of the support series)
const SUPPORT_Q = ['How was your race?', 'What is it like to race at TX Speedway?', 'What did you learn today?', 'Who helps you most in the team?', 'What is next for you?', 'How do you keep cool in the car?', 'What is your favourite corner?', 'Do you want to race in F1 one day?', 'What do you eat before a race?', 'Any advice for young racers?'];
const SUPPORT_TALK = [
  { name: 'the F2 race leader', code: 'F2', team: { c: [0x0b2a6b, 0x1b9be0] }, answers: ['Tough but fun! The tyres went off in the last ten laps, so I had to look after them.', 'Amazing. The first corner is so steep, you brake while climbing a hill!', 'To be patient on the first lap. You cannot win the race in Turn 1, but you can lose it.', 'My engineer. We talk every evening about what to change on the car.', 'Rest, sleep, then back to the simulator before the next race.', 'Lots of water and a cool vest before I get in.', 'Turn 19. It is fast and you can feel the car moving.', 'That is the dream! Every F1 driver raced here in F2 first.', 'Pasta, a bit of chicken, and a banana.', 'Have fun, listen to your coaches, and do your homework too!'] },
  { name: 'the F3 rookie', code: 'F3', team: { c: [0xd4141e, 0xf2f2f2] }, answers: ['I made up five places! I am so happy.', 'Huge! The run down to Turn 12 feels like it goes on forever.', 'How to follow closely without hurting my tyres.', 'My mechanics. They fixed my car in an hour after practice.', 'Watching the F1 race from the paddock. I cannot wait!', 'The car is open, so the wind helps. Still hot though!', 'The esses. Left, right, left, right, flat out.', 'Yes! But one step at a time.', 'Porridge with honey in the morning.', 'Start with karting and never give up.'] },
  { name: 'the Le Mans driver', code: 'LM', team: { c: [0x00305f, 0xf2c300] }, answers: ['Long! We share the car, so I did three stints in the night.', 'Racing here at night with the lights is something special.', 'How to save fuel and still be fast.', 'My two team-mates. We share one car, so we are a team of three.', 'Sleep! Then the debrief with the engineers.', 'There is air conditioning in a Hypercar. Lucky us!', 'Turn 1 at night when the sun comes up behind it.', 'I am happy in sports cars. It is the best racing there is!', 'Rice, vegetables and lots of water.', 'Learn to be kind to your car. It has to finish the race.'] },
];
