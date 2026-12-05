// workmode.js — WORK A SHIFT at a big airport, from the 📱 phone's Work tab. Two jobs, both paid in coins:
//
//   🧳 BAGGAGE HANDLER (any of the five big airports: each has the working baggage system, baggage.js):
//      lift a bag off the make-up carousel, read its tag, put it in the cart for its gate; or climb onto a baggage tug
//      and ride it out to a parked aeroplane while its bags go up the belt loader (paid for every bag).
//   🛂 SECURITY OFFICER (any of the big airports): stand at the X-ray screen of the checkpoint's spare lane. A tray
//      comes down the belt into the machine; you see the bag's insides on the screen and clear it (E) or pull it for a
//      search (R). Now and then a traveller hands over a boarding pass and an ID instead: let them through or stop them.
//
// While you work you wear the uniform (hi-vis or the security blue); the end of the shift gives your own clothes back.
// The travellers' own bags really go into the baggage system: terminalcrowd.js → baggage.js (passengerBag).
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker } from './world.js';

const PAY = { sort: 3, fullCart: 5, tugBag: 1, tugTrip: 8, clear: 2, catch: 6, pass: 3, streak: 10 };
const LANE_Z = -3;                     // the checkpoint lane nobody uses (terminal.js LANES; the badge lounge's wall is in front of it)
const UNIFORM = {
  bags: { shirt: 0xd9f02a, pants: 0x1d2738, hatStyle: 'cap', hatColor: 0x1d2738, outfit: 'pants' },
  security: { shirt: 0x2b4a6e, pants: 0x1d2738, hatStyle: 'cap', hatColor: 0x1d2738, outfit: 'pants' },
};
const GATES = ['A1', 'A4', 'A9'];

// ---- a real suitcase, rounded at the corners, with a handle and wheels (front is +z, the handle up) ----
function roundedSlab(w, h, d, r) {
  const s = new THREE.Shape(), x0 = -w / 2 + r, x1 = w / 2 - r, y0 = -h / 2 + r, y1 = h / 2 - r;
  s.moveTo(x0, -h / 2); s.lineTo(x1, -h / 2); s.absarc(x1, y0, r, -Math.PI / 2, 0); s.lineTo(w / 2, y1); s.absarc(x1, y1, r, 0, Math.PI / 2);
  s.lineTo(x0, h / 2); s.absarc(x0, y1, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, y0); s.absarc(x0, y0, r, Math.PI, 1.5 * Math.PI);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -(d - 0.04) / 2);
  return g;
}
function suitcaseParts(color, { w = 0.42, h = 0.6, d = 0.25 } = {}) {
  const dark = 0x22252b, p = [];
  p.push({ geo: roundedSlab(w, h, d, 0.05), color });
  for (const s of [-1, 1]) p.push({ geo: new THREE.BoxGeometry(0.012, h - 0.06, d + 0.012), color: dark, x: s * (w / 2 - 0.07) });   // the ribs
  p.push({ geo: new THREE.BoxGeometry(w - 0.02, 0.012, d + 0.014), color: dark });                                                   // the zip line
  p.push({ geo: new THREE.TorusGeometry(0.06, 0.014, 6, 14, Math.PI), color: dark, y: h / 2 + 0.005 });                          // the carry handle
  for (const s of [-1, 1]) p.push({ geo: new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), color: dark, x: s * (w / 2 - 0.05), y: -h / 2 - 0.02, z: -d / 2 + 0.05, rz: Math.PI / 2 });   // wheels
  p.push({ geo: new THREE.BoxGeometry(0.05, 0.08, 0.004), color: 0xf2f2ee, x: w / 2 - 0.09, y: h / 2 - 0.1, z: d / 2 + 0.012 });  // the airline's tag
  return p;
}
export function buildSuitcase(color, size) { const m = new THREE.Mesh(mergeParts(suitcaseParts(color, size)), PART_MAT); m.castShadow = true; return m; }

