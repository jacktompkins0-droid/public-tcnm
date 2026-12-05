// agentlevels.js — the Secret Agent job's rules, with no three.js and no page: the five levels, the gadgets, the
// special trains they earn, how a bad guy sees you, which one a stun dart hits, and what a finished level pays.
// src/agentjob.js builds the world from this; dev/test-agentjob.mjs tests it with node.
//
// Family-friendly on purpose (the game's owner is 12): nobody is hurt. Gadgets put bad guys to sleep for a moment,
// the agency's officers arrest them, and when they catch you they only march you back to the edge of the site.
// The agency (Shadow Key), the villains (the Glitch Gang and Count Glitch) and every gadget are the game's own.

// Seeded random (the world must be the same every time it loads: never Math.random()).
export function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The gadgets. `key` is what you press in a mission: C always fires the Stun Watch, J uses the gadget picked with
// Shift+J. `secs` is how long one use lasts, `uses` how many you get each level (null = as many as you like).
export const GADGETS = {
  stunwatch: { name: 'Stun Watch', emoji: '⌚', key: 'C', uses: null, cool: 1.1, range: 18,
    desc: 'Fires a sleepy dart from your wrist. A bad guy it hits naps on the spot and gets arrested.' },
  smokepen: { name: 'Smoke Pen', emoji: '🖊', key: 'J', uses: 3, secs: 7, r: 7,
    desc: 'Click it and a cloud of smoke hides you. Bad guys chasing you lose you.' },
  chameleon: { name: 'Chameleon Jacket', emoji: '🧥', key: 'J', uses: 2, secs: 15,
    desc: 'Turns the colour of whatever is behind you. Bad guys only see you if you bump into them.' },
  jetsneakers: { name: 'Jet Sneakers', emoji: '👟', key: 'J', uses: 4, secs: 7, speed: 1.75,
    desc: 'Tiny rockets in the heels. You run much faster for a few seconds: catch anyone who runs.' },
  emp: { name: 'EMP Coin', emoji: '🪙', key: 'J', uses: 2, secs: 20, r: 45, stunR: 8,
    desc: 'Flip it: cameras and laser fences nearby switch off, and bad guys right next to you fall asleep.' },
};
export const GADGET_ORDER = ['stunwatch', 'smokepen', 'chameleon', 'jetsneakers', 'emp'];

// Special trains the job earns (built in main.js's ROSTER under these ids, locked until earned).
export const AGENT_TRAINS = {
  agent_shadowrunner: 'Shadow Runner',
  agent_midnight: 'Midnight Express',
  agent_shadowkey: 'Shadow Key Special',
};

