// homedepot.js — THE HOME DEPOT HOUSE BUILDER (asked for 5 Dec 2026, built 8 Dec 2026). The walk-in Tool and Lumber in
// Houston (bigbox.js builds the store itself: aisles of tools, paint, hardware, lumber and garden things, tills, Apple
// Pay) has a DESIGN CENTER desk inside the doors. There you pick one of seven house designs (gfx/house.js), choose its
// paint, roof, trim and door colours and the extras (garage, pool, picket fence, garden), then one of 50 building plots
// round the map (homeplots.js; the Durango ones take old-fashioned houses only), and how the supplies and machines go:
//   🚚 by truck  three orange rollback trucks drive in, tip their decks: the excavator and the telehandler roll off,
//               the pallets slide off and the telehandler carries them to the stack in the yard; the trucks back out
//   🚂 by train  (plots with a running line close by) a Tool and Lumber freight train stops beside the plot: the machines
//               come down the ramps, the telehandler lifts the pallets off the flat car and carries them over
// Then a crew of four builds the house in front of you in about 30 minutes, stage by stage: stakes and the safety fence
// and the footing trench (the excavator digs), the slab (forms, rebar, a mixer truck pours), the framing, the roof, the
// walls and windows, then the finishing and the yard. The build goes on while you are away (and while the game is
// closed). The finished house is yours: walk in, go upstairs, put your things on its display shelves (displayroom.js),
// and teleport home (G menu). The phone's 🏡 Home Builder app shows every build.
//
// Saved in localStorage 'tcnm_homedepot_v1': { builds: [{ id, plot, design, colors, extras, mode, age, delay, saved }] }
//   createHomeDepot(env) -> { update(dt, x, z), amenities: near(x, z), teleports(), teleport(name, spawn), builds,
//                             open(), info(), finishNow(id), skip(id, seconds), plots }
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable, addInterior, INTERIORS, WALKABLES, meshHeightAt } from './world.js';
import { planHouse, partShows, buildPoint, HOUSE_DESIGNS, designById, priceOf, EXTRAS, WALL_COLORS, ROOF_COLORS, TRIM_COLORS, DOOR_COLORS, STAGES, LOT_HALF } from './gfx/house.js';
import { buildTelehandler, buildMixerTruck, palletLoad } from './gfx/sitekit.js';
import { buildExcavatorModel } from './gfx/excavator.js';
import { buildTowTruck } from './gfx/towtruck.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildFlatCar } from './freightcars.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { sign } from './terminal.js';
import { shelfUnit, kioskParts, addDisplayRoom, fillOrder } from './displayroom.js';
import { broadleafGeometry, TREE_MAT } from './gfx/trees.js';
import { registerPhoneApp } from './phone.js';
import { HOME_PLOTS } from './homeplots.js';
import { createFireworks } from './gfx/fireworks.js';
import { FX } from './gfx/particles.js';
import { buildingRewards } from './buildrewards.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const KEY = 'tcnm_homedepot_v1';
export const BUILD_S = 1800;                                  // the build itself, once the supplies are there (seconds)
const TRAVEL = { truck: 110, train: 140 };                      // from the order to the trucks / train arriving
const HD = 0xf96302, HD_CSS = '#f96302';
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const NEAR_R = 650, FAR_R = 2200;
const SHELF_COLORS = { frame: 0x8a5a32, shelf: 0xf6f6f2, back: 0xeeebe4, glow: 0xfff1d6 };
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------------------------------------- a moving machine's script
// legs: { to: [x, z], v, rev } drive there (forwards, or backing), { wait: s }, { lift: [a, b], dur }, { deck: [a, b], dur },
// { at: 'attach' | 'detach', what } (an event at that moment). at(t) -> { x, z, yaw, lift, deck, events so far }
function script(start, legs) {
  const L = [];
  let x = start[0], z = start[1], yaw = start[2] || 0, lift = start[3] || 0, deck = 0, t = 0;
  for (const g of legs) {
    if (g.to) {
      const dx = g.to[0] - x, dz = g.to[1] - z, d = Math.hypot(dx, dz), dur = d / (g.v || 3) + 0.01;
      const y2 = d > 0.05 ? (g.rev ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz)) : yaw;
      L.push({ t0: t, t1: t + dur, x0: x, z0: z, x1: g.to[0], z1: g.to[1], yaw0: yaw, yaw1: y2, lift0: lift, lift1: lift, deck0: deck, deck1: deck });
      x = g.to[0]; z = g.to[1]; yaw = y2; t += dur;
    } else if (g.wait != null || g.lift || g.deck) {
      const dur = g.wait ?? g.dur ?? 2, l1 = g.lift ? g.lift[1] : lift, d1 = g.deck ? g.deck[1] : deck;
      L.push({ t0: t, t1: t + dur, x0: x, z0: z, x1: x, z1: z, yaw0: yaw, yaw1: yaw, lift0: g.lift ? g.lift[0] : lift, lift1: l1, deck0: g.deck ? g.deck[0] : deck, deck1: d1 });
      lift = l1; deck = d1; t += dur;
    } else if (g.at) L.push({ t0: t, t1: t, ev: g.at, what: g.what, x0: x, z0: z, x1: x, z1: z, yaw0: yaw, yaw1: yaw, lift0: lift, lift1: lift, deck0: deck, deck1: deck });
  }
  const T = t;
  return {
    T, end: { x, z, yaw, lift, deck },
    at(tt) {
      const ev = [];
      let cur = L[L.length - 1] || { x1: x, z1: z, yaw1: yaw, lift1: lift, deck1: deck, t0: 0, t1: 0, x0: x, z0: z, yaw0: yaw, lift0: lift, deck0: deck };
      for (const l of L) { if (l.ev) { if (tt >= l.t0) ev.push(l); continue; } if (tt < l.t1) { cur = l; break; } cur = l; }
      const k = cur.t1 > cur.t0 ? ease((tt - cur.t0) / (cur.t1 - cur.t0)) : 1;
      // turn while moving: the heading eases over the first part of the leg
      let dy = cur.yaw1 - cur.yaw0; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      return { x: lerp(cur.x0, cur.x1, k), z: lerp(cur.z0, cur.z1, k), yaw: cur.yaw0 + dy * Math.min(1, k * 2.5), lift: lerp(cur.lift0, cur.lift1, k), deck: lerp(cur.deck0, cur.deck1, k), ev, moving: cur.x0 !== cur.x1 || cur.z0 !== cur.z1 };
    },
  };
}