// ---- the X-ray picture: what is in a bag, drawn the way the screens show it (orange = soft things, green = mixed,
//      blue = metal and hard plastic), on a pale ground ----
const OK_ITEMS = [
  ['clothes', (g, x, y, s) => { g.fillStyle = '#f0a24a'; g.globalAlpha = 0.75; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + k * 14 * s, y + k * 6 * s, 52 * s, 26 * s, 0.1, 0, 7); g.fill(); } g.globalAlpha = 1; }],
  ['a laptop', (g, x, y, s) => { g.fillStyle = '#3a6fd8'; g.fillRect(x - 60 * s, y - 38 * s, 120 * s, 76 * s); g.fillStyle = '#244a9e'; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) g.fillRect(x - 52 * s + i * 17 * s, y - 10 * s + j * 12 * s, 12 * s, 8 * s); g.fillStyle = '#1c3577'; g.fillRect(x - 28 * s, y - 30 * s, 56 * s, 14 * s); }],
  ['shoes', (g, x, y, s) => { g.fillStyle = '#e48a3a'; for (const o of [-1, 1]) { g.beginPath(); g.ellipse(x + o * 22 * s, y, 18 * s, 44 * s, o * 0.15, 0, 7); g.fill(); } g.fillStyle = '#4fa66b'; for (const o of [-1, 1]) { g.beginPath(); g.ellipse(x + o * 22 * s, y + 30 * s, 14 * s, 10 * s, 0, 0, 7); g.fill(); } }],
  ['a book', (g, x, y, s) => { g.fillStyle = '#e9913f'; g.fillRect(x - 32 * s, y - 44 * s, 64 * s, 88 * s); g.strokeStyle = '#b56a26'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x - 26 * s, y - 36 * s + i * 14 * s); g.lineTo(x + 26 * s, y - 36 * s + i * 14 * s); g.stroke(); } }],
  ['a toy train', (g, x, y, s) => { g.fillStyle = '#4f8fe0'; g.fillRect(x - 50 * s, y - 16 * s, 76 * s, 30 * s); g.fillRect(x + 18 * s, y - 34 * s, 30 * s, 48 * s); g.fillRect(x - 38 * s, y - 34 * s, 12 * s, 18 * s); g.fillStyle = '#2a5bb0'; for (const o of [-34, -6, 24]) { g.beginPath(); g.arc(x + o * s, y + 20 * s, 11 * s, 0, 7); g.fill(); } }],
  ['headphones', (g, x, y, s) => { g.strokeStyle = '#3a6fd8'; g.lineWidth = 7 * s; g.beginPath(); g.arc(x, y + 6 * s, 34 * s, Math.PI, 0); g.stroke(); g.fillStyle = '#2a58b8'; for (const o of [-1, 1]) { g.beginPath(); g.ellipse(x + o * 34 * s, y + 12 * s, 12 * s, 18 * s, 0, 0, 7); g.fill(); } }],
  ['a camera', (g, x, y, s) => { g.fillStyle = '#3d77dc'; g.fillRect(x - 36 * s, y - 22 * s, 72 * s, 44 * s); g.fillStyle = '#1d3f8a'; g.beginPath(); g.arc(x, y, 17 * s, 0, 7); g.fill(); g.fillStyle = '#7fb0ff'; g.beginPath(); g.arc(x, y, 8 * s, 0, 7); g.fill(); }],
  ['a teddy bear', (g, x, y, s) => { g.fillStyle = '#f0a24a'; for (const [dx, dy, r] of [[0, 10, 28], [0, -28, 18], [-15, -42, 8], [15, -42, 8], [-28, 10, 10], [28, 10, 10], [-16, 40, 11], [16, 40, 11]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); g.fill(); } }],
  ['a folded umbrella', (g, x, y, s) => { g.fillStyle = '#4fa66b'; g.fillRect(x - 6 * s, y - 50 * s, 12 * s, 90 * s); g.strokeStyle = '#2f62c8'; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(x, y + 40 * s); g.lineTo(x, y + 52 * s); g.arc(x - 9 * s, y + 52 * s, 9 * s, 0, Math.PI); g.stroke(); }],
  ['a phone charger', (g, x, y, s) => { g.fillStyle = '#3a6fd8'; g.fillRect(x - 14 * s, y - 14 * s, 28 * s, 28 * s); g.strokeStyle = '#4fa66b'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(x + 14 * s, y); for (let i = 1; i < 7; i++) g.lineTo(x + 14 * s + i * 8 * s, y + (i % 2 ? 12 : -12) * s); g.stroke(); }],
  ['an F1 cap', (g, x, y, s) => { g.fillStyle = '#ef9a45'; g.beginPath(); g.arc(x, y, 30 * s, Math.PI, 0); g.fill(); g.fillRect(x - 4 * s, y - 2 * s, 54 * s, 9 * s); }],
];
const BAD_ITEMS = [
  ['a big bottle of water', (g, x, y, s) => { g.fillStyle = '#4fa66b'; g.fillRect(x - 18 * s, y - 34 * s, 36 * s, 80 * s); g.fillRect(x - 8 * s, y - 50 * s, 16 * s, 18 * s); g.fillStyle = '#2f62c8'; g.fillRect(x - 10 * s, y - 56 * s, 20 * s, 8 * s); }],
  ['scissors', (g, x, y, s) => { g.strokeStyle = '#1f49b5'; g.lineWidth = 6 * s; for (const o of [-1, 1]) { g.beginPath(); g.arc(x + o * 14 * s, y + 30 * s, 11 * s, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x + o * 10 * s, y + 18 * s); g.lineTo(x - o * 10 * s, y - 44 * s); g.stroke(); } }],
  ['a hammer', (g, x, y, s) => { g.fillStyle = '#f0a24a'; g.fillRect(x - 6 * s, y - 30 * s, 12 * s, 80 * s); g.fillStyle = '#1f49b5'; g.fillRect(x - 30 * s, y - 44 * s, 60 * s, 18 * s); }],
  ['a snow globe', (g, x, y, s) => { g.fillStyle = '#4fa66b'; g.beginPath(); g.arc(x, y - 6 * s, 30 * s, 0, 7); g.fill(); g.fillStyle = '#2f62c8'; g.fillRect(x - 26 * s, y + 20 * s, 52 * s, 16 * s); g.fillStyle = '#e48a3a'; g.fillRect(x - 6 * s, y - 16 * s, 12 * s, 22 * s); }],
  ['a can of spray paint', (g, x, y, s) => { g.fillStyle = '#2f62c8'; g.fillRect(x - 16 * s, y - 36 * s, 32 * s, 76 * s); g.fillStyle = '#1b3f99'; g.fillRect(x - 10 * s, y - 48 * s, 20 * s, 12 * s); g.fillStyle = '#4fa66b'; g.fillRect(x - 14 * s, y - 20 * s, 28 * s, 50 * s); }],
  ['a jar of salsa', (g, x, y, s) => { g.fillStyle = '#4fa66b'; g.fillRect(x - 24 * s, y - 26 * s, 48 * s, 58 * s); g.fillStyle = '#2f62c8'; g.fillRect(x - 26 * s, y - 36 * s, 52 * s, 10 * s); }],
  ['a big wrench', (g, x, y, s) => { g.fillStyle = '#1f49b5'; g.save(); g.translate(x, y); g.rotate(0.6); g.fillRect(-7 * s, -48 * s, 14 * s, 90 * s); g.beginPath(); g.arc(0, -50 * s, 16 * s, 0, 7); g.fill(); g.fillStyle = '#dfe9f2'; g.fillRect(-6 * s, -70 * s, 12 * s, 20 * s); g.restore(); }],
];
const FIRST = ['Maya', 'Leo', 'Ava', 'Noah', 'Zoe', 'Eli', 'Ruby', 'Max', 'Isla', 'Sam', 'Nora', 'Owen', 'Lily', 'Jack', 'Ella', 'Luca'];
const LAST = ['Garcia', 'Smith', 'Nguyen', 'Brown', 'Patel', 'Lopez', 'Miller', 'Kim', 'Davis', 'Rossi', 'Walker', 'Silva', 'Clark', 'Young'];
const AIRL = ['TCNM Airways', 'Lone Star Air', 'Bluebird Air', 'Sunliner'];
const CITIES = ['Austin', 'Aspen', 'Telluride', 'San Antonio', 'Galveston', 'New York', 'Denver', 'Durango'];

