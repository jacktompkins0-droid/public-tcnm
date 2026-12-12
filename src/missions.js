// missions.js — the MISSION BOARD: jobs, races and challenges that pay coins, and special trains for the big goals.
// It lives on the 📱 phone (phonemissions.js, the 🎯 Missions app). Three parts:
//
//   ACTIVE MISSION (one at a time, started from the phone):
//     🚆 Timetable run   get any train (drive it or ride it) to a named station before the clock runs out. On time pays a
//                        bonus. The station is picked from the ones 1 to 6 km from where you are.
//     📦 Delivery run    a freight job from the dispatchers (jobs.js / main.js activeJob) with a mission bonus on top.
//     🏁 Race day        finish in the top three of a 3-lap kart race at TX Speedway Karting or New Braunfels Speedway (press R in
//                        the kart). 1st 60, 2nd 40, 3rd 25 coins.
//     🚕 Taxi shift      drive a street car (one is brought to you), pick up three passengers waiting at the kerb and drop
//                        each one where they ask. The fare grows with the distance; a quick drop earns a tip.
//     📸 Photo hunt      three famous places; stand near each and press E to take its picture. 20 coins each, 40 more for
//                        all three.
//     🕶️ Secret agent    a slot for the secret agent job another part of the game provides: registerAgent(def) fills it.
//   DAILY CHALLENGES: three small goals a day (picked from the date, the same all day), paid as soon as each is done,
//                     with a bonus for all three.
//   GOALS: running totals (on-time runs, deliveries, kart wins, fares, photo hunts, full days, missions, km driven). Each
//          has three tiers that pay coins, and one tier of each wins a special train (MISSION_TRAINS, in main.js ROSTER).
//
// Everything is counted with note(kind, amount, info), called from main.js where those things already happen. All
// random picks use mulberry32 with a seed (the date, the mission count), never Math.random().
// Saved in localStorage 'tcnm_missionboard' (a solo key: multiplayer never reads or writes it, see main.js SOLO_KEYS).
import * as THREE from 'three';
import { mulberry32 } from './util.js';
import { trackerArrow } from './hud.js';
import { makeRig, dressRig, settleHuman } from './gfx/human.js';

const SAVE_KEY = 'tcnm_missionboard';

// the special trains the goals give (their models are in main.js ROSTER, locked until won)
export const MISSION_TRAINS = {
  mb_ontime: 'On-Time Limited',
  mb_courier: 'Courier Freight',
  mb_checkered: 'Checkered Flag Special',
  mb_cabbie: 'Yellow Cab Flyer',
  mb_shutter: 'Shutterbug Steamer',
  mb_daily: 'Daily Star',
  mb_master: 'Mission Master',
};

// goals: counter, three tiers [target, coins, train]
export const GOALS = [
  { id: 'ontime', icon: '🚆', name: 'On-time runs', unit: 'run', tiers: [[1, 30], [5, 80, 'mb_ontime'], [15, 200]] },
  { id: 'jobs', icon: '📦', name: 'Deliveries', unit: 'delivery', tiers: [[3, 30], [10, 80, 'mb_courier'], [30, 200]] },
  { id: 'kartwin', icon: '🏁', name: 'Kart race wins', unit: 'win', tiers: [[1, 30], [3, 80, 'mb_checkered'], [10, 200]] },
  { id: 'fare', icon: '🚕', name: 'Taxi fares', unit: 'fare', tiers: [[3, 30], [10, 80, 'mb_cabbie'], [30, 200]] },
  { id: 'photohunt', icon: '📸', name: 'Photo hunts', unit: 'hunt', tiers: [[1, 30], [3, 80, 'mb_shutter'], [10, 200]] },
  { id: 'dailyall', icon: '📅', name: 'Days with all 3 challenges', unit: 'day', tiers: [[1, 40], [5, 100, 'mb_daily'], [15, 250]] },
  { id: 'mission', icon: '🎯', name: 'Missions finished', unit: 'mission', tiers: [[10, 60], [25, 150], [50, 300, 'mb_master']] },
  { id: 'km', icon: '🛤️', name: 'Kilometres driven by train', unit: 'km', tiers: [[10, 40], [50, 120], [200, 300]] },
];

