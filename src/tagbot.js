// tagbot.js — the brain of the single-player tag bot. Pure steering: no three.js, no DOM.
// It only decides which way to push the stick; the body is an ordinary Player moved by
// Player.updateWalk, so the bot has exactly a player's top speed, jump, walls and ground.
//
//   const brain = createBotBrain('medium', env, seed)
//   const out = brain.think(dt, self, other, role, arena)   // -> { dx, dz, jump }
// self / other = { x, y, z };  role = 'chase' | 'flee' | 'wait';  arena = { cx, cz, r }
// env = { blocked(x, z, y) -> true if a wall is there,  ground(x, z, y) -> height to stand on,
//         nav (optional) -> the map from tagnav.js; with it the bot walks the shortest way round buildings }
// The stick length is the level's share of a player's sprint (the caller always holds "run").

export const BOT_LEVELS = {
  //        share of sprint · seconds before it reacts · how far ahead it aims (0..1)
  easy:   { speed: 0.75, flee: 0.75, react: 0.70, lead: 0.0, pauseEvery: [5, 9],   pauseFor: 1.1, juke: 0,    edgeSense: 0.80, label: 'Easy' },
  medium: { speed: 0.90, flee: 0.86, react: 0.35, lead: 0.5, pauseEvery: [14, 22], pauseFor: 0.6, juke: 0.45, edgeSense: 0.65, label: 'Medium' },
  hard:   { speed: 1.00, flee: 0.94, react: 0.12, lead: 1.0, pauseEvery: null,     pauseFor: 0,   juke: 1,    edgeSense: 0.50, label: 'Hard' },
};

const FAN = [0, 0.42, -0.42, 0.85, -0.85, 1.35, -1.35, 1.95, -1.95, 2.6, -2.6, Math.PI];
const PROBES = [1.4, 3.2, 5.5];
const ROUND = [-1.35, -0.85, -0.42, 0, 0.42, 0.85, 1.35, 1.95, 2.6];   // going round something: try turning back toward it first
const SPRINT = 13.2;   // a standard-size player's sprint, m/s (RUN 20 × size 0.66): only used to judge time-to-reach