// ---------------------------------------------------------------------------------------------- the service
export function createHomeDepot(env) {
  const { scene, store, toast, applePay, promoOn } = env;
  const rewards = env.rewards || buildingRewards;               // building prizes won from events (buildrewards.js)
  // a prize house is offered once its prize is won, and built once
  const prizeBuilt = (d) => !!d.exclusive && saved.builds.some((r) => r.design === d.id);
  const offered = () => HOUSE_DESIGNS.filter((d) => rewards.designOpen(d));
  let saved = { builds: [] };
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null') || saved; } catch (e) { /* new */ }
  if (!Array.isArray(saved.builds)) saved.builds = [];
  const save = () => { try { for (const r of saved.builds) r.saved = Date.now(); localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* this visit only */ } };
  // time passes while the game is closed: the builds go on
  for (const r of saved.builds) if (r.saved) r.age += Math.max(0, Math.min(30 * 86400, (Date.now() - r.saved) / 1000));
  const plotById = Object.fromEntries(HOME_PLOTS.map((p) => [p.id, p]));
  const builds = [];

  // ---- one build: where it is, how far on, and (when you are near) everything you see there ----
  function deliveryLength(r) { return TRAVEL[r.mode] + (r.mode === 'train' ? 230 : 190); }
  function makeBuild(r) {
    const plot = plotById[r.plot];
    if (!plot) return null;
    const yaw = Math.atan2(Math.cos(plot.a), Math.sin(plot.a)), c = Math.cos(yaw), s = Math.sin(yaw);
    const Y = plot.y + 0.35;
    const b = {
      rec: r, plot, yaw, c, s, Y,
      toWorld: (lx, lz) => [plot.x + lx * c + lz * s, plot.z - lx * s + lz * c],
      toLocal: (wx, wz) => { const dx = wx - plot.x, dz = wz - plot.z; return [dx * c - dz * s, dx * s + dz * c]; },
      group: null, plan: null, statics: null, shown: -1, dyn: null, reg: null, room: false, lastBuild: 0, train: null,
    };
    b.groundY = (lx, lz) => { const [wx, wz] = b.toWorld(lx, lz); return meshHeightAt(wx, wz) - Y; };
    return b;
  }
  for (const r of saved.builds) { const b = makeBuild(r); if (b) builds.push(b); }
  // where a build is: 'travel' | 'unload' | the build point 0..6 (6 = done)
  function stateOf(b) {
    const r = b.rec, a = r.age - (r.delay || 0), D = deliveryLength(r);
    if (a < TRAVEL[r.mode]) return { phase: 'travel', t: a, left: D - a + BUILD_S };
    if (a < D) return { phase: 'unload', t: a - TRAVEL[r.mode], left: D - a + BUILD_S };
    const f = (a - D) / BUILD_S;
    if (f >= 1) return { phase: 'done', p: 6, left: 0 };
    return { phase: 'build', p: buildPoint(f), f, left: (1 - f) * BUILD_S };
  }

  // the laydown yard: in front of the house on the truck side; for a train, toward the line
  function railLocal(b) {
    const rl = b.plot.rail;
    if (!rl) return null;
    const [rx, rz] = b.toLocal(rl.x, rl.z), d = Math.hypot(rx, rz), ux = rx / d, uz = rz / d;
    // the corridor leaves the lot where the line is: the stack goes just inside the fence that way
    const k = Math.min(LOT_HALF - 4.5, (LOT_HALF - 4.5) / Math.max(Math.abs(ux), Math.abs(uz)));
    return { rx, rz, ux, uz, d, lay: [ux * k, uz * k], side: [rx - ux * 5.2, rz - uz * 5.2] };
  }

  // ---- making the house when you come near ----
  function ensure(b) {
    if (b.plan) return;
    const r = b.rec;
    const plan = planHouse({ design: r.design, colors: r.colors, extras: r.extras, groundY: b.groundY });
    b.plan = plan;
    // the display shelves and their unpack stand (in the living room), drawn with the house; slots in the world
    const sp = plan.spots.shelf, ks = plan.spots.kiosk;
    const sp1 = [], gl1 = [];
    shelfUnit(sp1, gl1, { x: sp.x, z: sp.z, y: 0.02, yaw: 0, width: sp.width, rows: [0.32, 0.82, 1.32, 1.82], height: 2.35, colors: SHELF_COLORS });
    kioskParts(sp1, gl1, { x: ks.x, z: ks.z, y: 0.02, yaw: 0 }, { top: HD });
    for (const q of sp1) plan.parts.push({ ...q, st: 5, k: 0.9 });
    for (const q of gl1) plan.parts.push({ ...q, st: 5, k: 0.9, m: 'light' });
    plan.solids.push({ x: sp.x, z: sp.z + 0.22, hx: sp.width / 2, hz: 0.22, ry: 0, top: 2.35, st: 5 }, { x: ks.x, z: ks.z, hx: 0.38, hz: 0.28, ry: 0, top: 1.1, st: 5 });
    if (r.mode === 'train' && b.plot.rail) { const rl = railLocal(b); plan.spots.laydown = { x: rl.lay[0], z: rl.lay[1] }; }
    // the group, placed on the plot
    const g = new THREE.Group(); g.position.set(b.plot.x, b.Y, b.plot.z); g.rotation.y = b.yaw; scene.add(g); b.group = g;
    b.dyn = new THREE.Group(); g.add(b.dyn);
    // the board at the front corner while it is being built
    const [bx, bz] = [LOT_HALF - 3, LOT_HALF - 1.2], gy = b.groundY(bx, bz);
    b.board = new THREE.Group(); b.board.position.set(bx, gy, bz); g.add(b.board);
    b.board.add(new THREE.Mesh(mergeParts([{ geo: B(0.1, 2.6, 0.1), color: 0x5b6068, x: -1.2, y: 1.3 }, { geo: B(0.1, 2.6, 0.1), color: 0x5b6068, x: 1.2, y: 1.3 }, { geo: B(2.7, 1.5, 0.06), color: 0xffffff, y: 1.9, z: -0.04 }]), PART_MAT));
    sign(b.board, 'THE HOME DEPOT BUILDS', HD_CSS, '#ffffff', 2.6, 0.45, 0, 2.38, 0.0, 0, { px: 1024 });
    sign(b.board, `Your ${designById(r.design).name}`, '#ffffff', '#17181b', 2.6, 0.95, 0, 1.66, 0.0, 0, { px: 1024, sub: 'coming soon to this lot' });
    // blockers, floors and walkables, all switched off until their stage is done
    b.reg = { solids: [], floors: [], slabs: [] };
    for (const q of plan.solids) {
      const [wx, wz] = b.toWorld(q.x, q.z);
      const bl = addBlocker(wx, wz, b.yaw + (q.ry || 0), q.hx, q.hz, -Infinity, Number.isFinite(q.bot) ? b.Y + q.bot : -Infinity);
      b.reg.solids.push({ q, bl });
    }
    for (const f of plan.floors) {
      const [wx, wz] = b.toWorld(f.x, f.z);
      addInterior(wx, wz, b.yaw, -1, f.hz, b.Y + f.y, b.Y + f.ceil);
      b.reg.floors.push({ f, z: INTERIORS[INTERIORS.length - 1] });
    }
    for (const sl of plan.slabs) {
      const [wx, wz] = b.toWorld(sl.x, sl.z);
      addWalkable(wx, wz, b.yaw, sl.hx, sl.hz, b.Y + sl.y);
      const w = WALKABLES[WALKABLES.length - 1]; w.halfW = -1;
      b.reg.slabs.push({ sl, w });
    }
  }
  // switch blockers, floors and walkables to the build point
  function applyStage(b, p) {
    if (!b.reg) return;
    for (const { q, bl } of b.reg.solids) bl.topY = p >= q.st + 1 && (q.end == null || p < q.end + 1) ? b.Y + q.top : -Infinity;
    for (const { f, z } of b.reg.floors) z.halfW = p >= 5 ? f.hx : -1;
    for (const { sl, w } of b.reg.slabs) w.halfW = p >= 2 ? sl.hx : -1;
  }
  // the house's meshes at build point p (made again only when what shows has changed)
  function drawStatics(b, p) {
    const vis = b.plan.parts.filter((q) => partShows(q, p));
    if (vis.length === b.shown) return;
    b.shown = vis.length;
    if (b.statics) for (const m of b.statics) { b.group.remove(m); m.geometry.dispose(); }
    b.statics = [];
    const solid = vis.filter((q) => !q.m), glass = vis.filter((q) => q.m === 'glass'), light = vis.filter((q) => q.m === 'light');
    if (solid.length) { const m = new THREE.Mesh(mergeParts(solid), PART_MAT); m.castShadow = true; m.receiveShadow = true; b.statics.push(m); }
    if (glass.length) { const m = new THREE.Mesh(mergeParts(glass), GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; b.statics.push(m); }
    if (light.length) b.statics.push(new THREE.Mesh(mergeParts(light), LIGHT_MAT));
    for (const m of b.statics) b.group.add(m);
  }
  // when it is finished: the trees, the car in the drive, the display room
  function finishTouches(b) {
    if (b.done) return;
    b.done = true;
    if (b.board) b.board.visible = false;
    const sp = b.plan.spots;
    if (b.rec.extras.garden) {
      const pts = [[-LOT_HALF + 4, LOT_HALF - 5], [LOT_HALF - 4, -LOT_HALF + 4], [-LOT_HALF + 4, -LOT_HALF + 5], [sp.body.x0 - 3, sp.body.z1 + 6]];
      pts.forEach(([x, z], i) => { const m = new THREE.Mesh(broadleafGeometry(11 + i + b.plot.id.length, { height: 4 + i * 0.6, spread: 4.2 }), TREE_MAT); m.position.set(x, b.groundY(x, z) - 0.05, z); m.castShadow = true; b.group.add(m); const [wx, wz] = b.toWorld(x, z); addBlocker(wx, wz, 0, 0.3, 0.3, b.Y + b.groundY(x, z) + 3); });
    }
    const car = buildRoadCar({ type: b.rec.extras.garage ? 'suv' : 'sedan', color: b.rec.colors && b.rec.colors.door ? b.rec.colors.door : 0x8a8f96, static: true });
    car.position.set(sp.car.x, b.groundY(sp.car.x, sp.car.z) + 0.1, sp.car.z); car.rotation.y = 0; b.group.add(car);
    { const [wx, wz] = b.toWorld(sp.car.x, sp.car.z); addBlocker(wx, wz, b.yaw, 1.0, 2.4, b.Y + b.groundY(sp.car.x, sp.car.z) + 1.6); }
    if (!b.room) {
      b.room = true;
      const sh = sp.shelf, [wx, wz] = b.toWorld(sh.x, sh.z), [kx, kz] = b.toWorld(sp.kiosk.x, sp.kiosk.z);
      const slots = shelfUnit([], [], { x: wx, z: wz, y: b.Y + 0.02, yaw: b.yaw, width: sh.width, rows: [0.32, 0.82, 1.32, 1.82], height: 2.35 });
      addDisplayRoom({ id: 'hd_' + b.plot.id, name: `Your ${designById(b.rec.design).name}`, slots: fillOrder(slots), kiosk: { x: kx, z: kz, y: b.Y + 0.02, yaw: b.yaw }, center: { x: wx, z: wz }, radius: 14 });
    }
  }

  // ---- the moving things: machines, trucks, crew ----
  function actors(b) {
    if (b.act) return b.act;
    const A = b.act = {};
    A.exc = buildExcavatorModel({ body: 0xf2b21a }); A.exc.visible = false; b.dyn.add(A.exc);
    A.tele = buildTelehandler(); A.tele.group.visible = false; b.dyn.add(A.tele.group);
    A.mixer = null;
    const kinds = ['lumber', 'shingles', designById(b.rec.design).wall === 'brick' ? 'bricks' : 'windows'];
    A.pallets = kinds.map((k) => { const m = palletLoad(k); m.visible = false; b.dyn.add(m); return { k, m }; });
    // the crew: hard hats and hi-vis
    A.crew = [];
    const looks = [[0xd7f01c, 0x32507a, 0xdda579, 0x2a1c12], [0xf96302, 0x2b2d31, 0x8d5a3b, 0x1a1a1e], [0xd7f01c, 0x5b4632, 0xf0c8a0, 0x6b3a1e], [0xf96302, 0x35415c, 0xc68a5a, 0x1a1a1e]];
    looks.forEach(([shirt, pants, skin, hair], i) => {
      const rig = makeRig(); dressRig(rig, { shirt, pants, skin, hair, shoes: 0x3a2a1c, hatStyle: 'hardhat', hatColor: i % 2 ? 0xffffff : 0xf2c21a, shortSleeve: true });
      rig.root.scale.setScalar(0.63);
      const h = new THREE.Group(); h.add(rig.root); h.visible = false; b.dyn.add(h);
      A.crew.push({ rig, h, x: -6 + i * 2, z: 12, tx: 0, tz: 0, ty: 0, wait: i * 0.7 });
    });
    return A;
  }
  function dropActors(b) {
    if (!b.act) return;
    b.dyn.clear();
    b.act = null; b.trucks = null; b.script = null;
  }

  // the truck delivery's choreography, in the plot's frame (made once per build)
  function truckScript(b) {
    if (b.script) return b.script;
    const lay = b.plan.spots.laydown, X = -2.6;
    // three trucks come in along the drive line nose first (local yaw pi: facing -z), A nearest the house
    const park = [6, 16.5, 27];
    const trucks = park.map((zp, i) => script([X, 140 + i * 12, Math.PI], [
      { wait: 1.5 * i }, { to: [X, zp], v: 9 }, { wait: 6 + (i === 2 ? 18 : 0) },
      { deck: [0, 1], dur: 5 }, { wait: i === 2 ? 38 : 14 }, { deck: [1, 0], dur: 4 }, { wait: 6 + 2 * (2 - i) },
      { to: [X, 160], v: 5, rev: true },
    ]));
    // the machines ride the decks of A (excavator) and B (telehandler) until the deck is down, then roll off backwards
    const offA = park[0] + 7.6, offB = park[1] + 7.6;
    const t0A = trucks[0].T - 0;   // (unused)
    void t0A;
    const deckDownA = 1.5 * 0 + (140 - park[0]) / 9 + 6 + 5, deckDownB = 1.5 + (152 - park[1]) / 9 + 6 + 5;
    const exc = script([X, park[0] - 1.2, Math.PI], [{ wait: deckDownA }, { to: [X, offA], v: 1.0, rev: true }, { to: [b.plan.spots.excavator.x, b.plan.spots.excavator.z], v: 1.6 }]);
    // the telehandler: off truck B, then three trips from behind truck C (its deck tipped, the pallets slid off) to the stack
    const cTail = park[2] + 6.5, legs = [{ wait: deckDownB }, { to: [X, offB], v: 1.0, rev: true }, { wait: 2 }];
    const stack = (i) => [lay.x + (i - 1) * 1.6, lay.z];
    for (let i = 0; i < 3; i++) {
      const px = X + (i - 1) * 1.4;
      legs.push({ to: [px + 3.5, cTail + 1.5 + i * 1.6], v: 3 }, { to: [px, cTail + 1.5 + i * 1.6 - 1.6], v: 1.2 }, { lift: [0, 0.1], dur: 1.5 }, { at: 'attach', what: i }, { to: [px + 3.5, cTail + 3 + i * 1.6], v: 1.2, rev: true });
      const [sx, sz] = stack(i);
      legs.push({ to: [sx, sz + 4], v: 3.2 }, { to: [sx, sz + 1.6], v: 1.2 }, { lift: [0.1, 0], dur: 1.5 }, { at: 'detach', what: i }, { to: [sx, sz + 5], v: 1.2, rev: true });
    }
    legs.push({ to: [b.plan.spots.telehandler.x, b.plan.spots.telehandler.z], v: 2.5 });
    const tele = script([X, park[1] - 1.0, Math.PI], legs);
    // where the pallets start: on truck C's deck, then (deck tipped) on the ground behind it in a row
    b.script = { trucks, exc, tele, park, X, cTail, stack, deckC: { t: 1.5 * 2 + (164 - park[2]) / 9 + 24 + 5 } };
    return b.script;
  }

  // the train delivery: the line's frame in the plot, the machines' scripts from beside the flat cars
  function trainScript(b) {
    if (b.script) return b.script;
    const rl = railLocal(b), lay = b.plan.spots.laydown;
    const tx = -rl.uz, tz = rl.ux;                                     // along the line (either way)
    const beside = (k) => [rl.side[0] + tx * k * 15.6, rl.side[1] + tz * k * 15.6];
    const [ex, ez] = beside(1), [hx, hz] = beside(0), [px, pz] = beside(-1);
    const out = (x, z, k) => [x - rl.ux * k, z - rl.uz * k];
    const exc = script([...out(ex, ez, -1.4), Math.atan2(-rl.ux, -rl.uz)], [{ wait: 4 }, { to: out(ex, ez, 2), v: 0.7 }, { to: [b.plan.spots.excavator.x, b.plan.spots.excavator.z], v: 1.6 }]);
    const legs = [{ wait: 10 }, { to: out(hx, hz, 2.5), v: 0.7 }, { wait: 2 }];
    for (let i = 0; i < 3; i++) {
      const sx = lay.x + (i - 1) * 1.6 * rl.uz, sz = lay.z - (i - 1) * 1.6 * rl.ux;
      const pk = [px + tx * (i - 1) * 4.2, pz + tz * (i - 1) * 4.2];
      legs.push({ to: out(pk[0], pk[1], 5.5), v: 3 }, { to: out(pk[0], pk[1], 2.6), v: 1.0 }, { lift: [0, 0.32], dur: 2.5 }, { at: 'attach', what: i }, { to: out(pk[0], pk[1], 5.5), v: 1.0, rev: true }, { lift: [0.32, 0.05], dur: 2 });
      legs.push({ to: [sx + rl.ux * 5, sz + rl.uz * 5], v: 3.2 }, { to: [sx + rl.ux * 2.2, sz + rl.uz * 2.2], v: 1.1 }, { lift: [0.05, 0], dur: 1.2 }, { at: 'detach', what: i }, { to: [sx + rl.ux * 6, sz + rl.uz * 6], v: 1.1, rev: true });
    }
    legs.push({ to: [b.plan.spots.telehandler.x, b.plan.spots.telehandler.z], v: 2.5 });
    const tele = script([...out(hx, hz, -1.4), Math.atan2(-rl.ux, -rl.uz), 0], legs);
    b.script = { exc, tele, rl, beside, flatPallet: (i) => { const p = [px + tx * (i - 1) * 4.2, pz + tz * (i - 1) * 4.2]; return out(p[0], p[1], -1.4); }, stack: (i) => [lay.x + (i - 1) * 1.6 * rl.uz, lay.z - (i - 1) * 1.6 * rl.ux], railY: rl ? (b.plot.rail.y - b.Y) : 0 };
    return b.script;
  }

  // place a machine from a script pose (y on the ground there unless given)
  function pose(b, obj, ps, y = null) { obj.position.set(ps.x, y == null ? b.groundY(ps.x, ps.z) : y, ps.z); obj.rotation.y = ps.yaw; }
  // where the pallets are at time t of a delivery (from the telehandler's script events)
  function palletsAt(b, A, sc, t, onDeck) {
    const tp = sc.tele.at(t);
    const carried = new Set(), dropped = new Set();
    for (const e of tp.ev) { if (e.ev === 'attach') carried.add(e.what); if (e.ev === 'detach') { carried.delete(e.what); dropped.add(e.what); } }
    A.pallets.forEach((p, i) => {
      p.m.visible = true; p.m.rotation.y = 0; p.m.scale.setScalar(i === 0 ? 0.55 : 1);
      if (carried.has(i)) {
        // on the forks: in front of the machine at fork height
        const fx = tp.x + Math.sin(tp.yaw) * 3.6, fz = tp.z + Math.cos(tp.yaw) * 3.6;
        p.m.position.set(fx, b.groundY(tp.x, tp.z) + 0.35 + tp.lift * 4.0, fz); p.m.rotation.y = tp.yaw;
      } else if (dropped.has(i)) { const [sx, sz] = sc.stack(i); p.m.position.set(sx, b.groundY(sx, sz), sz); p.m.rotation.y = 0; }
      else onDeck(p, i);
    });
  }

  // ---- every frame for a build you are near ----
  function updateNear(b, dt, st) {
    ensure(b);
    const A = actors(b);
    const p = st.phase === 'build' || st.phase === 'done' ? st.p : -1;
    drawStatics(b, p);
    applyStage(b, Math.max(0, p));
    if (st.phase === 'done') { finishTouches(b); if (b.act) dropActors(b); return; }
    b.board.visible = true;
    const r = b.rec;
    // ---- the delivery ----
    if (st.phase !== 'build') {
      A.exc.visible = A.tele.group.visible = false;
      for (const c of A.crew) c.h.visible = false;
      if (st.phase === 'travel') { for (const p2 of A.pallets) p2.m.visible = false; if (b.trucks) for (const t of b.trucks) t.group.visible = false; return; }
      const t = st.t;
      if (r.mode === 'truck') {
        const sc = truckScript(b);
        if (!b.trucks) b.trucks = [0, 1, 2].map(() => { const tt = buildTowTruck({ color: HD, accent: 0xffffff, name: 'THE HOME DEPOT' }); tt.group.rotation.order = 'YXZ'; b.dyn.add(tt.group); return tt; });
        sc.trucks.forEach((s2, i) => { const ps = s2.at(t), tt = b.trucks[i]; tt.group.visible = ps.z < 150; pose(b, tt.group, ps); tt.setDeck(ps.deck); for (const w of tt.wheels || []) if (ps.moving) w.rotation.x += dt * 4; });
        // the excavator and telehandler: on the decks until they roll off
        const ep = sc.exc.at(t), tp = sc.tele.at(t);
        A.exc.visible = true; A.tele.group.visible = true;
        const onDeck = (tt, obj, ps, still) => { if (still) { tt.mount.updateWorldMatrix(true, false); const v = new THREE.Vector3(0, 0, 1.2); tt.mount.localToWorld(v); b.group.worldToLocal(v); obj.position.copy(v); obj.rotation.y = tt.group.rotation.y; } else pose(b, obj, ps); };
        onDeck(b.trucks[0], A.exc, ep, t < sc.trucks[0].T && ep.z < sc.park[0] + 0.3 && t < 30);
        onDeck(b.trucks[1], A.tele.group, tp, tp.z < sc.park[1] + 0.3 && t < 40);
        A.tele.setLift(tp.lift);
        palletsAt(b, A, sc, t, (pl, i) => {
          const tt = b.trucks[2], down = t > sc.deckC.t;
          if (!down) { tt.mount.updateWorldMatrix(true, false); const v = new THREE.Vector3(0, 0, 1.0 + i * 1.9); tt.mount.localToWorld(v); b.group.worldToLocal(v); pl.m.position.copy(v); pl.m.rotation.y = tt.group.rotation.y + (i === 0 ? 0 : 0); }
          else { const x = sc.X + (i - 1) * 1.4, z = sc.cTail + 1.5 + i * 1.6 - 1.6 + 3.6 - 3.6 + 0.0; pl.m.position.set(x, b.groundY(x, z + 1.9), z + 1.9); pl.m.rotation.y = 0; }
        });
        animExc(A, t, ep.moving);
      } else {
        const sc = trainScript(b);
        const ready = b.train ? b.train.stopped : true;
        // the machines and the pallets on the flat cars until the train has stopped; then down the ramps
        A.exc.visible = A.tele.group.visible = true;
        const ep = sc.exc.at(t), tp = sc.tele.at(t);
        const deckY = sc.railY + 1.25;
        if (!ready || t < 4) { const [x, z] = sc.beside(1); placeOnFlat(b, A.exc, b.train && b.train.flats[0], x, z, ep.yaw, deckY); }
        else pose(b, A.exc, ep, t < 9 ? lerp(deckY, b.groundY(ep.x, ep.z), ease((t - 4) / 5)) : null);
        if (!ready || t < 10) { const [x, z] = sc.beside(0); placeOnFlat(b, A.tele.group, b.train && b.train.flats[1], x, z, tp.yaw, deckY); }
        else pose(b, A.tele.group, tp, t < 15 ? lerp(deckY, b.groundY(tp.x, tp.z), ease((t - 10) / 5)) : null);
        A.tele.setLift(tp.lift);
        palletsAt(b, A, sc, ready ? t : 0, (pl, i) => { const [x, z] = sc.flatPallet(i); placeOnFlat(b, pl.m, b.train && b.train.flats[2], x, z, 0, deckY, (i - 1) * 4.2); });
        animExc(A, t, ep.moving);
      }
      return;
    }
    // ---- the build: the machines where they work, the pallets on the stack, the crew at the newest parts ----
    if (b.trucks) { for (const t of b.trucks) b.dyn.remove(t.group); b.trucks = null; }
    const sp = b.plan.spots, s = Math.floor(p);
    A.exc.visible = s <= 1; if (A.exc.visible) { A.exc.position.set(sp.excavator.x, b.groundY(sp.excavator.x, sp.excavator.z), sp.excavator.z); A.exc.rotation.y = Math.atan2(-sp.excavator.x, -sp.excavator.z); animExc(A, b.clock = (b.clock || 0) + dt, false, s === 0); }
    A.tele.group.visible = s >= 1 && s <= 4;
    if (A.tele.group.visible) { A.tele.group.position.set(sp.telehandler.x, b.groundY(sp.telehandler.x, sp.telehandler.z), sp.telehandler.z); A.tele.group.rotation.y = Math.atan2(sp.body.X0 - sp.telehandler.x, sp.body.Z0 - sp.telehandler.z); const k = s === 2 || s === 3 ? (Math.sin((b.clock || 0) * 0.35) + 1) / 2 : 0; A.tele.setLift(k * 0.9, k * 0.4); }
    if (s === 1) {
      if (!A.mixer) { A.mixer = buildMixerTruck(); b.dyn.add(A.mixer.group); }
      A.mixer.group.visible = true; A.mixer.group.position.set(sp.mixer.x, b.groundY(sp.mixer.x, sp.mixer.z), sp.mixer.z); A.mixer.group.rotation.y = Math.PI / 2; A.mixer.drum.rotation.y += dt * 1.6;
    } else if (A.mixer) A.mixer.group.visible = false;
    const lay = sp.laydown;
    A.pallets.forEach((pl, i) => {
      pl.m.visible = p < [3, 4, 5][i];
      const [sx, sz] = b.script && b.script.stack ? b.script.stack(i) : [lay.x + (i - 1) * 1.6, lay.z];
      pl.m.position.set(sx, b.groundY(sx, sz), sz); pl.m.rotation.y = 0; pl.m.scale.setScalar(i === 0 ? 0.55 : 1);
    });
    // the crew: each walks to a part that went in lately and works there
    const recent = b.plan.parts.filter((q) => q.st === s && !q.ground && Math.abs(q.k - (p - s)) < 0.12);
    A.crew.forEach((c, i) => {
      c.h.visible = true;
      c.wait -= dt;
      if (c.wait <= 0 && recent.length) {
        const q = recent[(i * 37 + Math.floor((b.clock || 0) / 9)) % recent.length];
        c.tx = q.x + (i % 2 ? 0.9 : -0.9); c.tz = q.z + (i < 2 ? 0.9 : -0.9);
        c.ty = q.y > 2.6 && s >= 3 ? 3.0 : null;
        c.wait = 8 + i * 1.3;
      }
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), v = d > 0.4 ? Math.min(1.4, d) : 0;
      if (v) { c.x += dx / d * v * dt; c.z += dz / d * v * dt; c.h.rotation.y = Math.atan2(dx, dz); }
      const inBody = c.x > sp.body.x0 && c.x < sp.body.x1 && c.z > sp.body.z0 && c.z < sp.body.z1;
      const y = inBody && p >= 2 ? (c.ty != null && p >= 3 && designById(r.design).storeys > 1 ? 3.0 : 0.0) : b.groundY(c.x, c.z);
      c.h.position.set(c.x, y, c.z);
      animateHuman(c.rig, { speed: v }, dt);
    });
    b.clock = (b.clock || 0) + dt;
  }
  function placeOnFlat(b, obj, flat, x, z, yaw, deckY, along = 0) {
    if (flat) { flat.group.updateWorldMatrix(true, false); const v = new THREE.Vector3(0, flat.topY || 1.25, along); flat.group.localToWorld(v); b.group.worldToLocal(v); obj.position.copy(v); obj.rotation.y = flat.group.rotation.y - b.yaw; return; }
    obj.position.set(x, deckY, z); obj.rotation.y = yaw;
  }
  function animExc(A, t, moving, dig = true) {
    const u = A.exc.userData;
    if (moving || !dig) { u.boom.rotation.x = -0.55; u.stick.rotation.x = 1.15; u.bucket.rotation.x = 0.7; u.house.rotation.y = 0; u.load.visible = false; return; }
    const c = (Math.sin(t * 0.6) + 1) / 2;
    u.house.rotation.y = Math.sin(t * 0.25) * 0.6; u.boom.rotation.x = lerp(-0.7, -0.3, c); u.stick.rotation.x = lerp(0.7, 1.35, c); u.bucket.rotation.x = lerp(0.2, 1.0, c); u.load.visible = c > 0.7;
  }

  // ---- the delivery train (a real train on the line, only when you are close enough to see it) ----
  function trainFor(b, st) {
    const tb = env.tableByName && env.tableByName(b.plot.rail.table);
    if (!tb || !env.spawnTrain) return null;
    const loco = buildRoadDiesel({ length: 18, bogieSpacing: 11.5, color: HD, accent: 0x2b2d31, number: '1978', axles: 6, cab: 'wide' });
    const flats = [0, 1, 2].map(() => buildFlatCar({ deck: 0x3a3d42, length: 14.6, bogieSpacing: 10 }));
    const sStop = b.plot.rail.s, back = 700 + 0 * st.t;
    if (tb.open && sStop - back < 80) return null;
    const t = env.spawnTrain('Tool and Lumber Supply Train', tb, [loco, ...flats], 0, { maxSpeed: 30 });
    const off = t.carOffsets && t.carOffsets[2] != null ? t.carOffsets[2] + 7.3 : 18 + 1 + 14.6 + 1 + 7.3;
    const wrap = (v) => (tb.open ? v : ((v % tb.L) + tb.L) % tb.L);
    t.sFront = wrap(sStop - back + off); t.place();
    return { t, tb, flats, off, sStop, stopped: false, free: false, life: 0 };
  }
  function driveTrain(tr, dt, b, px, pz) {
    const t = tr.t, L = tr.tb.L;
    if (tr.free) {
      tr.life += dt;
      t.v = Math.min(25, t.v + 0.5 * dt); if (env.followCap) t.v = Math.min(t.v, env.followCap(t)); t.update(dt);
      const lp = t.cars[0].group.position;
      if ((tr.life > 60 && Math.hypot(lp.x - px, lp.z - pz) > 700) || tr.life > 300 || (tr.tb.open && t.sFront > L - 30)) { env.removeTrain(t); b.train = null; }
      return;
    }
    let dist = tr.sStop + tr.off - t.sFront; if (!tr.tb.open) dist = ((dist % L) + L) % L; if (dist > L - 50) dist = 0;
    let target = Math.min(25, Math.sqrt(2 * 0.8 * Math.max(0, dist - 0.3)));
    if (env.followCap) target = Math.min(target, env.followCap(t));
    const a = Math.max(-1.2, Math.min(0.6, (target - t.v) * 0.7));
    t.v = Math.max(0, t.v + a * dt);
    if (dist < 0.4 && t.v < 0.6) { t.v = 0; t.place(); tr.stopped = true; return; }
    t.update(dt);
  }

  // ---- the design desk in the store ----
  const desk = buildDesk();
  function buildDesk() {
    if (!store) return null;
    const sp = store.sp, cs = Math.cos(sp.ry), sn = Math.sin(sp.ry), G = sp.G, FL = 0.15;
    const Wd = (x, z) => [sp.gx + x * cs + z * sn, sp.gz - x * sn + z * cs];
    const z0 = -sp.W / 2 + 0.35, P = [], L = [];
    const box = (w, h, d, color, x, y, z, list = P) => list.push({ geo: B(w, h, d), color, x, y, z });
    // a carpeted corner, an L-shaped counter with two screens, a table of little model houses, the orange sign
    box(10, 0.02, 5.4, 0x5b6068, 6.5, FL + 0.01, z0 + 2.8);
    box(5.2, 1.0, 0.8, 0xf4f2ee, 6.8, FL + 0.5, z0 + 3.6); box(5.3, 0.05, 0.9, HD, 6.8, FL + 1.02, z0 + 3.6);
    box(0.8, 1.0, 2.0, 0xf4f2ee, 9.0, FL + 0.5, z0 + 2.2); box(0.9, 0.05, 2.1, HD, 9.0, FL + 1.02, z0 + 2.2);
    for (const x of [5.6, 8.0]) { box(0.7, 0.45, 0.04, 0x17181b, x, FL + 1.38, z0 + 3.35); box(0.64, 0.38, 0.01, 0x9fd8ff, x, FL + 1.38, z0 + 3.375, L); box(0.06, 0.25, 0.06, 0x3a3d42, x, FL + 1.12, z0 + 3.3); }
    box(3.2, 0.75, 1.3, 0xc9a26a, 3.0, FL + 0.375, z0 + 2.2);
    const [cx, cz] = Wd(6.8, z0 + 3.6), [tx, tz] = Wd(3.0, z0 + 2.2), [ex, ez] = Wd(9.0, z0 + 2.2);
    addBlocker(cx, cz, sp.ry, 2.65, 0.45, G + FL + 1.05); addBlocker(tx, tz, sp.ry, 1.6, 0.65, G + FL + 0.8); addBlocker(ex, ez, sp.ry, 0.45, 1.05, G + FL + 1.05);
    const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.receiveShadow = true; store.root.add(m);
    store.root.add(new THREE.Mesh(mergeParts(L), LIGHT_MAT));
    sign(store.root, 'DESIGN CENTER', HD_CSS, '#ffffff', 5.2, 1.0, 6.5, 4.2, z0 + 0.04, 0, { lit: true, px: 1024, sub: 'pick a house · we build it' });
    // three little houses on the table, 1:40 (the real plan, finished)
    HOUSE_DESIGNS.slice(0, 3).forEach((d, i) => {
      const pl = planHouse({ design: d.id, extras: { garage: false }, groundY: () => -0.35 });
      const vis = pl.parts.filter((q) => partShows(q, 6) && q.m !== 'light' && !q.ground && q.st !== 5);
      const mm = new THREE.Mesh(mergeParts(vis.map((q) => (q.m === 'glass' ? { ...q, color: 0x9fc2d6, m: undefined } : q))), PART_MAT);
      mm.scale.setScalar(1 / 40); mm.position.set(2.0 + i * 1.0, FL + 0.76 + 0.35 / 40, z0 + 2.2); mm.rotation.y = 0;
      store.root.add(mm);
    });
    // the place to press E: in front of the counter
    const [ax, az] = Wd(6.8, z0 + 4.6);
    const am = { x: ax, z: az, y: G + FL, r: 1.6, kind: 'hddesign', label: '🏡 Press E — Design Center: build a house', use: () => open() };
    store.amenities.push(am);
    return { am, x: ax, z: az };
  }

  // ---- the design screen ----
  let panel = null;
  function close() { if (panel) { panel.remove(); panel = null; } }
  function open(pre) {
    close();
    const free = promoOn && promoOn();
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font:14px "Segoe UI",Verdana,sans-serif;color:#f4f2ea';
    const box = document.createElement('div');
    box.style.cssText = `background:#16171a;border-radius:16px;padding:18px 20px;width:min(820px,95vw);max-height:90vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.6);border-top:6px solid ${HD_CSS}`;
    panel.appendChild(box);
    panel.addEventListener('keydown', (e) => e.stopPropagation());
    const o = Object.assign({ design: null, colors: {}, extras: { garage: true, garden: true }, plot: null, mode: 'truck' }, pre || {});
    const taken = new Set(saved.builds.map((r) => r.plot));
    const card = (on, inner, attrs = '', off = false) => `<button ${attrs} ${off ? 'disabled' : ''} style="text-align:left;background:${on ? HD_CSS : off ? '#1d1e21' : '#24262a'};border:0;border-radius:10px;padding:8px 10px;color:${off ? '#666' : '#fff'};cursor:${off ? 'default' : 'pointer'}">${inner}</button>`;
    const sw = (list, key, cur) => `<div style="display:flex;gap:6px;flex-wrap:wrap">${list.map((c) => `<button data-col="${key}" data-v="${c}" title="${hex(c)}" style="width:30px;height:30px;border-radius:8px;border:3px solid ${cur === c ? '#fff' : '#3a3a3c'};background:${hex(c)};cursor:pointer"></button>`).join('')}</div>`;
    const draw = () => {
      const D = o.design && designById(o.design), plot = o.plot && plotById[o.plot];
      const C = D ? { ...D.colors, ...o.colors } : {};
      const price = D ? priceOf(o.design, o.extras) : 0;
      const okPlot = (p) => !taken.has(p.id) && (!D || !p.old || D.old);
      if (plot && !okPlot(plot)) o.plot = null;
      if (plot && !plot.rail) o.mode = 'truck';
      if (D && (!rewards.designOpen(D) || prizeBuilt(D))) { o.design = null; draw(); return; }
      const ready = D && o.plot;
      const regions = [...new Set(HOME_PLOTS.map((p) => p.region))];
      box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font:800 20px inherit">🏡 The Tool and Lumber · Design Center</div><div style="color:#9a9da3;font-size:12px">Pick a house, make it yours, choose where it goes. We bring the supplies and the machines and build it in about 30 minutes.${free ? ' · <b style="color:#4cd964">Promo: houses are free</b>' : ''}</div></div><button data-x style="background:#2a2c30;border:0;color:#fff;border-radius:10px;padding:6px 12px;cursor:pointer">Close</button></div>
      <div style="margin:12px 0 6px;color:#9a9da3;font-size:12px">1 · PICK A HOUSE</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px">${offered().map((d) => card(o.design === d.id, `<div style="font-weight:700">${d.exclusive ? '🎆 ' : ''}${esc(d.name)}</div><div style="font-size:11px;color:${o.design === d.id ? '#ffe' : d.exclusive ? '#ffd166' : '#9a9da3'}">${d.storeys} storey${d.storeys > 1 ? 's' : ''} · ${d.exclusive ? (prizeBuilt(d) ? 'event prize · already built' : 'event prize · built free') : free ? 'free' : d.price.toLocaleString() + ' 🪙'}${d.old ? ' · old-fashioned' : ''}</div>`, `data-d="${d.id}"`, prizeBuilt(d))).join('')}</div>
      ${D ? `<div style="margin:8px 0;color:#cfd2d6;font-size:13px">${esc(D.blurb)}</div>
      <div style="margin:12px 0 6px;color:#9a9da3;font-size:12px">2 · MAKE IT YOURS</div>
      <div style="display:grid;grid-template-columns:110px 1fr;gap:8px;align-items:center">
        <div>Walls</div>${sw([D.colors.wall, ...WALL_COLORS.filter((c) => c !== D.colors.wall)], 'wall', C.wall)}
        <div>Roof</div>${sw([D.colors.roof, ...ROOF_COLORS.filter((c) => c !== D.colors.roof)], 'roof', C.roof)}
        <div>Trim</div>${sw([D.colors.trim, ...TRIM_COLORS.filter((c) => c !== D.colors.trim)], 'trim', C.trim)}
        <div>Front door</div>${sw([D.colors.door, ...DOOR_COLORS.filter((c) => c !== D.colors.door)], 'door', C.door)}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${EXTRAS.map((e) => { const no = e.id === 'garage' && !D.garage; return `<label style="display:flex;gap:6px;align-items:center;background:#24262a;border-radius:10px;padding:6px 10px;${no ? 'opacity:.4' : 'cursor:pointer'}"><input data-ex="${e.id}" type="checkbox" ${o.extras[e.id] && !no ? 'checked' : ''} ${no ? 'disabled' : ''}> ${e.emoji} ${esc(e.name)} <span style="color:#9a9da3">${free ? '' : '+' + e.price.toLocaleString() + ' 🪙'}${no ? ' (not with this house)' : ''}</span></label>`; }).join('')}</div>` : ''}
      <div style="margin:14px 0 6px;color:#9a9da3;font-size:12px">3 · WHERE DOES IT GO? (${HOME_PLOTS.filter((p) => !taken.has(p.id)).length} of ${HOME_PLOTS.length} lots free)</div>
      ${regions.map((rg) => `<div style="margin:6px 0 2px;font-size:12px;color:#cfd2d6">${esc(rg)}</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px">${HOME_PLOTS.filter((p) => p.region === rg).map((p) => { const off = !okPlot(p); return card(o.plot === p.id, `<div style="font-weight:700">${esc(p.name)}</div><div style="font-size:11px;color:${o.plot === p.id ? '#ffe' : '#9a9da3'}">${taken.has(p.id) ? 'built on' : p.old && D && !D.old ? 'old-fashioned houses only' : (p.rail ? '🚚 truck or 🚂 train' : '🚚 truck') + (p.old ? ' · old-fashioned' : '')}</div>`, `data-p="${p.id}"`, off); }).join('')}</div>`).join('')}
      ${plot ? `<div style="margin:14px 0 6px;color:#9a9da3;font-size:12px">4 · HOW DO THE SUPPLIES GO?</div>
      <div style="display:flex;gap:8px">${card(o.mode === 'truck', '<b>🚚 By truck</b><div style="font-size:11px">three orange trucks with the machines and the pallets</div>', 'data-m="truck"')}${card(o.mode === 'train', `<b>🚂 By train</b><div style="font-size:11px">${plot.rail ? 'a supply train stops on the line beside the lot' : 'no railroad near this lot'}</div>`, 'data-m="train"', !plot.rail)}</div>` : ''}
      <button data-buy ${ready ? '' : 'disabled'} style="width:100%;margin-top:14px;background:${ready ? HD_CSS : '#3a3a3c'};color:${ready ? '#fff' : '#8e8e93'};border:0;border-radius:12px;padding:12px 0;font:800 16px inherit;cursor:${ready ? 'pointer' : 'default'}">${ready ? `Build my ${esc(D.name)} at ${esc(plot.name)} · ${free || D.exclusive ? 'FREE' : price.toLocaleString() + ' 🪙'}` : 'Pick a house and a lot'}</button>`;
      box.querySelector('[data-x]').onclick = close;
      box.querySelectorAll('[data-d]').forEach((el) => { if (!el.disabled) el.onclick = () => { o.design = el.dataset.d; o.colors = {}; if (!designById(o.design).garage) o.extras.garage = false; draw(); }; });
      box.querySelectorAll('[data-col]').forEach((el) => { el.onclick = () => { o.colors[el.dataset.col] = +el.dataset.v; draw(); }; });
      box.querySelectorAll('[data-ex]').forEach((el) => { el.onchange = () => { o.extras[el.dataset.ex] = el.checked; draw(); }; });
      box.querySelectorAll('[data-p]').forEach((el) => { if (!el.disabled) el.onclick = () => { o.plot = el.dataset.p; draw(); }; });
      box.querySelectorAll('[data-m]').forEach((el) => { if (!el.disabled) el.onclick = () => { o.mode = el.dataset.m; draw(); }; });
      const buy = box.querySelector('[data-buy]');
      if (ready) buy.onclick = () => { const D2 = designById(o.design), C2 = { ...D2.colors, ...o.colors }; const ord = { design: o.design, colors: C2, extras: { ...o.extras, garage: !!(o.extras.garage && D2.garage) }, plot: o.plot, mode: o.mode }; close(); pay(ord); };
    };
    draw();
    document.body.appendChild(panel);
  }
  function pay(o) {
    const D = designById(o.design), price = priceOf(o.design, o.extras);
    const go = () => {
      const r = order(o);
      if (!r) { toast('🏡 That lot has just been taken. Pick another one.', 4500); return; }
      const plot = plotById[o.plot];
      toast(`🏡 Ordered! Your ${D.name} at ${plot.name}. The ${o.mode === 'train' ? 'supply train leaves' : 'trucks leave'} Houston now and the crew starts when it all arrives. Track it on your phone (🏡 Home Builder) or teleport there (G).`, 9000);
    };
    if (D.exclusive) { if (!rewards.has(D.exclusive) || prizeBuilt(D)) { toast('🎆 That house is an event prize: win it first.', 4500); return; } go(); return; }   // a prize: built free
    if (applePay) applePay.charge('The Tool and Lumber', price, go, `${D.name} (built for you)`);
    else go();
  }
  function order(o) {
    if (!plotById[o.plot] || saved.builds.some((r) => r.plot === o.plot)) return null;
    { const D = designById(o.design); if (D.id !== o.design || (D.exclusive && (!rewards.has(D.exclusive) || prizeBuilt(D)))) return null; }
    const r = { id: 'b' + Date.now().toString(36) + saved.builds.length, plot: o.plot, design: o.design, colors: o.colors || {}, extras: o.extras || {}, mode: o.mode === 'train' && plotById[o.plot].rail ? 'train' : 'truck', age: 0, delay: 0, saved: Date.now() };
    saved.builds.push(r); save();
    const b = makeBuild(r); builds.push(b);
    return r;
  }

  // ---- the New Year Sky House's fireworks: a show from the roof launcher every night, and a finale at midnight ----
  // (game hour: weatherFx's timeOfDay 0 is 6 AM; env.clockHour gives it). Only while you are within 1.5 km.
  const FW_R = 1500;
  function fireworksFor(b, st, dt, dist) {
    if (st.phase !== 'done' || !b.plan || !b.plan.spots.launcher) { if (b.fw) b.fw.update(dt); return; }
    if (!b.fw && dist < FW_R) { b.fw = createFireworks(scene, { seed: [...b.plot.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0 }); b.fwT = 2; b.fwK = 0; }
    if (!b.fw) return;
    const t = env.clockHour ? env.clockHour() : null, hour = t == null ? null : (6 + ((t % 1) + 1) % 1 * 24) % 24;
    const finale = hour != null && (hour >= 23.97 || hour < 0.2);                // midnight: about a minute of it
    b.fwShow = dist < FW_R && FX.night > 0.55;
    if (b.fwShow) {
      b.fwT -= dt;
      if (b.fwT <= 0) {
        const L = b.plan.spots.launcher, n = finale ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const k = b.fwK++, side = ((k * 7) % 5 - 2) * 3, out = 6 + (k * 3) % 7;       // the tubes lean forward, the rack turns a little
          const [wx, wz] = b.toWorld(L.x + (i - 1) * 0.3, L.z), [ox, oz] = [side * b.c + out * b.s, -side * b.s + out * b.c];
          b.fw.launch(wx, b.Y + L.y, wz, { lean: [ox, oz], apex: finale ? 40 + (k % 4) * 6 : undefined });
        }
        b.fwT = finale ? 0.7 + (b.fwK % 3) * 0.25 : 3.5 + (b.fwK % 5) * 0.9;
      }
    }
    b.fw.update(dt);
    if (dist > FW_R * 1.5 && !b.fw.alive()) { b.fw.dispose(); b.fw = null; }
  }

  // ---- every frame ----
  let saveT = 0;
  function update(dt, px, pz) {
    for (const b of builds) {
      const r = b.rec, st0 = stateOf(b);
      // the train: made when the delivery gets near and you are close enough to see it; it holds the clock until it stops
      if (r.mode === 'train' && b.plot.rail) {
        const dPl = Math.hypot(px - b.plot.x, pz - b.plot.z);
        if (!b.train && !b.trainGone && st0.phase === 'travel' && st0.t > TRAVEL.train - 70 && dPl < 1500) { b.train = trainFor(b, st0); if (!b.train) b.trainGone = true; }
        if (b.train) {
          if (!b.train.stopped && st0.phase === 'unload') r.delay = (r.delay || 0) + dt;   // (wait for it)
          if (st0.phase === 'build' && !b.train.free) b.train.free = true;
          driveTrain(b.train, dt, b, px, pz);
          if (b.train && st0.phase === 'unload' && st0.t > 200) b.train.free = true;
        }
      }
      if (st0.phase !== 'done') r.age += dt;
      const st = stateOf(b), d = Math.hypot(px - b.plot.x, pz - b.plot.z);
      if (d < NEAR_R) updateNear(b, dt, st);
      else if (b.group) {
        if (b.act) dropActors(b);
        if (st.phase === 'done') { drawStatics(b, 6); applyStage(b, 6); finishTouches(b); }
        b.group.visible = d < FAR_R;
      }
      if (b.group && d < FAR_R) b.group.visible = true;
      if (designById(r.design).fireworks) fireworksFor(b, st, dt, d);
    }
    saveT += dt;
    if (saveT > 5) { saveT = 0; if (builds.length) save(); }
  }

  // ---- the phone app ----
  const fmt = (s) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m >= 1 ? `${m} min` : `${s} s`; };
  function statusOf(b) {
    const st = stateOf(b);
    if (st.phase === 'travel') return { text: b.rec.mode === 'train' ? '🚂 The supply train is on its way' : '🚚 The trucks are on their way', pct: 0, left: st.left };
    if (st.phase === 'unload') return { text: b.rec.mode === 'train' ? '🚂 Unloading the train' : '🚚 Unloading the trucks', pct: 0, left: st.left };
    if (st.phase === 'done') return { text: '✅ Finished: welcome home!', pct: 100, left: 0 };
    return { text: `🔨 ${STAGES[Math.min(5, Math.floor(st.p))]}`, pct: Math.round(st.f * 100), left: st.left };
  }
  const nameOf = (b) => `${designById(b.rec.design).name} · ${b.plot.name}`;
  registerPhoneApp({
    id: 'homebuilder', name: 'Home Builder', icon: '🏡', bg: `linear-gradient(160deg,${HD_CSS},#ffb07a)`, title: '🏡 Home Builder', live: true,
    paint(content, repaint) {
      content.innerHTML = `<div style="padding:14px 16px;">
        <div style="font:700 18px sans-serif;">My houses</div>
        <div style="color:#c7c7cc;font-size:13px;margin-top:2px;">Order a house at the Design Center inside The Tool and Lumber in Houston.</div>
        ${builds.length ? builds.map((b, i) => { const s = statusOf(b); return `<div style="margin:10px 0;padding:12px;border-radius:14px;background:#1c1c1e;border:2px solid ${s.pct === 100 ? '#30d158' : HD_CSS};"><b>${esc(nameOf(b))}</b><br><span style="color:#c7c7cc;font-size:13px;">${s.text}${s.left ? ` · about ${fmt(s.left)} to go` : ''}</span>
          <div style="height:6px;border-radius:3px;background:#3a3a3c;margin:8px 0"><div style="height:6px;border-radius:3px;width:${s.pct}%;background:${s.pct === 100 ? '#30d158' : HD_CSS}"></div></div>
          <button type="button" data-go="${i}" style="padding:8px 12px;border-radius:10px;border:none;background:#2c2c2e;color:#fff;font:600 13px sans-serif;cursor:pointer;">Go there</button></div>`; }).join('') : '<p style="color:#8e8e93">No houses yet.</p>'}
        <button type="button" data-store style="display:block;width:100%;margin:6px 0;padding:12px;border-radius:12px;border:none;background:${HD_CSS};color:#fff;font:700 15px sans-serif;cursor:pointer;">Go to The Tool and Lumber</button>
      </div>`;
      content.querySelectorAll('[data-go]').forEach((el) => el.addEventListener('click', () => { const b = builds[+el.dataset.go]; if (b && env.goTo) env.goTo(teleportName(b)); }));
      const sb = content.querySelector('[data-store]'); if (sb) sb.addEventListener('click', () => { if (env.goTo) env.goTo(STORE_TP); });
      void repaint;
    },
  });

  // ---- the G menu ----
  const STORE_TP = 'The Tool and Lumber Design Center (Houston)';
  const teleportName = (b) => `🏡 My ${nameOf(b)}`;
  function teleports() {
    return [{ name: STORE_TP, state: 'TX · tools, paint, and build your own house' }, ...builds.map((b) => ({ name: teleportName(b), state: statusOf(b).text }))];
  }
  function teleport(name, spawn) {
    if (name === STORE_TP && desk) { spawn(desk.x - 2, desk.z + 2.5); toast('🏡 The Tool and Lumber, Houston. The Design Center is right here: press E at the counter to build a house.', 6000); return true; }
    const b = builds.find((q) => teleportName(q) === name);
    if (!b) return false;
    ensure(b);
    const dp = b.plan.spots.door, [wx, wz] = b.toWorld(dp.x, LOT_HALF + 3);
    spawn(wx, wz);
    toast(`🏡 ${nameOf(b)}: ${statusOf(b).text}.`, 5000);
    return true;
  }

  function info() { return builds.map((b) => ({ id: b.rec.id, plot: b.plot.id, design: b.rec.design, mode: b.rec.mode, age: Math.round(b.rec.age), delay: Math.round(b.rec.delay || 0), state: stateOf(b), train: b.train ? { stopped: b.train.stopped, free: b.train.free, v: +b.train.t.v.toFixed(1) } : null, shown: b.shown })); }
  return {
    fireworks: () => builds.filter((b) => b.fw).map((b) => ({ id: b.rec.id, show: !!b.fwShow, lit: b.fw.alive(), shells: b.fwK })),
    update, builds, open, close, order, info, teleports, teleport, desk, plots: HOME_PLOTS, stateOf,
    amenities: () => (desk ? [desk.am] : []),
    skip(id, s) { const b = builds.find((q) => q.rec.id === id) || builds[builds.length - 1]; if (b) b.rec.age += s; },
    finishNow(id) { const b = builds.find((q) => q.rec.id === id) || builds[builds.length - 1]; if (b) b.rec.age = deliveryLength(b.rec) + BUILD_S + (b.rec.delay || 0) + 1; },
    reset() { for (const b of builds) if (b.group) scene.remove(b.group); builds.length = 0; saved.builds = []; save(); },
  };
}
