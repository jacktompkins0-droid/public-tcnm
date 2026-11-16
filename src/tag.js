// tag.js — 🏃 the game of tag: ring, marker, on-screen panel, menu, the bot's body, and the
// multiplayer hand-off. The rules are in tagrules.js, the bot's brain in tagbot.js and its map
// in tagnav.js (all pure and tested by `node dev/tag-test.mjs`). The plan and what was tested: docs/tag-mode.md.
//
// main.js only wires it in:
//   const tagGame = createTagGame({ scene, camera, player, getMode, toast, remotes, isMP, me, warm })
//   tagGame.onKeyDown(e) -> true if tag used (or blocked) the key
//   tagGame.frozen()     -> true while you must stand still (you have just been tagged)
//   tagGame.update(dt)   -> once a frame, after the player has walked
import * as THREE from 'three';
import { Player, PLAYER_SCALE, DEFAULT_LOOK } from './player.js';
import { groundHeightAt, resolveBlockers, meshHeightAt, BLOCKERS } from './world.js';
import { serverNow, watchTag, tagTransaction, patchTag } from './multiplayer.js';
import {
  TAG, newRound, isOver, timeLeft, timeAsIt, canTag, applyTag, clampToArena, inArena, isPlaying,
  isFrozen, pickSuccessor, applyHandover, standings, joinScore, fmtClock,
} from './tagrules.js';
import { createBotBrain, BOT_LEVELS } from './tagbot.js';
import { createNav } from './tagnav.js';

// keys that would move you across the map, put you in a vehicle, or change your speed
const LOCKED_KEYS = {
  KeyG: 'teleporting', KeyZ: 'taxis', KeyY: 'the Liberty Bullet', KeyK: 'the Birthday Train', KeyR: 'the roadster',
  KeyH: 'calling a ride', KeyQ: 'the time warp', KeyE: 'rides and doors',
  BracketLeft: 'resizing', BracketRight: 'resizing', Minus: 'resizing', Equal: 'resizing',
};
const BOT_ID = 'bot';
const BOT_THINK = 0.05;   // the bot decides 20 times a second

const CSS = `
#tag-hud, .tag-label, #tag-menu { font-family: "Segoe UI", Verdana, sans-serif; }
#tag-hud { position: fixed; top: 58px; left: 50%; transform: translateX(-50%); z-index: 9; display: none;
  background: rgba(14, 24, 44, 0.86); color: #fff; border-radius: 14px; padding: 8px 16px 9px; text-align: center;
  font-weight: 800; border-bottom: 3px solid #ff5a2a; pointer-events: none; min-width: 210px; max-width: 92vw; }
#tag-hud .tag-top { font-size: 15px; letter-spacing: 0.4px; }
#tag-hud .tag-top b { color: #ffd166; font-variant-numeric: tabular-nums; }
#tag-hud .tag-who { font-size: 17px; margin-top: 2px; }
#tag-hud.it .tag-who { color: #ff7a4d; }
#tag-hud .tag-score { font-size: 12.5px; font-weight: 700; opacity: 0.9; margin-top: 3px; font-variant-numeric: tabular-nums; }
.tag-label { position: fixed; transform: translate(-50%, -100%); z-index: 8; display: none; pointer-events: none;
  background: rgba(14, 24, 44, 0.82); color: #fff; font-weight: 800; font-size: 13px; padding: 3px 10px;
  border-radius: 999px; border-bottom: 2px solid #ff5a2a; white-space: nowrap; }
#tag-menu { position: fixed; inset: 0; z-index: 40; display: none; align-items: center; justify-content: center;
  background: rgba(6, 10, 20, 0.45); }
#tag-menu .tag-card { background: rgba(14, 24, 44, 0.96); color: #fff; border-radius: 18px; padding: 18px 20px 16px;
  width: min(92vw, 380px); border-top: 4px solid #ff5a2a; box-shadow: 0 12px 40px rgba(0,0,0,0.5); }
#tag-menu h3 { margin: 0 0 4px; font-size: 21px; }
#tag-menu p { margin: 4px 0 12px; font-size: 13.5px; line-height: 1.4; opacity: 0.9; }
#tag-menu .tag-row { display: flex; gap: 8px; margin-bottom: 10px; }
#tag-menu button { flex: 1; font: inherit; font-weight: 800; font-size: 15px; color: #fff; cursor: pointer;
  background: rgba(255,255,255,0.1); border: 2px solid rgba(255,255,255,0.18); border-radius: 12px; padding: 11px 6px;
  touch-action: manipulation; }
#tag-menu button.on { background: #ff5a2a; border-color: #ff5a2a; }
#tag-menu button.go { background: #2f9e5a; border-color: #2f9e5a; font-size: 17px; }
#tag-menu button.stop { background: #b33927; border-color: #b33927; }
#tag-menu small { display: block; font-size: 12px; opacity: 0.75; margin: -4px 0 10px; }
`;