export function createWorkMode(o) {
  const { scene, player, toast, addCoins, airports, hubIds } = o;
  let shift = null;                    // { kind, hubId, earned, done, streak, best, t }
  let savedLook = null;
  const stats = (() => { try { return JSON.parse(localStorage.getItem('tcnm_work') || '{}'); } catch (e) { return {}; } })();
  const saveStats = () => { try { localStorage.setItem('tcnm_work', JSON.stringify(stats)); } catch (e) { /* this visit only */ } };
  const rng = mulberry32(4242);
  const _v = new THREE.Vector3(), _w = new THREE.Vector3();

  const pay = (n, why) => {
    if (!shift || n <= 0) return;
    shift.earned += n; stats.earned = (stats.earned || 0) + n; saveStats();
    addCoins(n); paintHud(why ? `+${n}🪙 ${why}` : null);
  };
  const ppos = () => player.group.getWorldPosition(_w);
  const hubOf = (id) => airports.byId[id];
  function hereHub() {
    const p = ppos(); let best = null, bd = 900;
    for (const id of hubIds) { const A = hubOf(id); if (!A) continue; const d = Math.hypot(A.security.x - p.x, A.security.z - p.z); if (d < bd) { bd = d; best = id; } }
    return best;
  }
  const hasBaggage = (id) => !!hubOf(id);              // (every big airport has the baggage hall since 5 Dec 2026, baggage.js)

  // ---------------------------------------------------------------- the HUD card while on shift
  let hud = null, hudMsg = '', hudT = 0;
  function paintHud(msg) {
    if (!hud) {
      hud = document.createElement('div'); hud.id = 'work-hud';
      hud.style.cssText = 'position:fixed;top:120px;right:14px;z-index:40;background:rgba(14,20,30,0.9);color:#fff;border-radius:14px;padding:10px 14px;font:600 13px "Segoe UI",Verdana,sans-serif;min-width:210px;max-width:280px;pointer-events:none;box-shadow:0 4px 18px rgba(0,0,0,.45);';
      document.body.appendChild(hud);
    }
    if (!shift) { hud.style.display = 'none'; return; }
    if (msg) { hudMsg = msg; hudT = 3.5; }
    const A = hubOf(shift.hubId), bags = shift.kind === 'bags';
    hud.style.display = 'block';
    hud.style.borderLeft = `5px solid ${bags ? '#d9f02a' : '#5b8fd6'}`;
    hud.innerHTML = `<div style="font:800 14px sans-serif;">${bags ? '🧳 Baggage handler' : '🛂 Security officer'}</div>
      <div style="color:#aab4c3;font-size:12px;margin:2px 0 6px;">${A ? A.name : ''}</div>
      <div>Earned this shift: <b style="color:#ffd23b;">${shift.earned}🪙</b> · ${bags ? 'bags' : 'checks'} done: <b>${shift.done}</b></div>
      ${bags ? `<div style="margin-top:4px;">${held ? `Carrying a bag tagged <b style="color:#ffd23b;">GATE ${held.gate}</b>: put it in the GATE ${held.gate} cart` : 'Lift a bag off the carousel (E), or climb on a tug'}</div>`
        : `<div style="margin-top:4px;">Streak: <b>${shift.streak}</b> (best ${shift.best})</div>`}
      ${hudT > 0 && hudMsg ? `<div style="margin-top:6px;color:#7fe39a;">${hudMsg}</div>` : ''}
      <div style="margin-top:6px;color:#8e96a3;font-size:11px;">📱 Phone → Work to end the shift</div>`;
  }

  // ---------------------------------------------------------------- starting and ending
  function canMove() {
    const m = o.getMode ? o.getMode() : 'walk';
    if (m !== 'walk') { toast('💼 Get off first, then start your shift.', 4000); return false; }
    return true;
  }
  function start(kind, hubId) {
    if (shift) end(true);
    if (!hubId || !hubOf(hubId)) { toast('💼 Go to one of the big airports first (G → airports).', 5000); return false; }
    if (kind === 'bags' && !hasBaggage(hubId)) { toast('🧳 Baggage jobs are at the big airports: walk into one of their terminals first.', 6000); return false; }
    if (!canMove()) return false;
    const A = hubOf(hubId);
    if (kind === 'security') { if (!A.terminal) { toast('💼 The terminal is still being built. Walk closer and try again.', 4500); return false; } ensurePost(hubId); }
    else if (!A.baggage) { toast('💼 The baggage hall is still being built. Walk closer and try again.', 4500); return false; }
    shift = { kind, hubId, earned: 0, done: 0, streak: 0, best: 0, t: 0 };
    stats.shifts = (stats.shifts || 0) + 1; saveStats();
    savedLook = { shirt: player.look.shirt, pants: player.look.pants, hatStyle: player.look.hatStyle, hatColor: player.look.hatColor, outfit: player.look.outfit };
    player.applyLook(UNIFORM[kind]);
    goToPost();
    if (kind === 'bags') toast('🧳 On shift in the baggage hall. Lift a bag off the carousel (E), read its tag and put it in the cart for that gate. Or climb on a tug and ride it out to an aeroplane. Every bag pays.', 9000);
    else { toast('🛂 On shift at the X-ray screen. Look at each bag: E clears it, R pulls it for a search. Bottles, sprays, tools, scissors and snow globes do not fly.', 9000); nextTray(); }
    paintHud();
    return true;
  }
  function end(quiet) {
    if (!shift) return;
    const s = shift;
    if (held) dropHeld();
    if (o.getRide && o.getRide() && o.getRide().work) o.exitRide();
    shift = null; closeScreen();
    if (savedLook) { player.applyLook(savedLook); savedLook = null; }
    for (const id in posts) { const P = posts[id]; P.trayObj.visible = false; P.tray = null; drawIdle(P); }
    tray = null;
    paintHud();
    if (!quiet) toast(`💼 Shift over. You earned ${s.earned}🪙 for ${s.done} ${s.kind === 'bags' ? 'bags' : 'checks'}. Thanks for your hard work!`, 6500);
  }
  function goToPost() {
    const A = hubOf(shift.hubId);
    if (shift.kind === 'security') {
      const P = posts[shift.hubId]; P.group.localToWorld(_v.set(P.stand.x, 0, P.stand.z));
      player.group.position.set(_v.x, A.y + P.floor + 0.02, _v.z); player.vel.set(0, 0, 0);
      player.facing = A.yaw + Math.PI; player.body.rotation.y = player.facing;
    } else {
      const B = A.baggage; B.group.localToWorld(_v.set(B.HALL_DOOR.x + 1.5, 0, B.HALL_DOOR.z + 3.5));
      player.group.position.set(_v.x, A.y + B.F + 0.02, _v.z); player.vel.set(0, 0, 0);
    }
  }

  // ---------------------------------------------------------------- 🧳 the baggage job
  let held = null;                     // { ci, gate, color }
  const bagMeshes = new Map();
  function holdBag(ci) {
    const B = hubOf(shift.hubId).baggage;
    const col = B.bagColor(ci) ?? 0xd2202a;
    const gates = B.sortCarts && B.sortCarts.length ? B.sortCarts.map((c) => c.gate) : GATES;     // (this airport's own: A1/A4/A9 at Galveston, 1/3/5 elsewhere)
    held = { ci, gate: gates[(ci * 7 + 3) % gates.length], color: col };
    player.setHeldItem('work-bag', () => {
      const m = buildSuitcase(col); m.scale.setScalar(1 / (player.scale || 0.66));        // (the player is drawn at 0.66: the case is real size)
      const g = new THREE.Group(); m.position.set(0, -0.32 / (player.scale || 0.66), 0); m.rotation.y = Math.PI / 2; g.add(m); return g;
    });
    if (player.heldMesh) player.heldMesh.rotation.set(1.37, 0, 0);                     // (undo the bent arm: the case hangs straight down from the hand, its side to the side)
    paintHud();
  }
  function dropHeld() { held = null; if (player.heldItemId === 'work-bag') player.setHeldItem(null); }
  function bagAction(p) {
    const A = hubOf(shift.hubId), B = A && A.baggage;
    if (!B) return null;
    if (held && player.heldItemId !== 'work-bag') { held = null; paintHud(); }          // (you took something else out of your backpack)
    const L = B.group.worldToLocal(_v.copy(p));
    if (Math.abs(p.y - (A.y + B.F)) > 2) return null;
    // the tugs (front of the hall): climb on
    if (!held) for (const t of B.tugs) {
      const st = t.state, home = st === 'ready' || st === 'waitGo' || st === 'fill' || st === 'spare' || st === 'waitBay' || st === 'waitFront';
      if (!home) continue;
      const d = Math.hypot(t.obj.position.x - L.x, t.obj.position.z - L.z);
      if (d < 2.6) return { d: d - 1, label: `🚜 Press E — drive the ${t.i === 0 ? 'arrivals' : 'departures'} tug (it knows the way; every bag on or off the aeroplane pays ${PAY.tugBag}🪙)`, go: () => rideTug(t) };
    }
    // the sort carts: put the bag in
    if (held) for (const [k, c] of B.sortCarts.entries()) {
      const d = Math.hypot(c.x - L.x, c.z - L.z);
      if (d < 2.4) return { d, label: c.gate === held.gate ? `🧳 Press E — put the bag in the GATE ${c.gate} cart` : `🧳 GATE ${c.gate} cart — this bag's tag says GATE ${held.gate}`, go: () => {
        if (c.gate !== held.gate) { toast(`🏷 The tag says GATE ${held.gate}. This cart goes to GATE ${c.gate}: find the ${held.gate} cart (the signs hang over the belts).`, 5000); return; }
        const r = B.dropBag(k); dropHeld(); shift.done++;
        pay(PAY.sort + (r === 2 ? PAY.fullCart : 0), r === 2 ? `GATE ${c.gate} cart full! A tug crew hooks it up.` : `bag in the GATE ${c.gate} cart`);
      } };
    }
    // the make-up carousel: lift a bag
    const C = B.carousel, dx = Math.max(0, Math.abs(L.x - C.x) - C.S), dz = Math.abs(L.z - C.z), dc = Math.hypot(dx, dz);
    if (dc < C.R + 2.4) {
      if (held) return { d: 3, label: `🧳 You have a bag for GATE ${held.gate}: the sort carts are under the GATE signs, toward the terminal`, go: () => toast(`🧳 Walk to the GATE ${held.gate} cart (under the yellow GATE signs) and press E.`, 4000) };
      return { d: 2, label: '🧳 Press E — lift a bag off the carousel and read its tag', go: () => {
        const ci = B.takeBag(); if (ci < 0) { toast('🧳 The carousel is nearly empty. More bags are coming down the chute: wait a moment.', 4000); return; }
        holdBag(ci); toast(`🏷 The tag says GATE ${held.gate}. Take it to the GATE ${held.gate} cart.`, 4000);
      } };
    }
    return null;
  }
  let riding = null;                   // the tug you are on
  function rideTug(t) {
    const A = hubOf(shift.hubId), B = A.baggage;
    riding = { t, last: t.state, bags: 0 };
    const ride = {
      work: true, name: 'baggage tug (it drives itself: you ride it out to the aeroplane and back)', emoji: '🚜', camDist: 9,
      mounts: [t.obj], seat: { x: -0.25, y: 0.52, z: -0.5 },
      get board() { t.obj.updateWorldMatrix(true, false); const q = t.obj.localToWorld(new THREE.Vector3(-1.6, 0, -0.4)); return { x: q.x, y: A.y + B.F + 0.02, z: q.z - 2 }; },
    };
    if (t.obj.userData.driver) t.obj.userData.driver.visible = false;
    o.boardRide(ride);
    toast(t.i === 0 ? '🚜 You drive the ARRIVALS tug. When an aeroplane parks, you head out and the bags come down the belt into your carts.' : '🚜 You drive the DEPARTURES tug. When an aeroplane is ready, you take the carts out and every bag goes up the belt into the hold. E hops off.', 7500);
    B.eager = true;                    // (you are waiting on the tug: it takes the next aeroplane at any of the terminal's gates)
    B.onLoad = (tug) => { if (riding && tug === riding.t) { riding.bags++; shift.done++; pay(PAY.tugBag); } };
  }
  function updateTugRide() {
    const r = o.getRide && o.getRide();
    if (riding && (!r || !r.work)) { if (riding.t.obj.userData.driver) riding.t.obj.userData.driver.visible = true; riding = null; const A = hubOf(shift.hubId); if (A && A.baggage) A.baggage.eager = false; return; }
    if (!riding) return;
    const st = riding.t.state;
    if (riding.last === 'back' && st !== 'back' && riding.bags > 0) { pay(PAY.tugTrip, 'back in the hall: trip done'); riding.bags = 0; }
    riding.last = st;
  }

  // ---------------------------------------------------------------- 🛂 the security job
  const posts = {};                    // per airport: the desk, the screen, the tray on the belt
  function ensurePost(hubId) {
    if (posts[hubId]) return posts[hubId];
    const A = hubOf(hubId), term = A.terminal;
    term.group.updateMatrixWorld(true);
    const S = term.group.worldToLocal(_v.set(A.security.x, A.y, A.security.z)), SX = S.x, FLOOR = 0.3, z = LANE_Z;
    const g = new THREE.Group(); term.group.add(g);
    // the operator's desk beside the X-ray machine's tunnel, on the staff side of the belt: a grey desk, a dark
    // keyboard, two monitors on arms (the big one shows the bag), a stool
    const parts = [], DK = 0x2b2f36, DESK = 0xc9ccd1, dx = SX + 5.6, dz = z + 2.45;      // (beside the belt where trays go into the machine, 3.6 m from the officer at its far end)
    parts.push({ geo: new THREE.BoxGeometry(1.5, 0.05, 0.7), color: DESK, x: dx, y: FLOOR + 0.76, z: dz });
    for (const sx of [-1, 1]) parts.push({ geo: new THREE.BoxGeometry(0.06, 0.74, 0.62), color: 0x8a8f96, x: dx + sx * 0.7, y: FLOOR + 0.37, z: dz });
    parts.push({ geo: new THREE.BoxGeometry(1.4, 0.3, 0.02), color: 0x8a8f96, x: dx, y: FLOOR + 0.55, z: dz - 0.3 });
    parts.push({ geo: new THREE.BoxGeometry(0.46, 0.025, 0.16), color: DK, x: dx - 0.05, y: FLOOR + 0.8, z: dz + 0.14 });                   // keyboard
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.035, 0.12), color: DK, x: dx + 0.45, y: FLOOR + 0.8, z: dz + 0.1 });                    // the search buzzer
    parts.push({ geo: new THREE.CylinderGeometry(0.035, 0.035, 0.012, 12), color: 0xd22d2d, x: dx + 0.45, y: FLOOR + 0.825, z: dz + 0.1 });
    parts.push({ geo: new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), color: DK, x: dx - 0.15, y: FLOOR + 0.93, z: dz - 0.2 });            // monitor posts
    parts.push({ geo: new THREE.BoxGeometry(0.2, 0.015, 0.14), color: DK, x: dx - 0.15, y: FLOOR + 0.79, z: dz - 0.2 });
    parts.push({ geo: new THREE.BoxGeometry(0.66, 0.42, 0.04), color: DK, x: dx - 0.15, y: FLOOR + 1.22, z: dz - 0.22, rx: -0.12 });        // big screen's case
    parts.push({ geo: new THREE.BoxGeometry(0.34, 0.24, 0.04), color: DK, x: dx + 0.45, y: FLOOR + 1.07, z: dz - 0.18, ry: -0.35, rx: -0.12 });   // small screen
    parts.push({ geo: new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), color: DK, x: dx + 0.45, y: FLOOR + 0.87, z: dz - 0.2 });
    parts.push({ geo: new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16), color: DK, x: dx - 0.1, y: FLOOR + 0.62, z: dz + 0.7 });             // stool
    parts.push({ geo: new THREE.CylinderGeometry(0.03, 0.03, 0.56, 8), color: 0x8a8f96, x: dx - 0.1, y: FLOOR + 0.31, z: dz + 0.7 });
    parts.push({ geo: new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16), color: 0x8a8f96, x: dx - 0.1, y: FLOOR + 0.02, z: dz + 0.7 });
    const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
    // the screens: the big one draws the X-ray picture (the same canvas the overlay shows)
    const cv = document.createElement('canvas'); cv.width = 480; cv.height = 300;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.38), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    scr.position.set(dx - 0.15, FLOOR + 1.22, dz - 0.199); scr.rotation.x = -0.12; g.add(scr);
    const scr2 = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.21), new THREE.MeshBasicMaterial({ color: 0x1f3b63, toneMapped: false }));
    scr2.position.set(dx + 0.45 - 0.007, FLOOR + 1.07, dz - 0.158); scr2.rotation.set(-0.12, -0.35, 0, 'YXZ'); g.add(scr2);
    // the tray that comes down the belt: a grey bin with the bag in it
    const tray = new THREE.Group(); tray.visible = false; g.add(tray);
    const bin = [], BC = 0x6b7280;
    bin.push({ geo: new THREE.BoxGeometry(0.62, 0.02, 0.46), color: BC, y: 0.01 });
    for (const s of [-1, 1]) { bin.push({ geo: new THREE.BoxGeometry(0.62, 0.13, 0.02), color: BC, y: 0.065, z: s * 0.22 }); bin.push({ geo: new THREE.BoxGeometry(0.02, 0.13, 0.46), color: BC, x: s * 0.3, y: 0.065 }); }
    tray.add(new THREE.Mesh(mergeParts(bin), PART_MAT));
    const trayBag = new THREE.Group(); tray.add(trayBag);
    // blockers: the desk and stool are solid
    const w0 = g.localToWorld(new THREE.Vector3(dx, 0, dz));
    addBlocker(w0.x, w0.z, A.yaw, 0.78, 0.38, A.y + FLOOR + 0.8);
    const P = { g, group: term.group, cv, tex, tray: null, trayObj: tray, trayBag, beltY: FLOOR + 0.89, x0: SX + 8.6, xIn: SX + 3.2, x1: SX + 0.6, bz: z + 1.35, stand: { x: dx - 0.1, z: dz + 0.62 }, floor: FLOOR, desk: { x: dx, z: dz } };
    posts[hubId] = P;
    drawIdle(P);
    return P;
  }
  function drawIdle(P) {
    const g = P.cv.getContext('2d'); g.fillStyle = '#0b1420'; g.fillRect(0, 0, 480, 300);
    g.fillStyle = '#5b8fd6'; g.font = '700 22px sans-serif'; g.textAlign = 'center'; g.fillText('X-RAY  ·  LANE 2', 240, 140); g.fillStyle = '#8e96a3'; g.font = '16px sans-serif'; g.fillText('waiting for the next tray', 240, 170);
    P.tex.needsUpdate = true;
  }
  function makeCase(seed) {
    const r = mulberry32(seed), pass = r() < 0.22;
    if (pass) {                                                                       // a boarding pass and an ID
      const fn = FIRST[(r() * FIRST.length) | 0], ln = LAST[(r() * LAST.length) | 0];
      const bad = r() < 0.42, kind = bad ? (r() < 0.5 ? 'name' : 'time') : null;
      const now = o.clock ? o.clock() : 0.5, mins = (Math.round(now * 1440) + 1440) % 1440;
      const dep = kind === 'time' ? mins - 30 - ((r() * 90) | 0) : mins + 25 + ((r() * 70) | 0);
      const idName = kind === 'name' ? `${FIRST[(FIRST.indexOf(fn) + 3) % FIRST.length]} ${LAST[(LAST.indexOf(ln) + 5) % LAST.length]}` : `${fn} ${ln}`;
      return { type: 'pass', bad, why: kind === 'name' ? 'the name on the pass is not the name on the ID' : 'that flight has already left',
        pass: { name: `${fn} ${ln}`, airline: AIRL[(r() * AIRL.length) | 0], no: `${['TC', 'LS', 'BB', 'SL'][(r() * 4) | 0]} ${100 + ((r() * 800) | 0)}`, to: CITIES[(r() * CITIES.length) | 0], dep: ((dep % 1440) + 1440) % 1440, gate: `A${1 + ((r() * 10) | 0)}` },
        id: idName, now: mins };
    }
    const n = 2 + ((r() * 3) | 0), items = [];
    const bad = r() < 0.38;
    const pool = OK_ITEMS.slice();
    for (let k = 0; k < n; k++) items.push(pool.splice((r() * pool.length) | 0, 1)[0]);
    if (bad) items.splice((r() * (items.length + 1)) | 0, 0, BAD_ITEMS[(r() * BAD_ITEMS.length) | 0]);
    const colIdx = (r() * 12) | 0;
    return { type: 'bag', bad, items, badItem: bad ? items.find((it) => BAD_ITEMS.includes(it))[0] : null, color: [0xc0392b, 0x2e6da4, 0x46603a, 0x6b4f2a, 0x1d2738, 0x8e44ad, 0xd98e2b, 0x2b2f36, 0x3f8f8a, 0x9a2f5b, 0x55585e, 0x1f4d7a][colIdx], seed };
  }
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  function drawCase(P, C) {
    const g = P.cv.getContext('2d'), W = 480, H = 300;
    if (C.type === 'pass') {
      g.fillStyle = '#1d2733'; g.fillRect(0, 0, W, H);
      // the boarding pass on the traveller's phone
      g.fillStyle = '#f4f4f6'; roundRect(g, 14, 18, 270, 264, 14); g.fill();
      g.fillStyle = '#1f4d7a'; roundRect(g, 14, 18, 270, 40, 14); g.fill(); g.fillRect(14, 44, 270, 14);
      g.fillStyle = '#fff'; g.font = '700 15px sans-serif'; g.textAlign = 'left'; g.fillText(C.pass.airline, 26, 44); g.textAlign = 'right'; g.fillText('BOARDING PASS', 274, 44);
      g.fillStyle = '#1c1c1e'; g.textAlign = 'left'; g.font = '600 13px sans-serif'; g.fillText('PASSENGER', 26, 82); g.font = '800 20px sans-serif'; g.fillText(C.pass.name.toUpperCase(), 26, 106);
      g.font = '600 13px sans-serif'; g.fillText('FLIGHT', 26, 136); g.fillText('TO', 150, 136); g.font = '800 20px sans-serif'; g.fillText(C.pass.no, 26, 160); g.fillText(C.pass.to, 150, 160);
      g.font = '600 13px sans-serif'; g.fillText('LEAVES', 26, 190); g.fillText('GATE', 150, 190); g.font = '800 22px sans-serif'; g.fillText(hhmm(C.pass.dep), 26, 216); g.fillText(C.pass.gate, 150, 216);
      g.font = '400 24px monospace'; g.fillText('▌▍▋▌▎▍▌▋▍▎▌▋▍▌', 26, 262);
      // the ID card
      g.fillStyle = '#dfe9df'; roundRect(g, 300, 70, 166, 108, 10); g.fill();
      g.fillStyle = '#2e6b46'; g.fillRect(300, 70, 166, 22); g.fillStyle = '#fff'; g.font = '700 12px sans-serif'; g.fillText('DRIVER LICENSE', 310, 86);
      g.fillStyle = '#b9c4bd'; g.fillRect(310, 100, 44, 56); g.fillStyle = '#7d8a82'; g.beginPath(); g.arc(332, 118, 11, 0, 7); g.fill(); g.fillRect(318, 132, 28, 22);
      g.fillStyle = '#1c1c1e'; g.font = '600 10px sans-serif'; g.fillText('NAME', 362, 110); g.font = '800 13px sans-serif';
      const [a, b] = C.id.split(' '); g.fillText(a.toUpperCase(), 362, 128); g.fillText(b.toUpperCase(), 362, 145);
      g.fillStyle = '#ffd23b'; g.font = '700 15px sans-serif'; g.textAlign = 'center'; g.fillText(`Time now ${hhmm(C.now)}`, 383, 222);
      g.fillStyle = '#c7cfda'; g.font = '13px sans-serif'; g.fillText('Same name? Not left yet?', 383, 244);
    } else {
      // the X-ray picture: a pale green-grey ground, the case's outline (handle, wheels, the frame), the things inside
      g.fillStyle = '#e8efe6'; g.fillRect(0, 0, W, H);
      const r = mulberry32(C.seed * 13 + 7);
      g.strokeStyle = '#2f62c8'; g.lineWidth = 6; roundRect(g, 40, 40, 400, 220, 22); g.stroke();
      g.fillStyle = 'rgba(240,162,74,0.18)'; roundRect(g, 40, 40, 400, 220, 22); g.fill();
      g.strokeStyle = '#1f49b5'; g.lineWidth = 5; g.beginPath(); g.moveTo(205, 40); g.lineTo(205, 22); g.lineTo(275, 22); g.lineTo(275, 40); g.stroke();      // the handle
      for (const x of [70, 410]) { g.fillStyle = '#1f49b5'; g.beginPath(); g.arc(x, 262, 12, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(47,98,200,0.55)'; g.lineWidth = 3; for (const x of [110, 370]) { g.beginPath(); g.moveTo(x, 46); g.lineTo(x, 254); g.stroke(); }   // the frame's rails
      const n = C.items.length, slots = [];
      for (let k = 0; k < n; k++) slots.push([95 + (k + 0.5) * 290 / n + (r() - 0.5) * 24, 150 + (r() - 0.5) * 50]);
      C.items.forEach((it, k) => { g.save(); const [x, y] = slots[k]; g.translate(x, y); g.rotate((r() - 0.5) * 0.9); it[1](g, 0, 0, 0.8 + r() * 0.25); g.restore(); });
      g.fillStyle = '#1c2a44'; g.font = '700 13px monospace'; g.textAlign = 'left'; g.fillText(`LANE 2  ·  TRAY ${String(C.seed % 1000).padStart(3, '0')}`, 12, 290);
    }
    P.tex.needsUpdate = true;
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  let tray = null;                     // { C, x, st: in|wait|out|done, t }
  let seedN = 1;
  function nextTray() {
    if (!shift || shift.kind !== 'security') return;
    const P = posts[shift.hubId]; if (!P) return;
    const C = makeCase((Math.floor(rng() * 1e6) ^ (seedN++ * 7919)) >>> 0);
    while (P.trayBag.children.length) { const c = P.trayBag.children.pop(); c.geometry && c.geometry.dispose(); }
    if (C.type === 'bag') { const m = buildSuitcase(C.color, { w: 0.38, h: 0.52, d: 0.2 }); m.rotation.x = -Math.PI / 2; m.position.y = 0.13; P.trayBag.add(m); }
    else { const ph = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.01, 0.16), new THREE.MeshLambertMaterial({ color: 0x1c1c1e })); ph.position.set(-0.12, 0.03, 0); const keys = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12), new THREE.MeshLambertMaterial({ color: 0xc9ced4 })); keys.rotation.x = Math.PI / 2; keys.position.set(0.1, 0.03, 0.05); P.trayBag.add(ph, keys); }
    tray = { C, x: P.x0, st: 'in', t: 0 };
    P.tray = tray; P.trayObj.visible = true; P.trayObj.position.set(P.x0, P.beltY, P.bz);
    drawIdle(P);
  }
  function decide(stop) {
    if (!shift || shift.kind !== 'security' || !tray || tray.st !== 'wait') return;
    const C = tray.C, right = stop === C.bad;
    shift.done++;
    if (right) {
      shift.streak++; shift.best = Math.max(shift.best, shift.streak);
      const n = C.type === 'pass' ? PAY.pass : (C.bad ? PAY.catch : PAY.clear);
      pay(n, C.bad ? (C.type === 'pass' ? `Stopped: ${C.why}.` : `Good catch: ${C.badItem}!`) : (C.type === 'pass' ? 'Boarding pass OK. Have a good flight!' : 'Bag cleared.'));
      if (shift.streak % 10 === 0) pay(PAY.streak, `${shift.streak} in a row! Bonus.`);
      setScreenResult(true, C);
    } else {
      shift.streak = 0;
      setScreenResult(false, C);
      paintHud(C.bad ? (C.type === 'pass' ? `Missed it: ${C.why}.` : `Missed: there was ${C.badItem} in there!`) : (C.type === 'pass' ? 'That pass was fine: the traveller is cross.' : 'Nothing wrong in that bag: the traveller is cross.'));
    }
    tray.st = 'out'; tray.t = 0; tray.stopped = stop;
  }
  function updateTray(dt) {
    if (!shift || shift.kind !== 'security' || !tray) return;
    const P = posts[shift.hubId]; if (!P) return;
    tray.t += dt;
    if (tray.st === 'in') { tray.x = Math.max(P.xIn, tray.x - dt * 1.3); if (tray.x <= P.xIn) { tray.st = 'wait'; drawCase(P, tray.C); openScreen(); } }
    else if (tray.st === 'out') {
      tray.x -= dt * (tray.stopped ? 0.8 : 1.3);
      if (tray.x <= P.x1) { tray.st = 'done'; tray.t = 0; P.trayObj.visible = false; }
    } else if (tray.st === 'done' && tray.t > 0.8) nextTray();
    P.trayObj.position.x = tray.x;
  }

  // the screen overlay (only while you stand at the desk)
  let scr = null;
  function openScreen() {
    if (!shift || shift.kind !== 'security') return;
    const P = posts[shift.hubId];
    if (!scr) {
      scr = document.createElement('div'); scr.id = 'work-xray';
      scr.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:41;background:rgba(10,14,22,0.94);border-radius:16px;padding:10px;color:#fff;font:600 14px "Segoe UI",Verdana,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.6);text-align:center;';
      scr.innerHTML = `<canvas width="480" height="300" style="width:min(480px,86vw);border-radius:10px;display:block;"></canvas>
        <div id="wx-msg" style="min-height:20px;margin:8px 0 6px;"></div>
        <div style="display:flex;gap:10px;justify-content:center;">
          <button type="button" id="wx-ok" style="flex:1;padding:12px;border:none;border-radius:12px;background:#2e9d57;color:#fff;font:800 15px sans-serif;cursor:pointer;">✓ Clear  (E)</button>
          <button type="button" id="wx-stop" style="flex:1;padding:12px;border:none;border-radius:12px;background:#c0392b;color:#fff;font:800 15px sans-serif;cursor:pointer;">🔎 Search  (R)</button></div>`;
      document.body.appendChild(scr);
      scr.querySelector('#wx-ok').addEventListener('click', (e) => { e.stopPropagation(); decide(false); });
      scr.querySelector('#wx-stop').addEventListener('click', (e) => { e.stopPropagation(); decide(true); });
    }
    if (!atDesk()) return;
    scr.style.display = 'block';
    const c = scr.querySelector('canvas'); c.getContext('2d').drawImage(P.cv, 0, 0);
    const pass = tray && tray.C.type === 'pass';
    scr.querySelector('#wx-ok').textContent = pass ? '✓ Let them through  (E)' : '✓ Clear  (E)';
    scr.querySelector('#wx-stop').textContent = pass ? '✋ Stop them  (R)' : '🔎 Search  (R)';
    scr.querySelector('#wx-msg').innerHTML = pass ? 'A traveller hands you a <b>boarding pass</b> and an <b>ID</b>.' : 'What is in this bag? Anything that does not fly?';
    scr.querySelector('#wx-msg').style.color = '#c7cfda';
  }
  function setScreenResult(ok, C) {
    if (!scr) return;
    const m = scr.querySelector('#wx-msg');
    m.style.color = ok ? '#7fe39a' : '#ff8a80';
    m.textContent = ok ? (C.bad ? (C.type === 'pass' ? `✓ Right: ${C.why}.` : `✓ Good catch: ${C.badItem}.`) : '✓ Right, all fine.') : (C.bad ? (C.type === 'pass' ? `✗ ${C.why[0].toUpperCase() + C.why.slice(1)}.` : `✗ There was ${C.badItem} in there.`) : '✗ Nothing wrong with that one.');
    setTimeout(() => { if (scr && (!tray || tray.st !== 'wait')) scr.style.display = 'none'; }, 1400);
  }
  function closeScreen() { if (scr) scr.style.display = 'none'; }
  function atDesk() {
    if (!shift || shift.kind !== 'security') return false;
    const P = posts[shift.hubId]; if (!P) return false;
    const p = ppos(), L = P.group.worldToLocal(_v.copy(p));
    return Math.hypot(L.x - P.stand.x, L.z - P.stand.z) < 1.6 && (!o.getMode || o.getMode() === 'walk');
  }

  // E and R at the desk (before the game's own keys see them)
  window.addEventListener('keydown', (e) => {
    if (!shift || shift.kind !== 'security' || !tray || tray.st !== 'wait' || !atDesk()) return;
    if (document.getElementById('phone-overlay') && document.getElementById('phone-overlay').style.display === 'flex') return;
    if (e.code === 'KeyE' || e.code === 'KeyR') { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) decide(e.code === 'KeyR'); }
  }, true);

  // ---------------------------------------------------------------- each frame
  let wasAt = false;
  function update(dt) {
    if (!shift) return;
    shift.t += dt;
    if (hudT > 0) { hudT -= dt; if (hudT <= 0) paintHud(); }
    if (shift.kind === 'bags') updateTugRide();
    else {
      updateTray(dt);
      const at = atDesk();
      if (at && !wasAt && tray && tray.st === 'wait') openScreen();
      if (!at && wasAt) closeScreen();
      wasAt = at;
    }
  }
  // what E does near you while on shift (main.js scanInteractions)
  function action() {
    if (!shift) return null;
    const p = ppos();
    if (shift.kind === 'bags') return bagAction(p);
    if (atDesk() && tray && tray.st === 'wait') return { d: 0, label: tray.C.type === 'pass' ? '🛂 E — let them through · R — stop them' : '🛂 E — clear the bag · R — pull it for a search', go: () => decide(false) };
    if (atDesk() && tray && tray.st !== 'wait') return { d: 0.5, label: '🛂 The next tray is coming down the belt…', go: () => {} };
    if (!atDesk()) {
      const P = posts[shift.hubId]; const L = P.group.worldToLocal(_v.copy(p));
      if (Math.hypot(L.x - P.stand.x, L.z - P.stand.z) < 6) return { d: 2, label: '🛂 Your post: stand behind the X-ray desk', go: () => goToPost() };
    }
    return null;
  }

  // ---------------------------------------------------------------- the phone's Work tab
  function paintPhone(el, repaint) {
    const here = hereHub();
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const card = 'margin:12px;padding:14px;border-radius:16px;background:#2c2c2e;';
    const btn = (id, txt, col, dis) => `<button type="button" id="${id}" ${dis ? 'disabled' : ''} style="margin-top:10px;width:100%;padding:12px;border:none;border-radius:12px;background:${dis ? '#444' : col};color:${dis ? '#999' : '#fff'};font:700 15px sans-serif;cursor:${dis ? 'default' : 'pointer'};">${txt}</button>`;
    if (shift) {
      const A = hubOf(shift.hubId);
      el.innerHTML = `<div style="${card}border-left:5px solid ${shift.kind === 'bags' ? '#d9f02a' : '#5b8fd6'};">
          <div style="font:800 18px sans-serif;">${shift.kind === 'bags' ? '🧳 Baggage handler' : '🛂 Security officer'}</div>
          <div style="color:#aab4c3;margin:4px 0 10px;">${esc(A ? A.name : '')} · on shift ${Math.floor(shift.t / 60)} min</div>
          <div style="font-size:15px;">Earned: <b style="color:#ffd23b;">${shift.earned}🪙</b> · ${shift.kind === 'bags' ? 'bags' : 'checks'}: <b>${shift.done}</b>${shift.kind === 'security' ? ` · best streak <b>${shift.best}</b>` : ''}</div>
          ${btn('wk-post', '📍 Back to my post', '#007aff')}${btn('wk-end', '🏁 End shift', '#c0392b')}</div>
        <p style="color:#8e8e93;font-size:12px;padding:0 14px;">All time: ${stats.earned || 0}🪙 from ${stats.shifts || 0} shifts.</p>`;
      el.querySelector('#wk-post').addEventListener('click', () => { if (o.getRide && o.getRide() && o.getRide().work) o.exitRide(); if (canMove()) { goToPost(); o.closePhone && o.closePhone(); } });
      el.querySelector('#wk-end').addEventListener('click', () => { end(false); repaint(); });
      return;
    }
    const A = here && hubOf(here);
    const bagsOk = here && hasBaggage(here);
    const where = A ? `You are at <b>${esc(A.name)}</b>.` : 'Go to one of the big airports to work there (G → airports).';
    el.innerHTML = `<p style="color:#c7c7cc;padding:12px 14px 0;margin:0;line-height:1.4;">Work a shift at the airport and get paid in coins. ${where}</p>
      <div style="${card}">
        <div style="font:800 17px sans-serif;">🧳 Baggage handler</div>
        <div style="color:#c7c7cc;font-size:13px;line-height:1.45;margin-top:6px;">Behind the scenes in the baggage hall. Lift bags off the carousel and put each in the cart for its gate (${PAY.sort}🪙 a bag, ${PAY.fullCart}🪙 more for a full cart), or drive a tug out to an aeroplane (${PAY.tugBag}🪙 for every bag loaded, ${PAY.tugTrip}🪙 a trip).</div>
        ${btn('wk-bags', bagsOk ? 'Start a baggage shift' : 'Go to a big airport first', '#2e9d57', !bagsOk)}</div>
      <div style="${card}">
        <div style="font:800 17px sans-serif;">🛂 Security officer</div>
        <div style="color:#c7c7cc;font-size:13px;line-height:1.45;margin-top:6px;">Run the X-ray screen at the checkpoint. Clear the bags that are fine (${PAY.clear}🪙), catch the ones that are not (${PAY.catch}🪙), check boarding passes (${PAY.pass}🪙). ${PAY.streak}🪙 bonus for every 10 in a row.</div>
        ${btn('wk-sec', A ? 'Start a security shift' : 'Go to a big airport first', '#007aff', !A)}</div>
      <p style="color:#8e8e93;font-size:12px;padding:0 14px;">Your uniform goes on when the shift starts and comes off when it ends. All time: ${stats.earned || 0}🪙 from ${stats.shifts || 0} shifts.</p>`;
    const b1 = el.querySelector('#wk-bags'), b2 = el.querySelector('#wk-sec');
    if (b1 && bagsOk) b1.addEventListener('click', () => { if (start('bags', here)) o.closePhone && o.closePhone(); else repaint(); });
    if (b2 && A) b2.addEventListener('click', () => { if (start('security', here)) o.closePhone && o.closePhone(); else repaint(); });
  }

  return { update, action, paintPhone, start, end, get shift() { return shift; }, get tray() { return tray; }, decide, posts, get held() { return held; }, rideTug, atDesk, stats };
}
