// Tests for tag mode's pure parts. Run: node dev/tag-test.mjs
import {
  TAG, newRound, isOver, timeLeft, timeAsIt, canTag, applyTag, clampToArena, inArena,
  pickSuccessor, applyHandover, standings, joinScore, isFrozen, fmtClock,
} from '../src/tagrules.js';
import { createBotBrain, BOT_LEVELS } from '../src/tagbot.js';
import { createNav } from '../src/tagnav.js';

let fails = 0, passes = 0;
function ok(cond, name) { if (cond) passes++; else { fails++; console.log('FAIL  ' + name); } }
function near(a, b, eps, name) { ok(Math.abs(a - b) <= eps, `${name} (got ${a}, want ${b})`); }

// ---------------------------------------------------------------- rules
{
  const s = newRound({ now: 1000, cx: 10, cz: 20, r: 60, players: ['a', 'b', 'c'], it: 'b' });   // an old-style ringed round
  ok(s.on && s.it === 'b' && s.seq === 0, 'round starts with the chosen tagger');
  near(timeLeft(s, 1000), TAG.ROUND_MS, 0, 'three minutes on the clock');
  ok(isFrozen(s, 'b', 1500) && !isFrozen(s, 'a', 1500), 'the tagger is frozen at the start, runners are not');
  const A = { x: 10, y: 0, z: 20 }, B = { x: 11, y: 0, z: 20 };
  ok(!canTag(s, 2000, 'b', 'a', B, A), 'no tag while the tagger is frozen');
  ok(canTag(s, 4100, 'b', 'a', B, A), 'tag counts at 1 m after the freeze');
  ok(!canTag(s, 4100, 'a', 'b', A, B), 'a runner cannot tag');
  ok(!canTag(s, 4100, 'b', 'a', { x: 13, y: 0, z: 20 }, A), 'no tag at 3 m');
  ok(!canTag(s, 4100, 'b', 'a', { x: 11, y: 4, z: 20 }, A), 'no tag through a roof (4 m up)');
  ok(!canTag(s, 4100, 'b', 'zed', B, A), 'someone not in the round cannot be tagged');
  ok(!canTag(s, 4100, 'b', 'a', { x: 10 + 62, y: 0, z: 20 }, { x: 10 + 63, y: 0, z: 20 }), 'no tag outside the ring');

  const s2 = applyTag(s, 5000, 'b', 'a');
  ok(s2 && s2.it === 'a' && s2.seq === 1, 'tag passes "it" on');
  near(s2.ms.b, 4000, 0, 'old tagger is charged 4 s');
  ok(applyTag(s2, 6000, 'a', 'b') === null, 'no tag-back during the 3 s freeze');
  ok(applyTag(s2, 8100, 'a', 'b') !== null, 'tag-back allowed after the freeze');
  ok(applyTag(s2, 9000, 'b', 'c') === null, 'a stale tag from the old tagger does not count');
  near(timeAsIt(s2, 'a', 7000), 2000, 0, 'running clock for the current tagger');
  near(timeAsIt(s2, 'b', 7000), 4000, 0, 'stopped clock for a runner');

  const end = s.endAt;
  ok(!isOver(s2, end - 1) && isOver(s2, end), 'round ends on time');
  near(timeAsIt(s2, 'a', end + 60000), end - 5000, 0, 'the clock stops at the end of the round');
  ok(applyTag(s2, end + 1, 'a', 'b') === null, 'no tags after the end');
  const table = standings(s2, end);
  ok(table[0].id === 'c' && table[0].ms === 0 && table[2].id === 'a', 'least time as it wins');

  // the ring
  const p = clampToArena(s, 10 + 100, 20);
  near(Math.hypot(p.x - 10, p.z - 20), 60 - TAG.EDGE, 1e-9, 'a point outside is pulled just inside the ring');
  ok(p.hit && !clampToArena(s, 15, 25).hit, 'inside points are left alone');
  ok(inArena(s, 10 + 59, 20) && !inArena(s, 10 + 61, 20), 'inArena');
  // no ring (the default): tag is played anywhere
  const open = newRound({ now: 1000, cx: 10, cz: 20, players: ['a', 'b'], it: 'b' });
  ok(!(open.r > 0) && inArena(open, 99999, -99999) && !clampToArena(open, 5000, 5000).hit, 'no ring: everywhere is in and nobody is held back');
  ok(canTag(open, 4100, 'b', 'a', { x: 9001, y: 0, z: 20 }, { x: 9000, y: 0, z: 20 }), 'no ring: a tag counts far from where the round began');

  // leaving and joining
  ok(pickSuccessor(s2, ['c', 'b', 'a']) === 'b', 'successor is the first present id that is not the tagger');
  ok(pickSuccessor(s2, ['a']) === null, 'no successor when nobody else is here');
  const s3 = applyHandover(s2, 20000, 'c');
  ok(s3.it === 'c' && s3.ms.a === 15000 && s3.seq === 2, 'handover keeps the leaver\'s time and bumps seq');
  near(joinScore(s2, 9000), 0, 0, 'a joiner starts level with the best score');
  const s4 = { ...s2, ms: { a: 0, b: 4000 } };
  near(joinScore(s4, 9000), 4000, 0, 'best score counts the running tagger');
  ok(fmtClock(180000) === '3:00' && fmtClock(61000) === '1:01' && fmtClock(400) === '0:01' && fmtClock(0) === '0:00', 'clock text');
}