export function createTagGame(d) {
  const { scene, camera, player, getMode, toast } = d;
  const MP = !!d.isMP;
  const ME = MP ? d.me.id : 'you';
  const myName = MP ? (d.me.name || 'You') : 'You';

  let S = null;              // the round (see tagrules.js)
  let inRound = false;       // am I playing in it?
  let seenId = null;         // the round id we have already reacted to (joined or been invited)
  let endedId = null;        // the round id we have already shown the result for
  let lastSeq = -1;
  let soloClock = 0;         // single-player time, ms, advanced by the game's own time step
  let savedScale = null;
  let pendingWrite = false;
  let itGoneSince = 0;       // when we first saw the tagger missing (real time, ms)
  const names = new Map();   // every name seen this session, so a player who left still has one on the table
  let lockToastAt = 0;
  let resultUntil = 0, resultHtml = '';
  let netRefused = false;
  let level = 'easy', botFirst = true;

  // --- things in the world (made the first time they are needed) ---------------------
  let live = false, ring = null, marker = null, pointer = null, bot = null, botBrain = null, botLabel = null, botOut = { dx: 0, dz: 0, jump: false }, botThinkT = 0;
  let hud = null, hudTop, hudWho, hudScore, menu = null, hudText = '';
  const _p = new THREE.Vector3(), _probe = { x: 0, y: 0, z: 0 };

  const now = () => (MP ? serverNow() : soloClock);

  function ensureDom() {
    if (hud) return;
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    hud = document.createElement('div');
    hud.id = 'tag-hud';
    hud.innerHTML = '<div class="tag-top"></div><div class="tag-who"></div><div class="tag-score"></div>';
    document.body.appendChild(hud);
    hudTop = hud.children[0]; hudWho = hud.children[1]; hudScore = hud.children[2];
    botLabel = document.createElement('div');
    botLabel.className = 'tag-label';
    document.body.appendChild(botLabel);
    menu = document.createElement('div');
    menu.id = 'tag-menu';
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) { if (e.target === menu) closeMenu(); return; }
      const act = b.dataset.act;
      if (act === 'level') { level = b.dataset.v; renderMenu(); }
      else if (act === 'first') { botFirst = b.dataset.v === 'bot'; renderMenu(); }
      else if (act === 'start') { closeMenu(); start(); }
      else if (act === 'stop') { closeMenu(); stop(); }
      else if (act === 'join') { closeMenu(); joinFromAfar(); }
      else closeMenu();
    });
    document.body.appendChild(menu);
  }

  const menuOpen = () => !!menu && menu.style.display === 'flex';
  function closeMenu() { if (menu) menu.style.display = 'none'; }
  function openMenu() {
    ensureDom();
    renderMenu();
    menu.style.display = 'flex';
    if (document.exitPointerLock) document.exitPointerLock();
  }
  function renderMenu() {
    const live = S && !isOver(S, now());
    let h = '<div class="tag-card"><h3>🏃 Tag</h3>';
    if (live && inRound) {
      h += `<p>A round is on. ${fmtClock(timeLeft(S, now()))} left.</p>
        <div class="tag-row"><button class="stop" data-act="stop">Stop the round</button></div>`;
    } else if (live) {
      h += `<p>Your friends are playing tag. Join and, if you are far away, you are brought over to them.</p>
        <div class="tag-row"><button class="go" data-act="join">Join the round</button></div>`;
    } else if (MP) {
      h += `<p>Three minutes, anywhere on the map. Touch someone to make them "it". Least time as "it" wins.
        Everyone stays on foot: no teleporting and no rides.</p>
        <div class="tag-row"><button class="go" data-act="start">Start tag for the room</button></div>
        <small>Friends near you are in. Friends further away press T to join.</small>`;
    } else {
      h += `<p>Three minutes against a bot, anywhere on the map. Touch it to make it "it".
        Least time as "it" wins. You stay on foot: no teleporting and no rides.</p>
        <div class="tag-row">${Object.keys(BOT_LEVELS).map((k) => `<button data-act="level" data-v="${k}" class="${k === level ? 'on' : ''}">${BOT_LEVELS[k].label}</button>`).join('')}</div>
        <small>Who is "it" first?</small>
        <div class="tag-row"><button data-act="first" data-v="bot" class="${botFirst ? 'on' : ''}">The bot</button><button data-act="first" data-v="me" class="${botFirst ? '' : 'on'}">Me</button></div>
        <div class="tag-row"><button class="go" data-act="start">Start</button></div>`;
    }
    h += '<div class="tag-row"><button data-act="close">Close</button></div></div>';
    menu.innerHTML = h;
  }

  function buildRing(s) {
    dropRing();
    live = true;
    if (s.r > 0) {
    const N = 96, pos = new Float32Array((N + 1) * 2 * 3), idx = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, x = Math.cos(a) * s.r, z = Math.sin(a) * s.r;
      const y = meshHeightAt(s.cx + x, s.cz + z);
      pos.set([x, y + 0.06, z, x, y + 1.15, z], i * 6);
      if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: 0xff5a2a, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, fog: false,
    }));
    ring.position.set(s.cx, 0, s.cz);
    ring.__noCull = true;
    ring.renderOrder = 3;
    scene.add(ring);
    }
    if (!marker) {
      const g = new THREE.ConeGeometry(0.28, 0.62, 16);
      g.rotateX(Math.PI);                                       // point down at the tagger's head
      marker = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false }));
      marker.__noCull = true;
    }
    scene.add(marker);
    marker.visible = false;
    if (!pointer) {
      // a flat arrow on the ground in front of the hunter, pointing at whoever they are after
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        -0.16, 0, 0, 0.16, 0, 0, 0.16, 0, 0.75, -0.16, 0, 0, 0.16, 0, 0.75, -0.16, 0, 0.75,   // shaft
        -0.46, 0, 0.75, 0.46, 0, 0.75, 0, 0, 1.45,                                           // head
      ]), 3));
      g.computeBoundingSphere();
      pointer = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffd21a, side: THREE.DoubleSide, fog: false, depthTest: false, transparent: true, opacity: 0.92 }));
      pointer.__noCull = true;
      pointer.renderOrder = 4;
    }
    scene.add(pointer);
    pointer.visible = false;
  }
  function dropRing() {
    live = false;
    if (ring) { scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); ring = null; }
    if (marker) scene.remove(marker);
    if (pointer) scene.remove(pointer);
  }

  // --- the bot's body: an ordinary Player, so it moves exactly as you do ---------------
  let nearWalls = null;       // the building blockers in and around the ring (picked out once per round)
  const botEnv = {
    // would a player standing here be pushed out by a wall? (the same test as resolveBlockers)
    blocked(x, z, y) {
      if (!nearWalls) {
        _probe.x = x; _probe.y = y; _probe.z = z;
        resolveBlockers(_probe);
        return Math.abs(_probe.x - x) + Math.abs(_probe.z - z) > 0.04;
      }
      for (let i = 0; i < nearWalls.length; i++) {
        const b = nearWalls[i];
        if (y > b.topY - 0.3 || y < b.botY - 2.2) continue;
        const dx = x - b.cx, dz = z - b.cz;
        const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
        if (b.halfW + 0.55 - Math.abs(lx) > 0 && b.halfL + 0.55 - Math.abs(lz) > 0) return true;
      }
      return false;
    },
    ground: (x, z, y) => groundHeightAt(x, z, y),
    nav: null,                // the bot's map of the ring (tagnav.js), drawn up when the round starts
  };
  // The bot's map covers NAV_R metres round it and is drawn again as it moves, so it works anywhere.
  const NAV_R = 40;
  let navAt = null;
  function surveyWalls(cx, cz) {
    nearWalls = BLOCKERS.filter((b) => Math.hypot(b.cx - cx, b.cz - cz) < NAV_R + b.halfW + b.halfL + 3);
  }
  // The map is only drawn when it is needed (the bot is chasing and there are buildings about):
  // drawing it takes a few hundredths of a second, and in open country feeling ahead is enough.
  function surveyAround(bp, pp, chase) {
    const dx = pp.x - bp.x, dz = pp.z - bp.z, dl = Math.hypot(dx, dz) || 1, k = Math.min(dl / 2, 14) / dl;
    navAt = { cx: bp.x + dx * k, cz: bp.z + dz * k, r: NAV_R, chase };      // centred a little toward you
    surveyWalls(navAt.cx, navAt.cz);
    botEnv.nav = chase && nearWalls.length ? createNav(navAt, botEnv, bp.x, bp.y, bp.z, 2) : null;
  }
  function placeBot(s) {
    if (!bot) {
      bot = new Player();
      bot.applyLook({ ...DEFAULT_LOOK, shirt: 0xff7a1a, pants: 0x1c2333, hatStyle: 'cap', hatColor: 0x16a34a });
    }
    bot.setScale(PLAYER_SCALE);
    // start about 18 m from you, on open, level ground inside the ring
    const pp = player.group.position;
    let bx = pp.x + 18, bz = pp.z, found = false;
    for (let k = 0; k < 24 && !found; k++) {
      const a = player.facing + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.26;
      const dist = k < 12 ? 18 : 11;
      const x = pp.x + Math.sin(a) * dist, z = pp.z + Math.cos(a) * dist;
      const g = groundHeightAt(x, z, pp.y);
      if (!inArena(s, x, z, 3) || botEnv.blocked(x, z, g) || Math.abs(g - pp.y) > 4) continue;
      bx = x; bz = z; found = true;
    }
    bot.group.position.set(bx, groundHeightAt(bx, bz, pp.y), bz);
    bot.vel.set(0, 0, 0);
    if (bot._hv) bot._hv.set(0, 0);
    bot.onGround = true;
    bot.facing = Math.atan2(pp.x - bx, pp.z - bz);
    bot.body.rotation.y = bot.facing;
    scene.add(bot.group);
    surveyAround(bot.group.position, pp, s.it === BOT_ID);
    botBrain = createBotBrain(level, botEnv, (Date.now() & 0x7fffffff) || 1);
    botOut = { dx: 0, dz: 0, jump: false };
    botThinkT = 0;
    botLabel.textContent = `🤖 Bot · ${BOT_LEVELS[level].label}`;
  }
  function dropBot() {
    if (bot) scene.remove(bot.group);
    if (botLabel) botLabel.style.display = 'none';
    botBrain = null;
    botEnv.nav = null;
    navAt = null;
    nearWalls = null;
  }

  // --- who is here ----------------------------------------------------------------------
  // everyone tag can see this frame: { id, name, pos, walking }
  const actors = [];
  function gatherActors() {
    actors.length = 0;
    actors.push({ id: ME, name: myName, pos: player.group.position, walking: getMode() === 'walk' });
    if (!MP) {
      if (bot && botBrain) actors.push({ id: BOT_ID, name: 'Bot', pos: bot.group.position, walking: true });
    } else {
      for (const [id, e] of d.remotes()) {
        actors.push({ id, name: e.name || 'Friend', pos: e.player.group.position, walking: (e.mode || 'walk') === 'walk' });
        names.set(id, e.name || 'Friend');
      }
    }
    return actors;
  }
  const actor = (id) => actors.find((a) => a.id === id) || null;
  const nameOf = (id) => (id === ME ? 'You' : (actor(id) || {}).name || names.get(id) || (id === BOT_ID ? 'Bot' : 'Someone'));

  // --- writing the round ------------------------------------------------------------------
  // change the round only if it is still the one (and the step) we are looking at
  function change(fn) {
    if (!MP) { const next = fn(S); if (next) S = next; return; }
    if (pendingWrite) return;
    pendingWrite = true;
    const id = S.id, seq = S.seq;
    tagTransaction((cur) => {
      if (!cur || cur.id !== id || (cur.seq | 0) !== (seq | 0)) return undefined;
      const next = fn(cur);
      return next || undefined;
    }).finally(() => { pendingWrite = false; });
  }

  function lockMe() {
    inRound = true;
    if (savedScale == null) savedScale = player.scale;
    player.setScale(PLAYER_SCALE);                    // run speed goes with size, so everyone is standard size
  }
  function unlockMe() {
    inRound = false;
    if (savedScale != null) { player.setScale(savedScale); savedScale = null; }
  }

  function start() {
    if (getMode() !== 'walk') { toast('🏃 Hop off first. Tag is played on foot.'); return; }
    if (S && !isOver(S, now())) return;
    const pp = player.group.position;
    ensureDom();
    if (!MP) {
      soloClock = 0;
      const s = newRound({ now: 0, cx: pp.x, cz: pp.z, players: [ME, BOT_ID], it: botFirst ? BOT_ID : ME, id: `solo${Date.now().toString(36)}` });
      surveyWalls(pp.x, pp.z);
      placeBot(s);
      adopt(s);
      lockMe();
      seenId = s.id;
      toast(botFirst ? '🏃 Tag! The bot is "it". Run!' : '🏃 Tag! You are "it". Catch the bot when the count ends.', 4500);
      return;
    }
    if (netRefused) { toast('🏃 The game server would not let tag start in this room. See docs/tag-mode.md.', 6000); return; }
    gatherActors();
    const ids = actors.filter((a) => a.walking && Math.hypot(a.pos.x - pp.x, a.pos.z - pp.z) <= TAG.NEAR).map((a) => a.id);
    const it = ids[(Math.random() * ids.length) | 0];
    const t = serverNow();
    const s = newRound({ now: t, cx: Math.round(pp.x * 10) / 10, cz: Math.round(pp.z * 10) / 10, players: ids, it, id: `r${t.toString(36)}${ME.slice(-3)}` });
    s.by = myName;
    seenId = s.id;
    lockMe();
    tagTransaction((cur) => (cur && cur.on && serverNow() < cur.endAt ? undefined : s)).then((okWrite) => {
      if (!okWrite && (!S || S.id !== s.id)) {
        unlockMe();
        toast('🏃 Tag could not start (the game server refused, or a round is already on).', 5000);
      }
    });
    if (ids.length < 2) toast('🏃 Tag is on, but nobody else is near you yet. Friends press T to join.', 6000);
  }

  function stop() {
    if (!S || isOver(S, now())) return;
    if (!MP) { S = { ...S, on: false, stopped: true }; return; }
    patchTag({ on: false, stopped: myName });
  }

  // someone outside the ring joins: the one jump tag allows, to just inside the ring
  function joinFromAfar() {
    if (!S || isOver(S, now()) || inRound) return;
    if (getMode() !== 'walk') { toast('🏃 Hop off first. Tag is played on foot.'); return; }
    const pp = player.group.position;
    // far from everyone who is playing: the one jump tag allows, to 20 m from a player (a runner if there is one)
    gatherActors();
    let to = null, nearAny = false;
    for (const a of actors) {
      if (a.id === ME || !isPlaying(S, a.id)) continue;
      if (Math.hypot(a.pos.x - pp.x, a.pos.z - pp.z) <= TAG.NEAR) nearAny = true;
      if (!to || (to.id === S.it && a.id !== S.it)) to = a;
    }
    if (!nearAny) {
      const tx = to ? to.pos.x : S.cx, tz = to ? to.pos.z : S.cz;
      let dx = pp.x - tx, dz = pp.z - tz;
      const dl = Math.hypot(dx, dz);
      if (dl < 1) { dx = 0; dz = 1; } else { dx /= dl; dz /= dl; }
      const x = tx + dx * 20, z = tz + dz * 20;
      if (d.warm) d.warm(x, z);
      player.spawn(x, z);
      player.vel.set(0, 0, 0);
      if (player._hv) player._hv.set(0, 0);
    }
    joinNow();
  }
  function joinNow() {
    lockMe();
    if (MP && !isPlaying(S, ME)) patchTag({ [`ms/${ME}`]: now() - S.startAt > 5000 ? joinScore(S, now()) : 0 });
    toast(`🏃 You are in! ${nameOf(S.it)} ${S.it === ME ? 'are' : 'is'} "it".`, 4000);
  }
  function leaveRound(why) {
    if (!inRound) return;
    unlockMe();
    if (!MP) { S = { ...S, on: false, stopped: true }; }
    else if (S && !isOver(S, now())) patchTag({ [`ms/${ME}`]: null });
    if (why) toast(why, 5000);
  }

  // a round appeared or changed (from the room, or our own in single-player)
  function adopt(s) {
    const fresh = !S || !s || S.id !== s.id;
    S = s;
    if (!s) return;
    if (fresh) {
      lastSeq = s.seq | 0;
      itGoneSince = 0;
      if (!isOver(s, now())) { ensureDom(); buildRing(s); }
    }
  }

  if (MP) {
    watchTag((rec) => adopt(rec && rec.id ? rec : null), () => { netRefused = true; });
  }

  // --- once a frame ---------------------------------------------------------------------------
  function update(dt) {
    if (!MP && S && S.on) soloClock += dt * 1000;
    if (!S) { if (hud && hud.style.display !== 'none' && performance.now() > resultUntil) hud.style.display = 'none'; return; }
    const t = now();
    gatherActors();

    if (isOver(S, t)) { finish(t); return; }

    // a round we have not reacted to yet: inside the ring on foot means you are in
    const pp = player.group.position;
    if (MP && seenId !== S.id) {
      seenId = S.id;
      if (getMode() === 'walk' && Math.hypot(pp.x - S.cx, pp.z - S.cz) <= TAG.NEAR) joinNow();
      else toast(`🏃 ${S.by || 'A friend'} started a game of tag. Press T to join.`, 7000);
    }

    // a tag happened (ours or anyone's): say so
    if ((S.seq | 0) !== lastSeq) {
      lastSeq = S.seq | 0;
      const l = S.last;
      if (l && (inRound || !MP)) {
        if (l.to === ME) toast(l.from ? `🏃 ${nameOf(l.from)} tagged you. You are "it"!` : '🏃 The tagger left. You are "it" now!', 3500);
        else if (l.from === ME) toast(`🏃 You tagged ${nameOf(l.to)}!`, 3000);
        else toast(`🏃 ${nameOf(l.to)} is "it" now.`, 3000);
      }
    }

    if (inRound) {
      // on foot, standard size, inside the ring. Anything else and you are out of the round.
      if (getMode() !== 'walk') { leaveRound('🏃 You got on a ride, so you are out of this round of tag.'); return; }
      if (player.scale !== PLAYER_SCALE) player.setScale(PLAYER_SCALE);
      const c = clampToArena(S, pp.x, pp.z);
      if (c.hit) {
        const far = Math.hypot(pp.x - c.x, pp.z - c.z) > 5;        // carried or jumped out: put back properly
        pp.x = c.x; pp.z = c.z;
        if (far) { pp.y = groundHeightAt(c.x, c.z); player.vel.set(0, 0, 0); if (player._hv) player._hv.set(0, 0); player.onGround = true; }
      }
      if (MP && !isPlaying(S, ME) && !pendingWrite) patchTag({ [`ms/${ME}`]: joinScore(S, t) });
    }

    // the bot walks (single-player)
    if (!MP && bot && botBrain) {
      const bp = bot.group.position;
      botThinkT -= dt;
      if (botThinkT <= 0) {
        const role = S.it === BOT_ID ? (isFrozen(S, BOT_ID, t) ? 'wait' : 'chase') : 'flee';
        const chase = role !== 'flee';
        if (!navAt || navAt.chase !== chase || Math.hypot(bp.x - navAt.cx, bp.z - navAt.cz) > NAV_R * 0.5) surveyAround(bp, pp, chase);
        botOut = botBrain.think(BOT_THINK - Math.min(0, botThinkT), bp, pp, role, S.r > 0 ? S : null);
        botThinkT = BOT_THINK;
      }
      bot.updateWalk(dt, botOut.dx, botOut.dz, botOut.jump, true);
      botOut.jump = false;
      const c = clampToArena(S, bp.x, bp.z);
      if (c.hit) { bp.x = c.x; bp.z = c.z; }
      bot.finishPose(dt);
    }

    // tags: each game decides for the taggers it runs (you; and the bot in single-player)
    const itA = actor(S.it);
    if (itA && (S.it === ME ? inRound : !MP)) {
      for (const a of actors) {
        if (a.id === S.it || !a.walking) continue;
        if (a.id === ME && !inRound) continue;
        if (canTag(S, t, S.it, a.id, itA.pos, a.pos)) {
          const from = S.it, to = a.id;
          change((cur) => applyTag(cur, now(), from, to));
          break;
        }
      }
    }

    // multiplayer: the tagger has gone (left the room or the round): the next player takes over
    if (MP && inRound) {
      const gone = !itA || !isPlaying(S, S.it);
      if (!gone) itGoneSince = 0;
      else if (!itGoneSince) itGoneSince = performance.now();
      else if (performance.now() - itGoneSince > TAG.LEAVE_MS) {
        const here = actors.map((a) => a.id);
        const next = pickSuccessor(S, here);
        if (next === ME) change((cur) => applyHandover(cur, now(), ME));
        itGoneSince = 0;
      }
    }

    draw(t, dt);
  }

  function draw(t, dt) {
    // the red arrow over whoever is "it"
    const itA = actor(S.it);
    if (marker) {
      marker.visible = !!itA && live;
      if (itA) marker.position.set(itA.pos.x, itA.pos.y + 2.55 + Math.sin(t / 220) * 0.09, itA.pos.z);
      marker.rotation.y += dt * 2.4;
      marker.scale.setScalar(S.it === ME ? 0.6 : 1);          // smaller over your own head: the camera sits right behind it
    }
    // the yellow arrow by the hunter's feet, pointing at the nearest player they are after
    if (pointer) {
      let prey = null, pd = Infinity;
      if (itA) {
        for (const a of actors) {
          if (a.id === S.it || !a.walking || !isPlaying(S, a.id) || (a.id === ME && !inRound)) continue;
          const dd = Math.hypot(a.pos.x - itA.pos.x, a.pos.z - itA.pos.z);
          if (dd < pd) { pd = dd; prey = a; }
        }
      }
      pointer.visible = !!prey && pd > 0.05;
      if (pointer.visible) {
        const dx = (prey.pos.x - itA.pos.x) / pd, dz = (prey.pos.z - itA.pos.z) / pd;
        const off = Math.min(1.0, pd * 0.3);                      // it starts a step in front of the hunter
        pointer.position.set(itA.pos.x + dx * off, itA.pos.y + 0.35, itA.pos.z + dz * off);
        pointer.rotation.y = Math.atan2(dx, dz);
        const sc = Math.min(1, Math.max(0.35, (pd - off) / 1.6));   // and shrinks rather than poke through them
        pointer.scale.set(1.3, 1, sc * 1.3);
      }
    }
    // the bot's name
    if (botLabel) {
      if (!MP && bot && botBrain) {
        _p.set(bot.group.position.x, bot.group.position.y + 2.05, bot.group.position.z).project(camera);
        if (_p.z < 1 && _p.z > -1) {
          botLabel.style.display = 'block';
          botLabel.style.left = ((_p.x + 1) / 2 * window.innerWidth) + 'px';
          botLabel.style.top = ((-_p.y + 1) / 2 * window.innerHeight) + 'px';
        } else botLabel.style.display = 'none';
      } else botLabel.style.display = 'none';
    }
    // the panel
    const left = fmtClock(timeLeft(S, t));
    let who, mine = false;
    if (S.it === ME && inRound) {
      mine = true;
      who = t < S.freezeUntil ? `You are IT! Go in ${Math.ceil((S.freezeUntil - t) / 1000)}…` : 'You are IT! Catch someone!';
    } else {
      who = `${nameOf(S.it)} is IT${t < S.freezeUntil ? ` (frozen ${Math.ceil((S.freezeUntil - t) / 1000)})` : ''}${inRound ? '. Run!' : ''}`;
    }
    const score = standings(S, t).map((r) => `${nameOf(r.id)} ${fmtClock(r.ms)}`).join('  ·  ');
    const text = `${left}|${who}|${score}|${mine}`;
    if (text !== hudText) {
      hudText = text;
      hudTop.innerHTML = `🏃 TAG &nbsp;<b>${left}</b>`;
      hudWho.textContent = who;
      hudScore.textContent = `time as "it":  ${score}`;
      hud.classList.toggle('it', mine);
    }
    if (hud.style.display !== 'block') hud.style.display = 'block';
  }

  // the round is over (time ran out or it was stopped): show the result once, tidy up
  function finish(t) {
    if (endedId !== S.id) {
      endedId = S.id;
      const wasIn = inRound || !MP;
      if (live && wasIn && hud) {
        const table = standings(S, t);
        const stoppedEarly = !S.on;
        const win = table[0];
        const head = stoppedEarly ? '🏃 Tag stopped' : (win && win.id === ME ? '🏆 You win!' : `🏆 ${nameOf(win ? win.id : '')} wins!`);
        hudText = '';
        hudTop.textContent = head;
        hudWho.textContent = stoppedEarly ? '' : 'Least time as "it"';
        hudScore.textContent = table.map((r, i) => `${i + 1}. ${nameOf(r.id)} ${fmtClock(r.ms)}`).join('   ');
        hud.classList.remove('it');
        hud.style.display = 'block';
        resultUntil = performance.now() + 9000;
        toast(stoppedEarly ? '🏃 The round of tag was stopped.' : `${head} Press T to play again.`, 6000);
      } else if (hud) hud.style.display = 'none';
      unlockMe();
      dropRing();
      dropBot();
      closeMenu();
    }
    if (hud && hud.style.display !== 'none' && performance.now() > resultUntil) hud.style.display = 'none';
  }

  // --- keys ---------------------------------------------------------------------------------------
  function onKeyDown(e) {
    const code = e.code;
    if (menuOpen()) {
      if (code === 'Escape' || code === 'KeyT') closeMenu();
      else if (code === 'Enter' || code === 'NumpadEnter') {
        const b = menu.querySelector('button.go, button.stop');
        if (b) b.click();
      }
      // walking keys still work behind the menu; everything else waits until it is closed
      return !(code.startsWith('Arrow') || code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' || code.startsWith('Shift') || code === 'Space');
    }
    if (code === 'KeyT' && getMode() === 'walk') { openMenu(); return true; }
    if (inRound && S && !isOver(S, now()) && LOCKED_KEYS[code]) {
      if (performance.now() - lockToastAt > 2500) {
        lockToastAt = performance.now();
        toast(`🏃 No ${LOCKED_KEYS[code]} during tag. Press T to stop the round.`, 2600);
      }
      return true;
    }
    return false;
  }

  return {
    update, onKeyDown, start, stop, openMenu, closeMenu,
    frozen: () => inRound && !!S && isFrozen(S, ME, now()),
    locked: () => inRound && !!S && !isOver(S, now()),
    // for tests and the console (TCNM.tag)
    get state() { return S; },
    get inRound() { return inRound; },
    get bot() { return bot; },
    get nav() { return botEnv.nav; },
    get pointer() { return pointer; },
    setLevel(l, first) { if (BOT_LEVELS[l]) level = l; if (first != null) botFirst = first !== 'me'; },
    now,
  };
}