// daily challenge pool: counter kind, target, words, coins
const DAILY_POOL = [
  { kind: 'km', n: 3, text: 'Drive trains for 3 km', coins: 40 },
  { kind: 'station', n: 5, text: 'Stop a train at 5 stations', coins: 40 },
  { kind: 'jobs', n: 1, text: 'Deliver a freight job', coins: 40 },
  { kind: 'work', n: 40, text: 'Earn 40 coins working an airport shift', coins: 50 },
  { kind: 'kart', n: 1, text: 'Finish a kart race', coins: 40 },
  { kind: 'cab', n: 1, text: 'Ride a Cybercab in Austin', coins: 30 },
  { kind: 'fare', n: 2, text: 'Drive 2 taxi fares', coins: 50 },
  { kind: 'photo', n: 2, text: 'Take 2 photo hunt pictures', coins: 40 },
  { kind: 'mission', n: 2, text: 'Finish 2 missions', coins: 60 },
  { kind: 'sim', n: 1, text: 'Play the F1 Sim or Pit Stop Sim at TX Speedway', coins: 30 },
  { kind: 'flight', n: 1, text: 'Fly somewhere', coins: 40 },
  { kind: 'ontime', n: 1, text: 'Finish a timetable run on time', coins: 50 },
];
const DAILY_BONUS = 50;

export const KINDS = {
  timetable: { icon: '🚆', name: 'Timetable run', color: 0x30d158, blurb: 'Get any train to the station before the clock runs out. Drive it or ride it.' },
  delivery: { icon: '📦', name: 'Delivery run', color: 0xff9f0a, blurb: 'Haul a load for a dispatcher to another town by train. +20 mission bonus.' },
  race: { icon: '🏁', name: 'Race day', color: 0xff375f, blurb: 'Finish in the top 3 of a kart race (press R in the kart). 1st 60, 2nd 40, 3rd 25.' },
  fare: { icon: '🚕', name: 'Taxi shift', color: 0xffd60a, blurb: 'Drive a car, pick up 3 passengers and drop them off. Quick drops earn tips.' },
  photo: { icon: '📸', name: 'Photo hunt', color: 0x64d2ff, blurb: 'Visit 3 famous places and press E to take a picture. 20 each, +40 for all 3.' },
  agent: { icon: '🕶️', name: 'Secret agent', color: 0xbf5af2, blurb: 'Pick a level, gear up with gadgets and stop the bad guys.' },
};