// ---------------------------------------------------------------- bot steering in a toy world
// The toy world moves bodies the way Player.updateWalk does: ease toward the wanted velocity
// (60 m/s² at size 1, × 0.66), top speed 13.2 m/s, slide out of boxes.
const SPRINT = 13.2, ACC = 60 * 0.66;
function makeWorld(boxes) {
  const inBox = (x, z, pad = 0) => boxes.some((b) => Math.abs(x - b.x) < b.hw + pad && Math.abs(z - b.z) < b.hl + pad);
  return {
    env: { blocked: (x, z) => inBox(x, z, 0.55), ground: () => 0 },
    move(body, dx, dz, dt) {
      const tx = dx * SPRINT, tz = dz * SPRINT, ex = tx - body.vx, ez = tz - body.vz, el = Math.hypot(ex, ez), st = ACC * dt;
      if (el <= st) { body.vx = tx; body.vz = tz; } else { body.vx += ex / el * st; body.vz += ez / el * st; }
      body.x += body.vx * dt; body.z += body.vz * dt;
      for (const b of boxes) {                                  // push out along the shallow side
        const px = b.hw + 0.55 - Math.abs(body.x - b.x), pz = b.hl + 0.55 - Math.abs(body.z - b.z);
        if (px > 0 && pz > 0) { if (px < pz) body.x += body.x >= b.x ? px : -px; else body.z += body.z >= b.z ? pz : -pz; }
      }
    },
  };
}
const arena = { cx: 0, cz: 0, r: 60 };
const body = (x, z) => ({ x, y: 0, z, vx: 0, vz: 0 });
const dt = 1 / 60;

// 1. each level's stick length is its share of sprint, and never more than a player's
for (const [name, L] of Object.entries(BOT_LEVELS)) {
  const w = makeWorld([]);
  const brain = createBotBrain(name, w.env, 7);
  const me = body(0, 0), you = body(40, 0);
  let maxLen = 0, top = 0;
  for (let i = 0; i < 240; i++) {
    const o = brain.think(dt, me, you, 'chase', arena);
    maxLen = Math.max(maxLen, Math.hypot(o.dx, o.dz));
    w.move(me, o.dx, o.dz, dt);
    top = Math.max(top, Math.hypot(me.vx, me.vz));
  }
  ok(maxLen <= L.speed + 1e-9 && maxLen <= 1 + 1e-9, `${name}: never pushes the stick past its share`);
  ok(top <= SPRINT * L.speed + 1e-6, `${name}: top speed ${top.toFixed(2)} m/s is within ${(SPRINT * L.speed).toFixed(2)}`);
}

// 2. chasing a standing player in the open: every level gets there
for (const name of Object.keys(BOT_LEVELS)) {
  const w = makeWorld([]);
  const brain = createBotBrain(name, w.env, 3);
  const me = body(-30, -10), you = body(25, 15);
  let t = 0, got = false;
  for (; t < 20 && !got; t += dt) {
    const o = brain.think(dt, me, you, 'chase', arena);
    w.move(me, o.dx, o.dz, dt);
    got = Math.hypot(me.x - you.x, me.z - you.z) < TAG.REACH;
  }
  ok(got, `${name}: reaches a standing player (${t.toFixed(1)} s)`);
}