function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBotBrain(level, env, seed = 1) {
  const L = BOT_LEVELS[level] || BOT_LEVELS.medium;
  const rnd = rng32(seed);
  const between = (r) => r[0] + rnd() * (r[1] - r[0]);
  let t = 0;
  const seen = [];            // what the bot has "seen" of the other player: [{ t, x, y, z }]
  let lastAng = null;         // the way it went last time (it prefers to keep going: no dithering)
  let pauseAt = L.pauseEvery ? between(L.pauseEvery) : Infinity;
  let pauseUntil = 0;
  let stuckT = 0, stuckX = 0, stuckZ = 0, escapeUntil = 0, escapeAng = 0, jumpNow = false;
  let jukeUntil = 0, jukeSide = 1, jukeCool = 0;
  let ringSide = 0;
  let side = 0, sideUntil = 0, sideDist = 0;   // going round an obstacle: which side, until when, how far we were when we met it

  // is a step toward this heading open? returns 0 (open) .. 1 (shut right in front)
  function shut(self, ang, arena, maxD = Infinity) {
    const sx = Math.sin(ang), sz = Math.cos(ang);
    let y = self.y;
    for (let i = 0; i < PROBES.length; i++) {
      const d = PROBES[i], x = self.x + sx * d, z = self.z + sz * d;
      if (i > 0 && d > maxD + 0.6) break;              // no need to look past the point we are walking to
      const near = 1 - i / PROBES.length;
      if (arena && Math.hypot(x - arena.cx, z - arena.cz) > arena.r - 1.2) return near;
      if (env.blocked(x, z, y)) return near;
      const g = env.ground(x, z, y);
      if (g - y > 2.2 || g - y < -4) return near;      // more than a player can step up (2.4 m in this game), or a long drop
      y = g;
    }
    return 0;
  }

  function think(dt, self, other, role, arena) {
    t += dt;
    seen.push({ t, x: other.x, y: other.y, z: other.z });
    while (seen.length > 2 && seen[1].t <= t - L.react) seen.shift();
    const old = seen[0], cur = seen[seen.length - 1];
    // where the bot believes the other player is (a little out of date), and how fast they move
    let tx = old.x, tz = old.z, vx = 0, vz = 0;
    if (seen.length > 1 && cur.t > old.t) {
      const s2 = seen[Math.min(seen.length - 1, 1 + ((seen.length / 3) | 0))];
      const span = Math.max(1e-3, s2.t - old.t);
      vx = (s2.x - old.x) / span; vz = (s2.z - old.z) / span;
      // it guesses where they are now from where they were heading then: right while they
      // run straight, wrong for `react` seconds each time they turn
      const age = cur.t - old.t;
      tx += vx * age; tz += vz * age;
    }

    if (role === 'wait') { lastAng = null; return { dx: 0, dz: 0, jump: false }; }

    // the easier bots stop to look around now and then
    if (t >= pauseAt) { pauseUntil = t + L.pauseFor * (0.7 + rnd() * 0.6); pauseAt = t + between(L.pauseEvery); }
    if (t < pauseUntil) return { dx: 0, dz: 0, jump: false };

    const ox = tx - self.x, oz = tz - self.z, dist = Math.hypot(ox, oz);
    let want, onMap = false, look = Infinity;
    if (role === 'chase') {
      // aim where they will be by the time we get there (the better bots cut the corner)
      const lead = L.lead * Math.min(1.1, dist / SPRINT);
      let ax = tx + vx * lead, az = tz + vz * lead;
      if (arena) {
        const ad = Math.hypot(ax - arena.cx, az - arena.cz), lim = arena.r - 1;
        if (ad > lim) { ax = arena.cx + (ax - arena.cx) / ad * lim; az = arena.cz + (az - arena.cz) / ad * lim; }
      }
      want = Math.atan2(ax - self.x, az - self.z);
      // with a map (tagnav.js): walk the shortest way round the buildings to them
      const wp = env.nav ? env.nav.waypoint(self.x, self.z, ax, az) : null;
      if (wp) {
        onMap = true;
        look = wp.direct ? Infinity : Math.hypot(wp.x - self.x, wp.z - self.z);
        want = Math.atan2(wp.x - self.x, wp.z - self.z);
      }
    } else {
      // run away; near the ring turn along it rather than into it, on the side that opens the gap
      let fx = -ox, fz = -oz;
      const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      if (arena) {
        const cx = self.x - arena.cx, cz = self.z - arena.cz, cd = Math.hypot(cx, cz);
        const edge = cd / arena.r;
        if (edge > L.edgeSense && cd > 1e-3) {
          const nx = cx / cd, nz = cz / cd;                      // outward
          if (fx * nx + fz * nz > -0.2) {
            // heading for the ring: bend the run round to go along it instead (the better bots
            // start bending sooner, so they are never pinned against the line)
            const side = fx * -nz + fz * nx;
            if (Math.abs(side) > 0.3 || !ringSide) ringSide = side >= 0 ? 1 : -1;
            let k = Math.min(1, (edge - L.edgeSense) / Math.max(0.05, 0.9 - L.edgeSense));
            k = k * k * (3 - 2 * k);
            const gx = -nz * ringSide - nx * 0.3, gz = nx * ringSide - nz * 0.3;
            fx = fx * (1 - k) + gx * k; fz = fz * (1 - k) + gz * k;
          }
        } else ringSide = 0;
      }
      want = Math.atan2(fx, fz);
      // the better bots dodge sideways when the tagger is nearly on them
      jukeCool -= dt;
      if (L.juke > 0 && dist < 4 && jukeCool <= 0 && t >= jukeUntil && rnd() < L.juke * dt * 6) {
        jukeSide = rnd() < 0.5 ? -1 : 1;
        jukeUntil = t + 0.45 + rnd() * 0.25;
        jukeCool = 1.6 - L.juke * 0.7;
      }
      if (t < jukeUntil) want += jukeSide * 1.25;
    }

    // stuck against something? step sideways and hop
    jumpNow = false;
    stuckT += dt;
    if (stuckT >= 0.7) {
      if (Math.hypot(self.x - stuckX, self.z - stuckZ) < 0.9 && t >= escapeUntil) {
        escapeAng = want + (rnd() < 0.5 ? 1 : -1) * (1.2 + rnd() * 0.9);
        escapeUntil = t + 0.8;
        jumpNow = true;
      }
      stuckT = 0; stuckX = self.x; stuckZ = self.z;
    }
    if (t < escapeUntil) want = escapeAng;

    // The way we want to go is shut: pick a side and go round the thing, keeping to that side
    // until the way is open again AND we are nearer than where we first met it (otherwise a
    // dead-end pocket sends us straight back in).
    const direct = shut(self, want, arena, look);
    if (onMap || (side !== 0 && (t > sideUntil || (direct === 0 && dist < sideDist - 1.5)))) side = 0;
    if (!onMap && side === 0 && direct > 0 && t >= escapeUntil) {
      let pick = 0;
      for (let i = 1; i < FAN.length && !pick; i++) if (shut(self, want + FAN[i], arena) === 0) pick = FAN[i] > 0 ? 1 : -1;
      side = pick || (rnd() < 0.5 ? 1 : -1);
      sideUntil = t + 9; sideDist = dist;
    }
    let best = want, bestScore = -Infinity;
    if (onMap && t >= escapeUntil) {
      // the map already goes round every wall: walk its line (feeling ahead as well only argues with it
      // at narrow gaps, where the map is right)
    } else if (side !== 0 && lastAng != null) {
      // going round: keep the thing on one hand. Each step, turn back toward it as far as is
      // open (that hugs its corners), else carry on, else turn away.
      best = lastAng + side * Math.PI;
      for (let i = 0; i < ROUND.length; i++) {
        const ang = lastAng + side * ROUND[i];
        if (shut(self, ang, arena) === 0) { best = ang; break; }
      }
    } else {
      // open going: look along a fan of headings and take the most open one nearest to where we want to go
      for (let i = 0; i < FAN.length; i++) {
        const ang = want + FAN[i];
        const s = shut(self, ang, arena, look);
        let score = Math.cos(FAN[i]) - s * 2.4;
        if (lastAng != null) score += 0.22 * Math.cos(ang - lastAng);
        if (score > bestScore) { bestScore = score; best = ang; }
      }
    }
    // chasing and the way straight to them is open and short: just go
    if (role === 'chase' && dist < 4 && shut(self, Math.atan2(ox, oz), null) === 0) { best = Math.atan2(ox, oz); side = 0; }
    lastAng = best;
    // with no ring to corner it against, a bot running away is a little slower than you, so it can be caught
    const sp = role === 'flee' && !arena ? L.flee : L.speed;
    return { dx: Math.sin(best) * sp, dz: Math.cos(best) * sp, jump: jumpNow };
  }

  return { think, level: L };
}