// The five levels. Each one hands you a new gadget in the Gadget Lab, then sends you to a site where the Glitch Gang
// has hidden stolen devices. Get every device back (and arrest the boss where there is one) to win.
//   site: the middle of the action, open flat ground clear of buildings and rails (checked in dev/test-agentjob)
//   r: how far the bad guys roam from it; entry: where you start (and are put back when caught), outside that
//   baddies: how many; view/half: how far and how wide they see; speed: share of a sprint when they chase
//   cameras / lasers: security for the later levels; boss: { name, darts, runs }
export const LEVELS = [
  {
    n: 1, code: 'TRAINING DAY', place: 'Shadow Key training yard', gadget: 'stunwatch',
    brief: 'Rookie test! Three practice bots guard two practice cases in the training yard. Grab the cases. A bot that sees you for too long catches you.',
    site: { x: 3674, z: 2130 }, r: 13, entry: { x: 3640, z: 2132 },
    baddies: 3, view: 13, half: 0.5, speed: 0.42, notice: 1.6, devices: 2,
    look: 'trainee', reward: 150, strikes: 3, seed: 101,
    deviceNames: ['Practice Case A', 'Practice Case B'],
  },
  {
    n: 2, code: 'NIGHT TRAIN HEIST', place: 'the field by the Austin Passenger Yard', gadget: 'smokepen',
    brief: 'The Glitch Gang stole the railroad\'s signal codes and hid them beside the Austin Passenger Yard. Get all three back.',
    site: { x: 1800, z: 858 }, r: 20, entry: { x: 1762, z: 862 },
    baddies: 4, view: 17, half: 0.55, speed: 0.55, notice: 1.3, devices: 3,
    look: 'gang', reward: 300, strikes: 3, seed: 202, train: 'agent_shadowrunner',
    deviceNames: ['Signal Code Drive', 'Switch Key', 'Timetable Chip'],
  },
  {
    n: 3, code: 'AIRPORT SWITCH', place: 'the lawn beside Galveston Island International', gadget: 'chameleon',
    brief: 'Glitch Gang crooks are swapping suitcases at Galveston\'s airport. Two cameras watch the lot. Find the three stolen flight chips.',
    site: { x: 3022, z: 2560 }, r: 22, entry: { x: 3022, z: 2606 },
    baddies: 5, view: 19, half: 0.6, speed: 0.62, notice: 1.1, devices: 3, cameras: 2,
    look: 'gang', reward: 450, strikes: 3, seed: 303,
    deviceNames: ['Flight Chip', 'Radar Card', 'Gate Pass Disk'],
  },
  {
    n: 4, code: 'RACE DAY CHASE', place: 'the far west lot at the Circuit of the Americas', gadget: 'jetsneakers',
    brief: 'Fast Freddie Fuse has the race team\'s secret tyre plans. He runs the moment he sees you: catch him with your Jet Sneakers and get the plans back.',
    site: { x: 1510, z: -3124 }, r: 24, entry: { x: 1549, z: -3093 },
    baddies: 5, view: 20, half: 0.62, speed: 0.68, notice: 1.0, devices: 3, cameras: 1,
    boss: { name: 'Fast Freddie Fuse', darts: 2, runs: true },
    look: 'gang', reward: 650, strikes: 3, seed: 404, train: 'agent_midnight',
    deviceNames: ['Tyre Plans', 'Pit Radio', 'Wind Tunnel Chip'],
  },
  {
    n: 5, code: 'THE GLITCH VAULT', place: 'the Glitch Gang hideout, Mesa Wells desert', gadget: 'emp',
    brief: 'Count Glitch himself! His desert vault holds the Master Key to every train signal. Laser fences, cameras and his whole gang. Flip the EMP Coin, get the devices and arrest the Count.',
    site: { x: -343, z: 17 }, r: 26, entry: { x: -343, z: 64 },
    baddies: 7, view: 21, half: 0.62, speed: 0.72, notice: 0.9, devices: 4, cameras: 2, lasers: 3,
    boss: { name: 'Count Glitch', darts: 3, runs: false },
    look: 'gang', reward: 1000, strikes: 3, seed: 505, train: 'agent_shadowkey',
    deviceNames: ['Master Key', 'Signal Scrambler', 'Glitch Remote', 'Vault Map'],
  },
];

/** Plan a level: where every bad guy patrols, where each device lies, cameras and lasers. Same every time (seeded).
 *  Everything is relative to the site centre (dx, dz in metres); the caller adds the site and checks the ground. */