// 3. a long wall between them: the bot goes round, not into it
for (const name of Object.keys(BOT_LEVELS)) {
  const w = makeWorld([{ x: 0, z: 0, hw: 1, hl: 14 }]);
  const brain = createBotBrain(name, w.env, 11);
  const me = body(-12, 0), you = body(12, 0);
  let t = 0, got = false, inside = false;
  for (; t < 30 && !got; t += dt) {
    const o = brain.think(dt, me, you, 'chase', arena);
    w.move(me, o.dx, o.dz, dt);
    if (Math.abs(me.x) < 1 && Math.abs(me.z) < 14) inside = true;
    got = Math.hypot(me.x - you.x, me.z - you.z) < TAG.REACH;
  }
  ok(got && !inside, `${name}: gets round a 28 m wall (${t.toFixed(1)} s)`);
}

// 4. a U-shaped pocket (dead end) facing the bot: it still gets out and round
{
  const boxes = [{ x: 0, z: 0, hw: 1, hl: 9 }, { x: -5, z: 9, hw: 6, hl: 1 }, { x: -5, z: -9, hw: 6, hl: 1 }];
  for (const name of Object.keys(BOT_LEVELS)) {
    const w = makeWorld(boxes);
    const brain = createBotBrain(name, w.env, 5);
    const me = body(-20, 0), you = body(14, 0);
    let t = 0, got = false;
    for (; t < 45 && !got; t += dt) {
      const o = brain.think(dt, me, you, 'chase', arena);
      w.move(me, o.dx, o.dz, dt);
      got = Math.hypot(me.x - you.x, me.z - you.z) < TAG.REACH;
    }
    ok(got, `${name}: escapes a dead-end pocket (${t.toFixed(1)} s)`);
  }
}

// 5. fleeing from a chaser who runs straight at it at full sprint, from 16 m apart:
//    it must stay inside the ring; easy is caught soon, hard lasts much longer.
function fleeTrial(name, seed) {
  const w = makeWorld([]);
  const brain = createBotBrain(name, w.env, seed);
  const me = body(8, 0), you = body(-8, 0);
  let out = false, t = 0;
  for (; t < 180; t += dt) {
    const o = brain.think(dt, me, you, 'flee', arena);
    w.move(me, o.dx, o.dz, dt);
    const c = clampToArena({ cx: 0, cz: 0, r: 60 }, me.x, me.z); me.x = c.x; me.z = c.z;
    if (Math.hypot(me.x, me.z) > 60) out = true;
    const dx = me.x - you.x, dz = me.z - you.z, d = Math.hypot(dx, dz) || 1;
    if (d < TAG.REACH) break;
    w.move(you, dx / d, dz / d, dt);
    const c2 = clampToArena({ cx: 0, cz: 0, r: 60 }, you.x, you.z); you.x = c2.x; you.z = c2.z;
  }
  return { t, out };
}
{
  const res = {};
  for (const name of Object.keys(BOT_LEVELS)) {
    let sum = 0, out = false;
    for (let seed = 1; seed <= 8; seed++) { const r = fleeTrial(name, seed); sum += r.t; out = out || r.out; }
    res[name] = +(sum / 8).toFixed(1);
    ok(!out, `${name}: never leaves the ring while fleeing`);
  }
  console.log('   seconds a straight-line sprinter needs to catch the fleeing bot (180 = never):', JSON.stringify(res));
  ok(res.easy < 25, `easy bot is caught by plain chasing (${res.easy} s)`);
  ok(res.hard > res.easy * 3, `hard bot lasts much longer than easy (${res.hard} vs ${res.easy})`);
  ok(res.medium >= res.easy && res.medium <= res.hard, `medium sits between (${res.medium})`);
}

// 6. chasing a player who runs in a wide circle at full sprint: hard catches sooner than easy
function chaseTrial(name, seed) {
  const w = makeWorld([]);
  const brain = createBotBrain(name, w.env, seed);
  const me = body(0, 0), you = body(30, 0);
  let t = 0;
  for (; t < 120; t += dt) {
    const a = t * (SPRINT * 0.8 / 30);                       // 80 % sprint round a 30 m circle
    you.x = Math.cos(a) * 30; you.z = Math.sin(a) * 30;
    const o = brain.think(dt, me, you, 'chase', arena);
    w.move(me, o.dx, o.dz, dt);
    if (Math.hypot(me.x - you.x, me.z - you.z) < TAG.REACH) return t;
  }
  return Infinity;
}
{
  const avg = (name) => { let s = 0; for (let k = 1; k <= 5; k++) s += Math.min(120, chaseTrial(name, k)); return s / 5; };
  const e = avg('easy'), m = avg('medium'), h = avg('hard');
  console.log(`   seconds to catch a circling runner: easy ${e.toFixed(1)}, medium ${m.toFixed(1)}, hard ${h.toFixed(1)}`);
  ok(h < 20, `hard catches a circling runner quickly (${h.toFixed(1)} s)`);
  ok(m < 60, `medium catches a circling runner (${m.toFixed(1)} s)`);
  ok(h <= m + 0.5 && m <= e + 0.5, 'harder levels catch sooner');
}

