// tagrules.js — the rules of tag, as plain data and pure functions (no three.js, no DOM,
// no network), so they can be tested with node: `node dev/tag-test.mjs`.
//
// A round is one plain object (the same object is the multiplayer record at rooms/<code>/tag):
//   { on, id, startAt, endAt, cx, cz, r, it, itSince, freezeUntil, seq, ms: { playerId: msAsIt }, last }
// Times are milliseconds on one shared clock (the server clock in multiplayer).
// `ms` lists who is playing: a key in it means that player is in the round.

export const TAG = {
  ROUND_MS: 180000,   // a round lasts three minutes
  RADIUS: 0,          // the ring, metres. 0 = no ring: tag is played anywhere on the map
  NEAR: 150,          // players this close to the starter are in from the start; others join with T
  REACH: 2.0,         // how close the tagger must be, metres on the flat
  REACH_Y: 2.0,       // and in height (so nobody is tagged through a roof)
  FREEZE_MS: 3000,    // the new tagger stands still this long (this is the "no tag-backs")
  LEAVE_MS: 3000,     // a tagger missing this long is replaced
  EDGE: 0.6,          // players are held this far inside the ring line
};

export function newRound({ now, cx, cz, r = TAG.RADIUS, players, it, roundMs = TAG.ROUND_MS, id }) {
  const ms = {};
  for (const p of players) ms[p] = 0;
  if (!(it in ms)) ms[it] = 0;
  return {
    on: true, id: id || `r${Math.round(now).toString(36)}`,
    startAt: now, endAt: now + roundMs,
    cx, cz, r,
    it, itSince: now, freezeUntil: now + TAG.FREEZE_MS,
    seq: 0, ms, last: null,
  };
}

export function isOver(s, now) { return !s || !s.on || now >= s.endAt; }
export function timeLeft(s, now) { return s && s.on ? Math.max(0, s.endAt - now) : 0; }
export function isPlaying(s, pid) { return !!(s && s.ms && pid in s.ms); }
export function isFrozen(s, pid, now) { return !!s && s.it === pid && now < s.freezeUntil && now < s.endAt; }

/** How long this player has been "it" so far (the clock stops when the round ends). */
export function timeAsIt(s, pid, now) {
  if (!s || !s.ms) return 0;
  const base = +s.ms[pid] || 0;
  if (s.it !== pid) return base;
  return base + Math.max(0, Math.min(now, s.endAt) - s.itSince);
}

export function inArena(s, x, z, margin = 0) {
  if (!(s.r > 0)) return true;                         // no ring: everywhere is in
  return Math.hypot(x - s.cx, z - s.cz) <= s.r - margin;
}

/** Hold a position inside the ring. Returns the same point, or the nearest point just inside. */
export function clampToArena(s, x, z, margin = TAG.EDGE) {
  if (!(s.r > 0)) return { x, z, hit: false };
  const dx = x - s.cx, dz = z - s.cz, d = Math.hypot(dx, dz), lim = s.r - margin;
  if (d <= lim) return { x, z, hit: false };
  if (d < 1e-6) return { x: s.cx, z: s.cz, hit: true };
  return { x: s.cx + dx / d * lim, z: s.cz + dz / d * lim, hit: true };
}

/** Is the tagger close enough to this runner right now? a, b = { x, y, z }. */
export function canTag(s, now, from, to, a, b) {
  if (isOver(s, now) || s.it !== from || from === to) return false;
  if (now < s.freezeUntil) return false;
  if (!isPlaying(s, to)) return false;
  if (!inArena(s, b.x, b.z, -1)) return false;
  if (Math.abs(a.y - b.y) > TAG.REACH_Y) return false;
  return Math.hypot(a.x - b.x, a.z - b.z) <= TAG.REACH;
}

/** The tagger touched someone: returns the next round object, or null if it does not count. */
export function applyTag(s, now, from, to) {
  if (isOver(s, now) || s.it !== from || from === to || !isPlaying(s, to) || now < s.freezeUntil) return null;
  const ms = { ...s.ms };
  ms[from] = (+ms[from] || 0) + Math.max(0, now - s.itSince);
  return { ...s, ms, it: to, itSince: now, freezeUntil: now + TAG.FREEZE_MS, seq: (s.seq | 0) + 1, last: { from, to, at: now } };
}

/** Someone joins part-way through: they start level with the best score so far, not ahead of it. */
export function joinScore(s, now) {
  let best = Infinity;
  for (const pid of Object.keys(s.ms || {})) best = Math.min(best, timeAsIt(s, pid, now));
  return Number.isFinite(best) ? Math.round(best) : 0;
}

/** The tagger left: who takes over? The first player in id order who is still here (everyone agrees). */
export function pickSuccessor(s, presentIds) {
  const here = new Set(presentIds);
  const ids = Object.keys(s.ms || {}).filter((p) => p !== s.it && here.has(p)).sort();
  return ids.length ? ids[0] : null;
}

/** Hand "it" to a successor without a touch (the old tagger left). His time so far is kept. */
export function applyHandover(s, now, to) {
  if (isOver(s, now) || !isPlaying(s, to) || to === s.it) return null;
  const ms = { ...s.ms };
  if (s.it in ms) ms[s.it] = (+ms[s.it] || 0) + Math.max(0, now - s.itSince);
  return { ...s, ms, it: to, itSince: now, freezeUntil: now + TAG.FREEZE_MS, seq: (s.seq | 0) + 1, last: { from: null, to, at: now } };
}

/** Final (or running) table: least time as "it" first. */
export function standings(s, now) {
  return Object.keys(s.ms || {})
    .map((id) => ({ id, ms: timeAsIt(s, id, now) }))
    .sort((a, b) => a.ms - b.ms || (a.id < b.id ? -1 : 1));
}

export function fmtClock(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`;
}