export function planLevel(L) {
  const rnd = rng32(L.seed);
  const plan = { baddies: [], devices: [], cameras: [], lasers: [], boss: null };
  // devices: spread round the site, never two closer than 9 m
  for (let i = 0, tries = 0; i < L.devices && tries < 400; tries++) {
    const a = rnd() * Math.PI * 2, d = L.r * (0.25 + rnd() * 0.6);
    const p = { dx: Math.cos(a) * d, dz: Math.sin(a) * d };
    if (plan.devices.some((q) => Math.hypot(q.dx - p.dx, q.dz - p.dz) < 9)) continue;
    if (L.lasers && (d < 13 || Math.hypot(Math.abs(p.dx) - 16, p.dz + 6) < 5)) continue;   // outside the vault's fences, off the containers
    plan.devices.push({ ...p, name: L.deviceNames[i] || `Device ${i + 1}` });
    i++;
  }
  // the vault (level 5): the last device sits in the middle, behind the laser fences
  if (L.lasers) plan.devices[plan.devices.length - 1] = { dx: 0, dz: 0, name: L.deviceNames[L.devices - 1], vault: true };
  // bad guys: each walks a loop of four points round its post, some near a device
  for (let i = 0; i < L.baddies; i++) {
    const near = plan.devices[i % plan.devices.length];
    const a0 = rnd() * Math.PI * 2;
    const post = i < plan.devices.length
      ? { dx: near.dx + Math.cos(a0) * 5, dz: near.dz + Math.sin(a0) * 5 }
      : { dx: Math.cos(a0) * L.r * 0.5, dz: Math.sin(a0) * L.r * 0.5 };
    const loopR = 4 + rnd() * 4;
    const pts = [];
    for (let k = 0; k < 4; k++) {
      const a = a0 + (k / 4) * Math.PI * 2 * (i % 2 ? 1 : -1);
      pts.push({ dx: post.dx + Math.cos(a) * loopR, dz: post.dz + Math.sin(a) * loopR });
    }
    plan.baddies.push({ post, pts, pause: 1 + rnd() * 2 });
  }
  for (let i = 0; i < (L.cameras || 0); i++) {
    const a = (i / L.cameras) * Math.PI * 2 + rnd() * 0.6;
    plan.cameras.push({ dx: Math.cos(a) * L.r * 0.95, dz: Math.sin(a) * L.r * 0.95, face: a + Math.PI, sweep: 0.7, range: 22 });
  }
  // laser fences: three rings of beams round the vault, each a short fence with a gap you must not walk through
  for (let i = 0; i < (L.lasers || 0); i++) {
    const r = 5 + i * 2.6;
    plan.lasers.push({ r, beams: 4 + i * 2 });
  }
  if (L.boss) {
    const a = rnd() * Math.PI * 2;
    plan.boss = { dx: L.lasers ? 0 : Math.cos(a) * 6, dz: L.lasers ? -3.5 : Math.sin(a) * 6 };
  }
  return plan;
}

/** Does a watcher at (gx, gz) facing `yaw` (0 = +z) see the point (px, pz)? view: metres, half: half-angle (rad),
 *  notice: metres at which they always notice you. `cloak` shrinks how far they see (Chameleon Jacket). */
export function sees(gx, gz, yaw, px, pz, view, half, notice = 1.5, cloak = false) {
  const dx = px - gx, dz = pz - gz, d = Math.hypot(dx, dz);
  if (d < notice) return true;
  const range = cloak ? Math.min(view * 0.25, 4) : view;
  if (d > range) return false;
  const dot = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1e-6);
  return dot > Math.cos(half);
}

/** Which bad guy a stun dart hits. The camera looks along (-sin yaw, -cos yaw). It takes the nearest awake one within
 *  `range` inside a 35° cone ahead, else the nearest within 5 m in any direction (so a kid does not need perfect aim). */
export function pickStunTarget(list, px, pz, camYaw, range = 18) {
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  let best = null, bestD = Infinity;
  for (const g of list) {
    if (!g.awake) continue;
    const dx = g.x - px, dz = g.z - pz, d = Math.hypot(dx, dz);
    if (d > range) continue;
    const dot = (dx * fx + dz * fz) / (d || 1e-6);
    const ok = d < 5 || dot > Math.cos(0.62);
    if (ok && d < bestD) { bestD = d; best = g; }
  }
  return best;
}

/** What a finished level pays. stars: 1 for finishing, +1 for arresting every bad guy, +1 for never being caught. */
export function levelPay(L, { arrested, total, caught }) {
  const sweep = arrested >= total;
  const ghost = caught === 0;
  let coins = L.reward;
  const extras = [];
  if (sweep) { const b = Math.round(L.reward * 0.25); coins += b; extras.push(`clean sweep +${b}🪙`); }
  if (ghost) { const b = Math.round(L.reward * 0.2); coins += b; extras.push(`never caught +${b}🪙`); }
  return { coins, stars: 1 + (sweep ? 1 : 0) + (ghost ? 1 : 0), extras };
}

/** Which levels you can pick: level 1 always, each next one once the one before is done. */
export function unlockedLevels(done) {
  const set = new Set(done || []);
  return LEVELS.filter((L) => L.n === 1 || set.has(L.n - 1)).map((L) => L.n);
}

/** Point-to-segment distance (laser beams). */
export function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L2));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}