// ---------------------------------------------------------------- the bot's map (tagnav.js)
{
  // a maze: three long walls with gaps at alternating ends, bot on one side, player on the other
  const maze = [
    { x: -12, z: -6, hw: 1, hl: 26 }, { x: 0, z: 6, hw: 1, hl: 26 }, { x: 12, z: -6, hw: 1, hl: 26 },
  ];
  const pocket = [{ x: 0, z: 0, hw: 1, hl: 9 }, { x: -5, z: 9, hw: 6, hl: 1 }, { x: -5, z: -9, hw: 6, hl: 1 }];
  function run(boxes, from, to, useMap, name, seed, limit = 90) {
    const w = makeWorld(boxes);
    const env = { ...w.env };
    if (useMap) env.nav = createNav(arena, env, from[0], 0, from[1]);
    const brain = createBotBrain(name, env, seed);
    const me = body(from[0], from[1]), you = body(to[0], to[1]);
    let t = 0, walked = 0;
    for (; t < limit; t += dt) {
      const o = brain.think(dt, me, you, 'chase', arena);
      const ox = me.x, oz = me.z;
      w.move(me, o.dx, o.dz, dt);
      walked += Math.hypot(me.x - ox, me.z - oz);
      if (Math.hypot(me.x - you.x, me.z - you.z) < TAG.REACH) return { t, walked };
    }
    return { t: Infinity, walked };
  }
  const nav = createNav(arena, makeWorld(maze).env, -25, 0, 0);
  ok(nav.walkable > 3000 && nav.walkable < nav.cells, `map covers the ring (${nav.walkable} of ${nav.cells} squares)`);
  ok(!nav.isMapped(0, 6) && nav.isMapped(-25, 0) && nav.isMapped(25, 0), 'walls are off the map, both sides are on it');
  ok(!nav.isMapped(70, 0), 'outside the ring is off the map');
  const wp = nav.waypoint(-25, 0, -20, 3);
  ok(wp && wp.direct, 'a clear straight line is taken directly');
  const wp2 = nav.waypoint(-14, 0, -10, 0);
  ok(wp2 && !wp2.direct && wp2.z > 0.5, 'with a wall in between, the first leg heads for the gap');
  // sealed room: no way in
  const sealed = [{ x: 0, z: 10, hw: 8, hl: 1 }, { x: 0, z: -10, hw: 8, hl: 1 }, { x: 9, z: 0, hw: 1, hl: 11 }, { x: -9, z: 0, hw: 1, hl: 11 }];
  ok(createNav(arena, makeWorld(sealed).env, -30, 0, 0).waypoint(-30, 0, 0, 0) === null, 'no way into a sealed room: the map says so');

  for (const name of Object.keys(BOT_LEVELS)) {
    const m = run(maze, [-25, 0], [25, 0], true, name, 4);
    const p = run(pocket, [-20, 0], [14, 0], true, name, 5);
    const pOld = run(pocket, [-20, 0], [14, 0], false, name, 5);
    ok(m.t < 40, `${name}: with the map, gets through a three-wall maze (${m.t.toFixed(1)} s, walked ${m.walked.toFixed(0)} m)`);
    ok(m.walked < 95, `${name}: and without wandering (${m.walked.toFixed(0)} m; the hard bot's best is about 83 m)`);
    ok(p.walked <= pOld.walked + 1, `${name}: the map never makes the dead-end pocket longer (${p.walked.toFixed(0)} m with, ${pOld.walked.toFixed(0)} m without)`);
  }
  const noMap = run(maze, [-25, 0], [25, 0], false, 'hard', 4), withMap = run(maze, [-25, 0], [25, 0], true, 'hard', 4);
  console.log(`   three-wall maze, hard bot: ${withMap.t.toFixed(1)} s / ${withMap.walked.toFixed(0)} m with the map, ${Number.isFinite(noMap.t) ? noMap.t.toFixed(1) + ' s' : 'never'} / ${noMap.walked.toFixed(0)} m without`);
  ok(withMap.t < noMap.t, 'the map beats feeling along the walls in a maze');
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