// places the photo hunt likes (matched against the G teleport list); anything else on the list can still come up
const PHOTO_LIKE = /cota|circuit|mansion|legoland|four seasons|galveston|durango|silverton|aspen|telluride|cookie|statue|empire|times square|central park|brooklyn|lamy|space|vegas|hangar|airfield|six flags|golf|alamo|capitol|crayola|candy|lego|ski|beach|wimberley|bandera|houston|austin/i;
const RACES = [
  { id: 'cota', name: 'TX Speedway Karting', place: 'TX Speedway Karting' },
  { id: 'nb', name: 'New Braunfels Speedway', place: 'New Braunfels Speedway' },
];

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function dayKey(d = new Date()) { return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function fmtClock(sec) { const s = Math.max(0, Math.ceil(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function fmtDist(m) { return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`; }

// env: { toast, addCoins, unlockTrain(id, name) → bool (newly), heightAt, stations: [{name,x,z}], roadTables,
//        playerXZ() → {x,z}, yaw(), trainXZ() → {x,z}|null (the train you drive or ride), carState() → {x,z,v,yaw}|null,
//        startCar() → bool, offerFreight() → job|null, freightJob() → job|null, places() → Map(name → {x,z}),
//        teleport(name), now() → seconds }
export function buildMissions(scene, env) {
  // ---- save ----
  let S = { n: 0, counts: {}, tiersPaid: {}, day: '', daily: null, dailyAllPaid: false, active: null, history: [], earned: 0 };
  try { Object.assign(S, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { /* fresh */ }
  if (!S.counts) S.counts = {};
  if (!S.tiersPaid) S.tiersPaid = {};
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* this visit only */ } };
  let agent = null;                     // registerAgent(def); without one, the Secret Agent job's own hook (agentDef)
  // the Secret Agent job (its own thread/file) shows itself as window.TCNM.agentJob: status() → [{ level, code, place, gadget,
  // reward, train, open, done, stars, active }], start(level), abort(); it fires window event 'tcnm:agent' with
  // { level, stars, coins, train } when a level is won. That event counts as a finished mission here.
  function agentDef() {
    if (agent) return agent;
    const J = typeof window !== 'undefined' && window.TCNM && window.TCNM.agentJob;
    if (!J || typeof J.status !== 'function') return null;
    let st = [];
    try { st = J.status() || []; } catch (e) { st = []; }
    return {
      title: 'Secret agent', fromJob: true,
      blurb: 'Pick a level, pick up the gadgets and stop the bad guys. Every level pays coins, and some win a special train.',
      levels: st.map((l) => ({ id: l.level, open: l.open !== false, done: !!l.done, stars: l.stars || 0,
        name: `${l.done ? '⭐'.repeat(l.stars || 1) : l.open !== false ? '▶️' : '🔒'} Level ${l.level}${l.code ? ': ' + l.code : ''}`,
        desc: [l.place, l.gadget && `gadget: ${l.gadget}`, l.reward && `${l.reward}🪙`, l.train && '+ a special train'].filter(Boolean).join(' · ') })),
      start: typeof J.start === 'function' ? (lv) => J.start(lv, { travel: true }) : null,   // (travel: takes you to the Gadget Lab or the mission site)
      abort: typeof J.abort === 'function' ? () => J.abort() : null,
    };
  }
  if (typeof window !== 'undefined') window.addEventListener('tcnm:agent', () => { if (!agent) note('agent', 1); });
  let listeners = [];                   // repaint the phone when something changes
  const changed = () => { for (const f of listeners) try { f(); } catch (e) { /* phone closed */ } };

  // ---- daily challenges ----
  function rollDaily(force) {
    const k = dayKey();
    if (!force && S.day === k && S.daily) return;
    const R = mulberry32(hashStr('daily:' + k));
    const pool = DAILY_POOL.slice(), pick = [];
    while (pick.length < 3 && pool.length) pick.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
    S.day = k; S.dailyAllPaid = false;
    S.daily = pick.map((p) => ({ kind: p.kind, n: p.n, text: p.text, coins: p.coins, have: 0, paid: false }));
    save();
  }
  rollDaily();

  function pay(n, why) { if (n > 0) { env.addCoins(n); S.earned = (S.earned || 0) + n; } if (why) env.toast(why, 6000); }

  function bumpGoal(id, amount) {
    const g = GOALS.find((x) => x.id === id);
    if (!g) return;
    const before = S.counts[id] || 0, now = before + amount;
    S.counts[id] = now;
    const paid = S.tiersPaid[id] || 0;
    for (let t = paid; t < g.tiers.length; t++) {
      const [target, coins, train] = g.tiers[t];
      if (now < target) break;
      S.tiersPaid[id] = t + 1;
      let msg = `🏅 GOAL: ${g.name} ${target}! +${coins}🪙`;
      if (train && env.unlockTrain(train, MISSION_TRAINS[train])) msg += ` · 🚂 You won the ${MISSION_TRAINS[train]}! It is in your trains now.`;
      pay(coins, msg);
    }
  }
  function bumpDaily(kind, amount) {
    rollDaily();
    let any = false;
    for (const d of S.daily) {
      if (d.kind !== kind || d.paid) continue;
      d.have = Math.min(d.n, d.have + amount); any = true;
      if (d.have >= d.n) { d.paid = true; pay(d.coins, `📅 Daily challenge done: ${d.text}! +${d.coins}🪙`); }
    }
    if (any && !S.dailyAllPaid && S.daily.every((d) => d.paid)) {
      S.dailyAllPaid = true;
      pay(DAILY_BONUS, `🌟 All three daily challenges done! +${DAILY_BONUS}🪙 bonus`);
      bumpGoal('dailyall', 1);
    }
  }

  // ---- the counter every part of the game feeds ----
  // kinds: km (metres → km), station, jobs, work (coins), kart (info.pos), cab, sim, flight, fare, photo, ontime,
  //        mission, agent, spy
  let kmCarry = 0;
  function note(kind, amount = 1, info = {}) {
    if (kind === 'km') {                 // amount in metres; count whole tenths of a km
      kmCarry += amount;
      if (kmCarry < 100) return;
      const k = Math.floor(kmCarry / 100) / 10; kmCarry -= k * 1000;
      bumpDaily('km', k); bumpGoal('km', k);
      maybeSave(); return;
    }
    if (kind === 'kart') {
      bumpDaily('kart', 1);
      if (info.pos === 1) bumpGoal('kartwin', 1);
      const A = S.active;
      if (A && A.kind === 'race' && (!A.venue || A.venue === info.venue)) {
        if (info.pos >= 1 && info.pos <= 3) finish([60, 40, 25][info.pos - 1], `🏁 Race day: you came ${['1st', '2nd', '3rd'][info.pos - 1]}!`);
        else env.toast('🏁 Not in the top 3 this time. Press R in the kart to race again!', 5000);
      }
    } else if (kind === 'jobs') {
      bumpDaily('jobs', 1); bumpGoal('jobs', 1);
      if (S.active && S.active.kind === 'delivery') finish(20, '📦 Delivery run done!');
    } else if (kind === 'agent' || kind === 'spy') {
      if (kind === 'agent' || !(S.active && S.active.kind === 'agent')) completeCount();
      if (S.active && S.active.kind === 'agent') { S.active = null; save(); changed(); setBeacon(null); }
    } else {
      bumpDaily(kind, amount);
      if (kind === 'ontime') bumpGoal('ontime', amount);
      if (kind === 'fare') bumpGoal('fare', amount);
      if (kind === 'photohunt') bumpGoal('photohunt', amount);
    }
    save(); changed();
  }
  let saveT = 0;
  function maybeSave() { const t = env.now(); if (t - saveT > 10) { saveT = t; save(); } }

  function completeCount() {
    S.n = (S.n || 0) + 1;
    bumpDaily('mission', 1);
    bumpGoal('mission', 1);
  }
  function finish(coins, why) {
    const A = S.active;
    if (!A) return;
    S.history.unshift({ kind: A.kind, title: A.title, coins, day: dayKey() });
    S.history.length = Math.min(S.history.length, 12);
    S.active = null;
    setBeacon(null); hidePassenger();
    pay(coins, `${why} +${coins}🪙`);
    completeCount();
    save(); changed();
  }

  // ---- the beacon: a tall light over the target, seen from far away ----
  const beacon = new THREE.Group();
  {
    const mat = new THREE.MeshBasicMaterial({ color: 0x30d158, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 140, 20, 1, true), mat);
    col.position.y = 70;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5, 0.35, 8, 40), mat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.6;
    beacon.add(col, ring);
    beacon.userData = { mat, ring };
    beacon.visible = false;
    beacon.__noCull = true;
    scene.add(beacon);
  }
  function setBeacon(t, color) {
    if (!t) { beacon.visible = false; return; }
    beacon.visible = true;
    beacon.position.set(t.x, (env.heightAt ? env.heightAt(t.x, t.z) : 0), t.z);
    if (color != null) beacon.userData.mat.color.setHex(color);
  }

  // ---- the waiting passenger for the taxi shift ----
  let pax = null;
  function showPassenger(p, seed) {
    if (!pax) {
      pax = makeRig();
      scene.add(pax.root);
    }
    const R = mulberry32(seed);
    const SH = [0xd93a3a, 0x2f6fd8, 0x2a9d5c, 0xf2c12e, 0x8e44ad, 0xff8c1a, 0xe8e8e8];
    dressRig(pax, { shirt: SH[Math.floor(R() * SH.length)], pants: [0x2b2f38, 0x3b4a6b, 0x6b5a48][Math.floor(R() * 3)],
      skin: [0xf1c7a1, 0xd6a27a, 0xa8714a, 0x6e4a2e][Math.floor(R() * 4)], hair: [0x3a2a1c, 0x1a1a1e, 0xc9a05a][Math.floor(R() * 3)],
      hatStyle: R() < 0.3 ? 'cap' : 'none', hatColor: SH[Math.floor(R() * SH.length)] });
    settleHuman(pax, 1);
    pax.armR.rotation.z = -2.6;          // waving for the cab
    pax.root.position.set(p.x, (env.heightAt ? env.heightAt(p.x, p.z) : 0), p.z);
    pax.root.rotation.y = p.face || 0;
    pax.root.visible = true;
  }
  function hidePassenger() { if (pax) pax.root.visible = false; }

  // ---- making the missions ----
  function seedOf(kind) { return hashStr(`${kind}:${S.n || 0}:${dayKey()}`); }

  function planTimetable() {
    const p = env.trainXZ() || env.playerXZ();
    const R = mulberry32(seedOf('tt'));
    let cand = env.stations.filter((s) => { const d = Math.hypot(s.x - p.x, s.z - p.z); return d > 900 && d < 6000; });
    if (!cand.length) cand = env.stations.filter((s) => Math.hypot(s.x - p.x, s.z - p.z) > 300);
    if (!cand.length) return null;
    cand.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    const st = cand[Math.floor(R() * Math.min(4, cand.length))];
    const d = Math.hypot(st.x - p.x, st.z - p.z);
    const limit = Math.round(150 + d / 11);              // about 40 km/h along a line that is longer than the straight line
    const pay = Math.round(30 + d / 60);
    return { kind: 'timetable', title: `Timetable run to ${st.name}`, to: { x: st.x, z: st.z, name: st.name }, limit, left: limit, pay, bonus: Math.round(pay * 0.6) };
  }
  function planFare(n) {
    const c = env.carState();
    if (!c || !env.roadTables) return null;
    let best = null, bd = Infinity;
    for (const t of env.roadTables) { const r = t.nearest(c.x, c.z, 240); if (r && r.d < bd) { bd = r.d; best = { r, t }; } }
    if (!best) return null;
    const { r, t } = best, v = new THREE.Vector3(), tan = new THREE.Vector3();
    t.tanAt(r.s, tan);
    const dir = (Math.sin(c.yaw) * tan.x + Math.cos(c.yaw) * tan.z) >= 0 ? 1 : -1;
    const R = mulberry32(seedOf('fare') + n * 7919);
    const wrap = (s) => ((s % t.L) + t.L) % t.L;
    const at = (s) => { t.posAt(wrap(s), v); t.tanAt(wrap(s), tan); return { x: v.x + tan.z * 4.8 * dir, z: v.z - tan.x * 4.8 * dir, face: Math.atan2(-tan.z * dir, tan.x * dir) }; };
    const sPick = r.s + dir * (140 + R() * 160);
    const ride = Math.min(t.L * 0.45, 600 + R() * 1000);
    const sDrop = sPick + dir * ride;
    return { pick: at(sPick), drop: at(sDrop), ride, seed: Math.floor(R() * 1e9) };
  }
  function planPhoto() {
    const all = env.places ? [...env.places().entries()] : [];
    let liked = all.filter(([name]) => PHOTO_LIKE.test(name));
    if (liked.length < 3) liked = all;
    if (liked.length < 3) return null;
    const R = mulberry32(seedOf('photo'));
    const spots = [];
    const pool = liked.slice();
    while (spots.length < 3 && pool.length) {
      const [name, p] = pool.splice(Math.floor(R() * pool.length), 1)[0];
      if (spots.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 200)) continue;
      spots.push({ name, x: p.x, z: p.z, got: false });
    }
    if (spots.length < 3) return null;
    return { kind: 'photo', title: 'Photo hunt', spots, got: 0 };
  }

  function start(kind, opt = {}) {
    if (S.active) { env.toast(`🎯 Finish or quit "${S.active.title}" first.`, 4000); return false; }
    let A = null;
    if (kind === 'timetable') {
      A = planTimetable();
      if (!A) { env.toast('No station is in reach from here. Try near a railway line.', 4500); return false; }
      env.toast(`🚆 Timetable run: get a train to ${A.to.name} within ${fmtClock(A.limit)}. Drive one or ride one. On time: +${A.bonus} bonus!`, 8000);
    } else if (kind === 'delivery') {
      const job = env.freightJob() || env.offerFreight();
      if (!job) { env.toast('No freight jobs right now. Try again in a bit.', 4000); return false; }
      A = { kind: 'delivery', title: `Delivery: ${job.cargo} to ${job.toName}`, to: { x: job.toX, z: job.toZ, name: job.toName } };
      env.toast(`📦 Delivery run: take ${job.cargo} to ${job.toName} by train. ${job.reward}🪙 + 20 mission bonus.`, 8000);
    } else if (kind === 'race') {
      const race = RACES.find((r) => r.id === opt.venue) || RACES[0];
      A = { kind: 'race', title: `Race day at ${race.name}`, venue: race.id, place: race.place };
      env.toast(`🏁 Race day at ${race.name}: get in a kart, press R to race, finish in the top 3!`, 8000);
    } else if (kind === 'fare') {
      if (!env.carState() && !env.startCar()) { env.toast('🚕 Walk to a road first, then start the taxi shift.', 4500); return false; }
      A = { kind: 'fare', title: 'Taxi shift', fares: 0, of: 3, step: 'pick', plan: null, total: 0 };
      env.toast('🚕 Taxi shift! Follow the light to your first passenger. Stop next to them to pick them up.', 7000);
    } else if (kind === 'photo') {
      A = planPhoto();
      if (!A) { env.toast('The photo hunt could not find places. Try again later.', 4000); return false; }
      env.toast(`📸 Photo hunt: ${A.spots.map((s) => s.name).join(', ')}. Use G or the Maps app to travel. Press E near each one.`, 9000);
    } else if (kind === 'agent') {
      const ag = agentDef();
      if (!ag) { env.toast('🕶️ The secret agent job is coming soon!', 4000); return false; }
      const lv = (ag.levels || []).find((l) => l.id === opt.level);
      if (lv && lv.open === false) { env.toast('🔒 Finish the level before it first, agent.', 4000); return false; }
      if (!ag.start) { env.toast('🕶️ Head to the agency to start this level.', 4500); return false; }
      A = { kind: 'agent', title: `${ag.title || 'Secret agent'}${opt.level != null ? ', level ' + opt.level : ''}`, level: opt.level };
      S.active = A; save(); changed();
      try { ag.start(opt.level); } catch (e) { S.active = null; save(); changed(); env.toast('🕶️ The secret agent job could not start.', 4000); return false; }
      return true;
    } else return false;
    A.started = env.now();
    S.active = A; save(); changed();
    refreshTarget();
    return true;
  }
  function quit() {
    if (!S.active) return;
    const A = S.active;
    const ag = agentDef();
    if (A.kind === 'agent' && ag && ag.abort) try { ag.abort(); } catch (e) { /* its own */ }
    S.active = null; setBeacon(null); hidePassenger(); save(); changed();
    env.toast(`🎯 Mission stopped: ${A.title}.`, 3500);
  }

  function target() {
    const A = S.active;
    if (!A) return null;
    if (A.kind === 'timetable' || A.kind === 'delivery') return A.to;
    if (A.kind === 'fare' && A.plan) return A.step === 'pick' ? A.plan.pick : A.plan.drop;
    if (A.kind === 'photo') { const p = env.playerXZ(); let b = null, bd = Infinity; for (const s of A.spots) if (!s.got) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; b = s; } } return b; }
    return null;
  }
  function refreshTarget() {
    const A = S.active, t = target();
    setBeacon(t, A ? KINDS[A.kind].color : null);
    if (A && A.kind === 'fare' && A.plan && A.step === 'pick') showPassenger(A.plan.pick, A.plan.seed); else hidePassenger();
  }

  // ---- the banner ----
  let el = null;
  function banner(html) {
    if (!el) {
      el = document.createElement('div');
      el.id = 'mb-banner';
      el.style.cssText = 'position:fixed;top:96px;left:50%;transform:translateX(-50%);z-index:31;padding:7px 14px;border-radius:12px;background:rgba(14,18,32,.86);border:1px solid rgba(255,214,10,.5);color:#fff;font:600 14px sans-serif;text-align:center;pointer-events:none;max-width:92vw;display:none;';
      document.body.appendChild(el);
    }
    if (!html) { el.style.display = 'none'; return; }
    if (el.__h !== html) { el.innerHTML = html; el.__h = html; }
    el.style.display = 'block';
  }

  // ---- every frame ----
  let bannerT = 0, lastActiveAt = 0;
  function update(dt) {
    const A = S.active;
    if (beacon.visible) beacon.userData.ring.rotation.z += dt * 0.8;
    if (!A) { banner(null); return; }
    if (A.kind === 'agent') { banner(null); return; }        // the agent job draws its own screen
    const p = env.playerXZ();

    if (A.kind === 'timetable') {
      A.left -= dt;
      const tp = env.trainXZ();
      if (tp && Math.hypot(tp.x - A.to.x, tp.z - A.to.z) < 45) {
        const onTime = A.left >= 0;
        if (onTime) note('ontime', 1);
        finish(A.pay + (onTime ? A.bonus : 0), onTime ? `🚆 ON TIME at ${A.to.name}! (${fmtClock(A.left)} to spare)` : `🚆 Arrived at ${A.to.name}, a bit late.`);
        return;
      }
    } else if (A.kind === 'delivery') {
      const job = env.freightJob();
      if (!job && env.now() - A.started > 2) { S.active = null; setBeacon(null); save(); changed(); return; }   // (job dropped elsewhere)
    } else if (A.kind === 'fare') {
      const c = env.carState();
      if (!A.plan) { A.plan = planFare(A.fares); refreshTarget(); if (!A.plan) { banner('🚕 Get in a car on a road to start your taxi shift'); return; } A.legT = 0; }
      A.legT = (A.legT || 0) + dt;
      const t = A.step === 'pick' ? A.plan.pick : A.plan.drop;
      if (c && Math.hypot(c.x - t.x, c.z - t.z) < 11 && Math.abs(c.v) < 4.5) {
        if (A.step === 'pick') {
          A.step = 'drop'; A.legT = 0; refreshTarget();
          env.toast(`🚕 Passenger in! Take them ${fmtDist(A.plan.ride)} down the road. Follow the light.`, 5000);
        } else {
          const fare = Math.round(12 + A.plan.ride / 45), quick = A.legT < 40 + A.plan.ride / 9, tip = quick ? 10 : 0;
          A.fares++; A.total += fare + tip; note('fare', 1);
          if (S.active !== A) return;
          if (A.fares >= A.of) { finish(A.total, `🚕 Taxi shift done: ${A.fares} fares!`); return; }
          env.addCoins(fare + tip); A.total -= fare + tip; S.earned = (S.earned || 0) + fare + tip;
          env.toast(`🚕 Fare paid: ${fare}🪙${tip ? ` + ${tip}🪙 tip for a quick ride` : ''}. Next passenger is waiting!`, 5000);
          A.step = 'pick'; A.plan = planFare(A.fares); A.legT = 0; refreshTarget(); save(); changed();
        }
      }
    }

    // banner text (a few times a second)
    bannerT -= dt;
    if (bannerT > 0) return;
    bannerT = 0.25;
    const t = target();
    const arrow = t ? trackerArrow(p.x, p.z, env.yaw(), t.x, t.z) : '';
    const dist = t ? fmtDist(Math.hypot(t.x - p.x, t.z - p.z)) : '';
    const K = KINDS[A.kind];
    let h = `${K.icon} <b>${A.title}</b>`;
    if (A.kind === 'timetable') h += ` &nbsp;<span style="color:${A.left < 30 ? '#ff6b5e' : '#ffd98a'}">⏱ ${A.left >= 0 ? fmtClock(A.left) : 'late'}</span>`;
    if (A.kind === 'fare') h += ` &nbsp;${A.step === 'pick' ? 'pick up' : 'drop off'} · fare ${A.fares + 1} of ${A.of}${env.carState() ? '' : ' · <span style="color:#ff6b5e">get in a car</span>'}`;
    if (A.kind === 'photo') h += ` &nbsp;${A.got}/3 · next: ${t ? t.name : ''}`;
    if (A.kind === 'race') h += ` &nbsp;top 3 at ${A.place} (R in the kart)`;
    if (t) h += ` &nbsp;<span style="font-size:18px">${arrow}</span> ${dist}`;
    banner(h);
    lastActiveAt = env.now();
  }

  // ---- E near a photo spot ----
  function scan(px, pz, bestD) {
    const A = S.active;
    if (!A || A.kind !== 'photo') return null;
    for (const s of A.spots) {
      if (s.got) continue;
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d < 35 && d < Math.max(bestD, 6)) {
        return { d: Math.min(d, bestD - 0.01), label: `📸 Press E — take a photo of ${s.name} (photo hunt)`, go: () => snap(s) };
      }
    }
    return null;
  }
  function snap(s) {
    const A = S.active;
    if (!A || s.got) return;
    s.got = true; A.got++;
    flash();
    note('photo', 1);
    if (S.active !== A) return;
    if (A.got >= 3) { note('photohunt', 1); finish(60 + 40, '📸 Photo hunt complete: all 3 places!'); return; }
    env.addCoins(20); S.earned = (S.earned || 0) + 20;
    env.toast(`📸 Snap! ${s.name} is in your album. +20🪙 · ${3 - A.got} to go`, 5000);
    refreshTarget(); save(); changed();
  }
  function flash() {
    const f = document.createElement('div');
    f.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:.85;z-index:40;pointer-events:none;transition:opacity .45s;';
    document.body.appendChild(f);
    requestAnimationFrame(() => { f.style.opacity = '0'; });
    setTimeout(() => f.remove(), 600);
  }

  // a mission running when the game was closed: keep the races, photo hunts and deliveries; timetables and taxi
  // shifts depend on where the train or car was, so they are cleared
  if (S.active && (S.active.kind === 'timetable' || S.active.kind === 'fare' || S.active.kind === 'agent')) S.active = null;
  if (S.active) { S.active.started = 0; setTimeout(refreshTarget, 0); }

  const api = {
    note, update, scan, start, quit, target,
    get active() { return S.active; },
    get daily() { rollDaily(); return S.daily; },
    get dailyAllPaid() { return S.dailyAllPaid; },
    get counts() { return S.counts; },
    get tiersPaid() { return S.tiersPaid; },
    get history() { return S.history; },
    get done() { return S.n || 0; },
    get earned() { return S.earned || 0; },
    get agent() { return agentDef(); },
    races: RACES,
    goals: GOALS, kinds: KINDS, trains: MISSION_TRAINS,
    teleport: (name) => env.teleport && env.teleport(name),
    // the secret agent job registers itself here: { title, blurb, levels: [{ id, name, desc }], start(levelId), abort() }
    // and calls note('agent') when an operation is won
    registerAgent(def) { agent = def; changed(); },
    onChange(f) { listeners.push(f); return () => { listeners = listeners.filter((x) => x !== f); }; },
    _test: { S: () => S, rollDaily, planFare, planTimetable, planPhoto, snap, beacon, dayKey },
  };
  return api;
}
