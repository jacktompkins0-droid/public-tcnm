// dstowns.js — what stands along the Durango & Silverton, built from the kit in gfx/oldwest.js:
//   Durango     the depot and its platform, the engine shed over the engine tracks, a water tank, the yard office
//   the halts   a platform and shelter, a dock for the supplies car at the siding, a water tank
//   Silverton   a mining town of the 1880s: the depot, false-front stores down the street the trains stop in,
//               brick blocks on the main street, cabins, a church, and the mine on the hill above it all
// plus the people who stand about in all of them.
import * as THREE from 'three';
import { mulberry32 } from './util.js';
import * as K from './gfx/oldwest.js';
import { makeRig, dressRig, CHAR_MAT } from './gfx/human.js';

const { Site, PALETTES } = K;
const SUB = 0.7;                       // the ground beside a track lies this far below the rail tops
const DECK = 0.15;                     // platforms stand this far above them
const RR = { body: 0xd2a437, trim: 0x5a3a26, accent: 0x5a3a26 };          // Durango's depot: yellow ochre, chocolate brown trim
const RR_S = { body: 0xc9a465, trim: 0x5b3d2a, accent: 0x5b3d2a };        // Silverton's: yellowish tan and brown

export function buildDsTowns(scene, rail, env) {
  const { heightAt, addBlocker } = env;
  const sites = [], folk = [];
  let silvertonSpawn = null;
  const yawOf = (dx, dz) => Math.atan2(dx, dz);          // the turn that points a frame's front (+z) along (dx, dz)
  // a frame for a building w x d at (x, z) facing (dx, dz): high enough to clear the ground under all of it, on a stone footing
  const stand = (S, x, z, dx, dz, w, d, lift = 0.06) => {
    const yaw = yawOf(dx, dz), c = Math.cos(yaw), s = Math.sin(yaw);
    let y = -1e9;
    for (const [lx, lz] of [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) y = Math.max(y, heightAt(x + lx * c + lz * s, z - lx * s + lz * c));
    const F = Site.frame(x, y + lift, z, yaw);
    S.box(F, 0, -0.75, 0, w + 0.14, 1.5, d + 0.14, 0xffffff, 0, 'stone');
    return F;
  };
  const onGround = (x, z, dx, dz, lift = 0) => Site.frame(x, heightAt(x, z) + lift, z, yawOf(dx, dz));
  // a strip of dirt street that follows the lie of the land: corners (ax, az) (bx, bz) are two ends of its centre line
  const street = (S, ax, az, bx, bz, width, col = 0x7d6c52) => {
    const F0 = Site.frame(0, 0, 0, 0), len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 7)), ux = (bx - ax) / len, uz = (bz - az) / len, px = -uz, pz = ux, m = Math.max(1, Math.round(width / 7));
    const pt = (i, j) => { const x = ax + ux * len * i / n + px * width * (j / m - 0.5), z = az + uz * len * i / n + pz * width * (j / m - 0.5); return [x, heightAt(x, z) + 0.05, z]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) S.quad('dirt', F0, pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), [i * 1.75, j * 1.75, (i + 1) * 1.75, (j + 1) * 1.75], col, true);
  };
  // a name board on two posts
  const nameBoard = (S, F, text, w = 3.4) => {
    for (const sx of [-w / 2 + 0.1, w / 2 - 0.1]) S.box(F, sx, 1.25, 0, 0.12, 2.5, 0.12, 0x5a3a26);
    for (const side of [0, Math.PI]) S.front(Site.sub(F, 0, 0, 0, side), -w / 2, 1.75, w / 2, 2.45, 0.07, (g, W, H) => { g.fillStyle = K.rgb(0xf3ecd8); g.fillRect(0, 0, W, H); g.strokeStyle = K.rgb(0x2a211a); g.lineWidth = 4; g.strokeRect(3, 3, W - 6, H - 6); K.paintLetters(g, text, W / 2, H / 2 + 1, W - 22, H * 0.64, K.rgb(0x1e1812), 'rgba(0,0,0,0.1)'); }, 0.75, 'name|' + text + '|' + w);
  };
  // a timber stop at the dead end of a laid track
  const stopAt = (S, pts, atEnd) => {
    const n = pts.length, e = atEnd ? pts[n - 1] : pts[0], q = atEnd ? pts[n - 3] : pts[2];
    K.bufferStop(S, Site.frame(e[0], e[1] - 0.16, e[2], yawOf(e[0] - q[0], e[2] - q[2])));
  };
  const person = (x, y, z, yaw, look, pose = 'stand') => folk.push({ x, y, z, yaw, look, pose });
  const rngP = mulberry32(4242);
  // who they are: men in hats and working clothes, women in long dresses, miners, railroad men
  const LOOKS = {
    man: () => ({ shirt: [0xd9d2c0, 0x8a9aa8, 0x9a6a4a, 0x6f7f6a, 0xb8a888, 0x7a5a48][rngP() * 6 | 0], pants: [0x3b3a3a, 0x4a3b2c, 0x2f3a4a, 0x5a5348][rngP() * 4 | 0], skin: [0xf0c8a0, 0xe0b184, 0xd9a066, 0xa9744f][rngP() * 4 | 0], hatStyle: rngP() < 0.8 ? 'cowboy' : 'tophat', hatColor: [0x3a2a1c, 0x5a4632, 0x1f1c1a, 0x9a8a6a][rngP() * 4 | 0], hair: 0x3a2a1c, shoes: 0x2a1f18, shortSleeve: false }),
    woman: () => ({ shirt: [0x6a4a6a, 0x4a5a7a, 0x7a3a3a, 0x3f5f4f, 0x8a7a5a][rngP() * 5 | 0], pants: 0x2a1f18, skin: [0xf0c8a0, 0xe0b184, 0xd9a066][rngP() * 3 | 0], dress: true, hatStyle: rngP() < 0.6 ? 'sunhat' : 'longhair', hatColor: [0xe8dcc0, 0x6b3a1e, 0xc9b88a][rngP() * 3 | 0], hair: [0x2a1a10, 0x6b3a1e, 0xc48a3a][rngP() * 3 | 0], shoes: 0x2a1f18, shortSleeve: false, long: true }),
    miner: () => ({ shirt: [0x7a6a58, 0x5f6a72, 0x8a7a66][rngP() * 3 | 0], pants: 0x3f3a34, skin: [0xe0b184, 0xd9a066, 0xa9744f][rngP() * 3 | 0], hatStyle: 'hardhat', hatColor: 0x6a5f50, hair: 0x2a1a10, shoes: 0x2a1f18, shortSleeve: false }),
    rail: () => ({ shirt: 0x2c3442, pants: 0x2c3442, skin: [0xf0c8a0, 0xe0b184, 0xa9744f][rngP() * 3 | 0], hatStyle: 'cap', hatColor: 0x222a36, hair: 0x3a2a1c, shoes: 0x1c1a18, shortSleeve: false }),
  };
  const anyone = () => (rngP() < 0.62 ? LOOKS.man() : LOOKS.woman());
  for (const f of env.folk || []) person(f.x, f.y ?? null, f.z, f.yaw, f.look || anyone(), f.pose || 'stand');     // people handed over by the Durango town

  // ================================================================= Durango
  {
    const S = new Site(), D = rail.place.durango, eL = D.lead, mL = D.inward;
    const yLead = D.y - SUB;
    const lead = (x, o) => { const q = rail.leadAt(x, o); return [q[0], q[2]]; };
    // ---- the engine shed over the three engine tracks: a great roof on posts, boarded in on the far side and the back ----
    {
      const [cx, cz] = lead(134, -10), F = Site.frame(cx, yLead, cz, yawOf(eL.x, eL.z));
      const sgn = (Math.cos(F.yaw) * mL.x - Math.sin(F.yaw) * mL.z) > 0 ? 1 : -1;       // which way the frame's +x lies: toward the loop (+) or away (-)
      const X = (o) => sgn * (o + 10);                                                 // a distance from the lead -> the frame's x
      const L = 31, H = 5.7, rise = 2.6, wood = 0x6b5038, red = 0x8a3f30, W = 16.2;
      for (const o of [-2.5, -7.5, -12.5, -17.5]) {
        for (let i = 0; i <= 6; i++) {
          const z = -L / 2 + L * i / 6;
          S.box(F, X(o), H / 2, z, 0.3, H, 0.3, wood);
          if (i < 6) S.beam(F, [X(o), H - 1.3, z], [X(o), H - 0.15, z + 1.2], 0.14, wood);
          if (i > 0) S.beam(F, [X(o), H - 1.3, z], [X(o), H - 0.15, z - 1.2], 0.14, wood);
        }
        S.box(F, X(o), H + 0.02, 0, 0.3, 0.34, L, wood);
      }
      for (let i = 0; i <= 6; i++) { const z = -L / 2 + L * i / 6; S.box(F, 0, H + 0.3, z, W, 0.24, 0.24, wood); S.beam(F, [X(-2.5), H + 0.3, z], [0, H + rise - 0.2, z], 0.16, wood); S.beam(F, [X(-17.5), H + 0.3, z], [0, H + rise - 0.2, z], 0.16, wood); S.box(F, 0, H + rise / 2 + 0.2, z, 0.16, rise - 0.3, 0.16, wood); }
      K.gableRoof(S, F, W, L, H + 0.36, rise, { surf: 'tin', col: 0x8d857c, over: 0.7, trim: 0xe6dfd0 });
      // the back wall (where the tracks end) and the far side wall, boarded, on stone; with their inside faces
      const xo = X(-17.5) - sgn * 0.2, zb = -L / 2 - 0.2;
      const wall2 = (ax, az, bx, bz) => { S.wall('batten', F, ax, az, bx, bz, 0.9, H + 0.36, red); S.wall('stone', F, ax, az, bx, bz, 0, 0.9, 0xffffff); S.wall('plank', F, bx, bz, ax, az, 0, H + 0.36, 0x6f6459); };
      if (sgn > 0) { wall2(xo, zb, xo, L / 2); wall2(X(-2.5) + 0.5, zb, xo, zb); S.gable('batten', F, X(-2.5) + 0.5, zb, xo, zb, H + 0.36, H + 0.36 + rise * 0.94, red); }
      else { wall2(xo, L / 2, xo, zb); wall2(xo, zb, X(-2.5) - 0.5, zb); S.gable('batten', F, xo, zb, X(-2.5) - 0.5, zb, H + 0.36, H + 0.36 + rise * 0.94, red); }
      for (let i = 0; i < 5; i++) K.sideWindow(S, F, xo - sgn * 0.01, 2.3, -L / 2 + 3.5 + i * 6, -sgn * Math.PI / 2, 1.2, 2.2, { body: red, trim: 0xe6dfd0 }, i % 2 === 0);
      // over the open front: a boarded gable with the name on it
      S.gable('batten', F, -W / 2, L / 2, W / 2, L / 2, H + 0.36, H + 0.36 + rise * 0.96, red);
      S.gable('plank', F, W / 2, L / 2 - 0.05, -W / 2, L / 2 - 0.05, H + 0.36, H + 0.36 + rise * 0.96, 0x6f6459);
      S.front(F, -3.4, H + 0.55, 3.4, H + 1.4, L / 2 + 0.06, (g, Wp, Hp) => K.paintSign(g, 0, 0, Wp, Hp, 'ENGINE HOUSE', 0xf3ecd8, 0x1e1812));
      for (const o of [-5, -10, -15]) { S.tube(F, X(o), H + rise * 0.5, -5, 0.45, 0.32, 2.0, 0x3a3835, 10, 'iron'); S.tube(F, X(o), H + rise * 0.5 + 2.0, -5, 0.55, 0.05, 0.3, 0x3a3835, 10, 'iron'); }
      S.blocker(F, xo, 0, 0.25, L / 2, H); S.blocker(F, sgn * 0, zb, W / 2, 0.25, H);
      // lamps under the roof
      for (const z of [-9, 3, 12]) for (const o of [-7.5, -12.5]) S.lamp(F, X(o), H - 0.5, z);
    }
    // ---- beside the engine tracks: the water tank, a coal heap and its bin, the sand house, the yard office ----
    { const [x, z] = lead(183, -26); K.waterTank(S, Site.frame(x, heightAt(x, z), z, yawOf(mL.x, mL.z))); }
    { const [x, z] = lead(210, -27); const F = onGround(x, z, mL.x, mL.z); K.rockPile(S, F, 4.2, 2.3, 0x2b2a2c, 5); S.box(F, 0, 1.0, -4.3, 8.5, 2.0, 0.25, 0x6b5038, 0, 'plank'); for (const sx of [-4.2, 4.2]) S.box(F, sx, 1.0, -2.2, 0.25, 2.0, 4.4, 0x6b5038, 0, 'plank'); }
    { const [x, z] = lead(232, -24); K.railShed(S, stand(S, x, z, mL.x, mL.z, 4.2, 3.6), { w: 4.2, d: 3.6, sign: 'SAND', pal: RR }); }
    { const [x, z] = lead(262, -27); K.railShed(S, stand(S, x, z, mL.x, mL.z, 6.5, 4.4), { w: 6.5, d: 4.4, sign: 'YARD OFFICE', pal: RR }); const q = lead(262, -23.6); K.lampPost(S, onGround(q[0], q[1], 1, 0), 2.6, 0); person(q[0] + mL.x * 0.8 + eL.x * 1.5, null, q[1] + mL.z * 0.8 + eL.z * 1.5, yawOf(mL.x, mL.z), LOOKS.rail(), 'hips'); }
    { const [x, z] = lead(110, -11); const F = onGround(x, z, eL.x, eL.z); K.lumber(S, F, 5, 1.6, 1.0); K.barrel(S, F, 2.2, 0.5); K.barrel(S, F, 2.9, 0.3); K.crate(S, F, -2.4, 0.4, 0.8); }
    // ---- timber stops at the end of every yard track ----
    for (const k of ['d-k1', 'd-k2', 'd-k3', 'd-k4', 'd-k5', 'd-e4']) stopAt(S, rail.lay[k], false);
    // ---- the depot at the platform, on the town side of the line ----
    {
      let ox = D.up.z, oz = -D.up.x;
      if (ox * (D.centre.x - D.sw.x) + oz * (D.centre.z - D.sw.z) > 0) { ox = -ox; oz = -oz; }      // the side away from the loop
      const yRail = rail.at(rail.platS.mid)[1], OUT = 9.7;
      const F = Site.frame(D.plat.x + ox * OUT, yRail + DECK, D.plat.z + oz * OUT, yawOf(-ox, -oz));  // its front is toward the track
      const Ld = 44, dd = 7.5;
      S.box(F, 0, -0.85, 0, Ld + 0.2, 1.7, dd + 0.2, 0xffffff, 0, 'stone');
      K.depot(S, F, { len: Ld, d: dd, centre: true, name: 'DURANGO', pal: RR, seed: 12 });
      K.platform(S, Site.sub(F, 0, -(SUB + DECK), dd / 2 + 2.0), 150, 4.0, { h: SUB + DECK });      // long enough for a ten-car train
      // the walk along the back, on the town side, with steps down to the street
      S.box(F, 0, -0.45, -dd / 2 - 1.3, Ld + 2, 0.9, 2.6, 0xb5a488, 0, 'boards');
      for (const sx of [-6, 6.5]) for (let k = 0; k < 3; k++) S.box(F, sx, -0.15 - k * 0.27, -dd / 2 - 2.8 - k * 0.34, 3.2, 0.27, 0.34, 0xa89678, 0, 'boards');
      // on the platform: name boards, lamps, benches, a baggage wagon, trunks and crates
      for (const sx of [-30, 30]) nameBoard(S, Site.sub(F, sx, 0, dd / 2 + 0.7), 'DURANGO');
      for (const sx of [-27, -14, 0, 14, 27]) K.lampPost(S, F, sx, dd / 2 + 0.5);
      for (const sx of [-9.5, 9.5, 19]) K.bench(S, F, sx, dd / 2 + 0.45);
      K.wagon(S, Site.sub(F, -22, 0, dd / 2 + 1.6, Math.PI / 2), 'flat');
      for (const [x, z, s] of [[-20.5, 1.2, 0.7], [-19.6, 1.9, 0.55], [16.5, 0.9, 0.6], [17.3, 0.8, 0.8], [17.2, 0.85, 0.5]]) K.crate(S, F, x, dd / 2 + z, s, s === 0.5 ? 0.8 : 0, x * 0.3);
      K.barrel(S, F, 23.5, dd / 2 + 0.8);
      // people waiting for the train
      const py = F.y;
      for (const [x, z, yaw, pose] of [[-12, 1.7, 0.2, 'stand'], [-10.8, 2.1, -0.5, 'talk'], [-3, 2.6, 0, 'stand'], [5, 1.5, 0.4, 'hips'], [6.2, 1.9, -2.6, 'talk'], [12.5, 2.8, 0.1, 'stand'], [22, 2.2, -0.3, 'stand'], [-25, 2.4, 0.6, 'stand'], [9.5, 0.45, 0, 'sit'], [-9.5, 0.45, 0, 'sit']]) {
        const p = Site.at(F, x, 0, dd / 2 + z); person(p[0], py, p[2], F.yaw + yaw, pose === 'sit' ? anyone() : rngP() < 0.2 ? LOOKS.rail() : anyone(), pose);
      }
    }
    sites.push(S.build(scene, addBlocker, env.addWalkable));
  }

  // ================================================================= the halts
  for (const h of rail.HALTS) {
    const S = new Site(), s0 = h.s;
    const P = (s, left) => { const q = rail.at(s), d = rail.dirAt(s); return { x: q[0] + d.z * left, z: q[2] - d.x * left, y: q[1], d, r: { x: -d.z, z: d.x } }; };
    // the platform and its shelter, on the left going up (the side the siding is on)
    {
      const a = P(s0 + 24, 4.3), F = Site.frame(a.x, a.y + DECK, a.z, yawOf(a.r.x, a.r.z));            // its front is toward the track
      K.platform(S, Site.sub(F, 0, -(SUB + DECK), 0), 36, 3.8, { h: SUB + DECK });
      const b = P(s0 + 24, 9.2), G = Site.frame(b.x, a.y + DECK, b.z, F.yaw);
      S.box(G, 0, -0.85, 0, 7.2, 1.7, 4.2, 0xffffff, 0, 'stone');
      K.railShed(S, G, { w: 7, d: 4, sign: h.name.toUpperCase(), pal: RR });
      S.box(F, 0, -0.45, -3.0, 9, 0.9, 2.4, 0xb5a488, 0, 'boards');                                     // the deck between platform and shelter
      for (const sx of [-15, 15]) nameBoard(S, Site.sub(F, sx, 0, -1.2), h.name.toUpperCase(), 3.6);
      for (const sx of [-10, 10]) K.lampPost(S, F, sx, -1.4);
      K.bench(S, F, -5.5, -1.3); K.bench(S, F, 5.5, -1.3);
      K.barrel(S, F, 12.5, -1.2); K.crate(S, F, 13.4, -1.1, 0.7);
      for (const [x, z, yaw, pose] of [[-3, 0.3, 0.1, 'stand'], [-1.8, 0.6, -0.6, 'talk'], [7, 0.2, 0.3, 'stand'], [5.5, -1.3, 0, 'sit']]) { const p = Site.at(F, x, 0, z); person(p[0], F.y, p[2], F.yaw + yaw, anyone(), pose); }
    }
    // the dock for the town's supplies, beside where a car stands in the siding
    {
      const a = P(h.sw - 100, 9.3), F = Site.frame(a.x, a.y - SUB, a.z, yawOf(a.r.x, a.r.z));
      S.box(F, 0, 0.85, 0, 18, 1.7, 3.6, 0xa89678, 0, 'boards');
      S.walkable(F, 0, 0, 9, 1.8, 1.7);                                                                 // stand on the dock
      for (let k = 0; k < 5; k++) S.box(F, 10.2 + k * 0.42, 0.72 - k * 0.3, 0, 0.42, 0.3, 2.2, 0xa89678, 0, 'boards');                      // steps at one end
      const T = Site.sub(F, 0, 1.7, 0);
      for (const [x, z, s] of [[-7, 0.4, 0.8], [-6.1, 0.5, 0.6], [-6.9, 0.45, 0.55], [-3, -0.6, 0.7], [1.5, 0.3, 0.9], [5, -0.5, 0.6]]) K.crate(S, T, x, z, s, s === 0.55 ? 0.8 : 0, x);
      for (const [x, z] of [[-4.6, 0.6], [-1.2, -0.4], [-0.5, -0.5], [3.2, 0.5], [7, 0.3]]) K.barrel(S, T, x, z);
      for (let i = 0; i < 4; i++) S.box(T, 6.2 + (i % 2) * 0.5, 0.16 + Math.floor(i / 2) * 0.3, -0.7, 0.75, 0.3, 0.45, 0xcdbf9a);
      const b = P(h.sw - 100, 14.6);
      K.railShed(S, stand(S, b.x, b.z, a.r.x, a.r.z, 6, 4.4), { w: 6, d: 4.4, sign: 'SUPPLIES', pal: RR });
      const c = P(h.sw - 84, 13.2);
      K.wagon(S, onGround(c.x, c.z, a.d.x, a.d.z), 'ore');
      const pp = Site.at(T, 2.6, 0, -0.3); person(pp[0], T.y, pp[2], T.yaw + 0.5, LOOKS.man(), 'work');
      stopAt(S, rail.lay[h.id + '-spur'], false);
    }
    // a water tank beyond the passing track, where the engines take water
    if (h.id !== 'cascade') { const a = P(s0 - 46, -(5 + 4.6)); K.waterTank(S, Site.frame(a.x, a.y - SUB, a.z, yawOf(-a.r.x, -a.r.z)), { r: 2.5, legs: 4.2, tub: 3.6 }); }
    sites.push(S.build(scene, addBlocker, env.addWalkable));
  }

  // ================================================================= Silverton
  {
    const S = new Site(), Sv = rail.place.silverton, main = rail.lay.main, O = main[main.length - 1];
    const dS = Sv.street, rS = Sv.streetRight, yR = Sv.y;
    // the town's own measure: x to the right of the street tracks (which end at 0, 0), z on up the street beyond their ends
    const W = (x, z) => [O[0] + rS.x * x + dS.x * z, O[2] + rS.z * x + dS.z * z];
    const FACE = { E: [rS.x, rS.z], W: [-rS.x, -rS.z], N: [dS.x, dS.z], S: [-dS.x, -dS.z] };
    const rng = mulberry32(1881);
    const pal = (i) => PALETTES[((i % PALETTES.length) + PALETTES.length) % PALETTES.length];
    // a store with its front line at (x, z), facing a way; returns its frame
    const shop = (x, z, face, o) => {
      const f = FACE[face], d = o.d ?? 11 + rng() * 4, w = o.w ?? 7.5;
      const [cx, cz] = W(x - (face === 'E' ? 1 : face === 'W' ? -1 : 0) * d / 2, z - (face === 'N' ? 1 : face === 'S' ? -1 : 0) * d / 2);
      const F = stand(S, cx, cz, f[0], f[1], w, d);
      (o.brick ? K.brickBlock : K.store)(S, F, { ...o, w, d, seed: (x * 13 + z * 7) | 0 });
      return F;
    };
    // ---- the dirt streets ----
    const st = (x0, z0, x1, z1, w) => { const a = W(x0, z0), b = W(x1, z1); street(S, a[0], a[1], b[0], b[1], w); };
    st(5, -206, 5, 6, 28);                           // the street the trains stand in
    st(-150, 14, 165, 14, 15);                       // the cross street at the end of the tracks
    st(6, 21, 6, 80, 13);                            // on up to the main street
    { const [sx, sz] = W(6, 40); silvertonSpawn = { x: sx, z: sz }; }   // G menu "Silverton": the open street up to Greene St
    st(-150, 88, 165, 88, 17);                       // the main street
    st(-52, 21, -52, 80, 11); st(75, 21, 75, 80, 11);
    // ---- the depot, left of the tracks, with its platform ----
    {
      const [x, z] = W(-8.7, -95), F = Site.frame(x, yR + DECK, z, yawOf(...FACE.E)), Ld = 22, dd = 7;
      S.box(F, 0, -0.85, 0, Ld + 0.2, 1.7, dd + 0.2, 0xffffff, 0, 'stone');
      K.depot(S, F, { len: Ld, d: dd, name: 'SILVERTON', pal: RR_S, seed: 31, bayX: 1.5 });
      K.platform(S, Site.sub(F, 0, -(SUB + DECK), dd / 2 + 1.5), 64, 3.0, { h: SUB + DECK });
      S.box(F, 0, -0.45, -dd / 2 - 1.2, Ld + 2, 0.9, 2.4, 0xb5a488, 0, 'boards');
      for (const sx of [-27, 27]) nameBoard(S, Site.sub(F, sx, 0, dd / 2 + 0.6), 'SILVERTON', 3.8);
      for (const sx of [-24, -12, 12, 24]) K.lampPost(S, F, sx, dd / 2 + 0.45);
      K.bench(S, F, -7, dd / 2 + 0.4); K.bench(S, F, 7.5, dd / 2 + 0.4);
      K.wagon(S, Site.sub(F, 17, 0, dd / 2 + 1.3, Math.PI / 2), 'flat');
      for (const [px, pz, yaw, pose] of [[-9, 1.4, 0.2, 'stand'], [-3, 2.0, -0.4, 'talk'], [-1.9, 1.6, 2.6, 'hips'], [10, 1.2, 0.5, 'stand'], [-7, 0.4, 0, 'sit'], [20, 1.8, -0.2, 'stand']]) { const p = Site.at(F, px, 0, dd / 2 + pz); person(p[0], F.y, p[2], F.yaw + yaw, rngP() < 0.25 ? LOOKS.rail() : anyone(), pose); }
    }
    // a water tank below the depot, timber stops at the ends of the three street tracks
    { const [x, z] = W(-8.5, -150); K.waterTank(S, Site.frame(x, heightAt(x, z), z, yawOf(...FACE.E))); }
    stopAt(S, main, true); stopAt(S, rail.lay['s-street2'], true); stopAt(S, rail.lay['s-street3'], true);
    // ---- the east side of the street the trains stand in: a row of false fronts ----
    const eastRow = [
      [-152, 8, 1, 'FEED & GRAIN', 2], [-142, 7.5, 2, 'MINERS SUPPLY CO.', 0, { balcony: true }], [-132, 7, 1, 'ASSAY OFFICE', 3], [-122.5, 8, 2, 'SALOON', 4, { sub: 'BILLIARDS', top: 'step' }],
      [-112.5, 7.5, 1, 'BARBER · BATHS', 7], [-102, 9, 2, 'HOTEL', 5, { balcony: true }], [-91.5, 7, 1, 'RESTAURANT', 1], [-81.5, 8, 2, 'DRY GOODS', 6],
      [-71.5, 7.5, 1, 'BAKERY', 3, { top: 'arch' }], [-61, 8.5, 2, 'DANCE HALL', 2, { balcony: true, top: 'step' }], [-50.5, 7, 1, 'TOBACCO', 0], [-40.5, 8, 2, 'MERCANTILE', 4],
      [-30.5, 7.5, 1, 'LAND OFFICE', 5], [-20.5, 8, 2, 'BOOTS & SHOES', 1, { balcony: true }], [-10.5, 7.5, 1, 'CANDY', 7, { top: 'arch' }],
    ];
    for (const [z, w, fl, sign, p, extra] of eastRow) shop(19.2, z, 'W', { w, floors: fl, sign, pal: pal(p), ...(extra || {}) });
    // ---- the west side, above the depot ----
    for (const [z, w, fl, sign, p, extra] of [[-56, 8, 2, 'GENERAL STORE', 3, { balcony: true }], [-46, 7, 1, 'TELEGRAPH', 6], [-36.5, 8, 2, 'BOARDING HOUSE', 0], [-26.5, 7, 1, 'MEAT MARKET', 2], [-16.5, 8, 2, 'DRUG STORE', 4, { top: 'step' }], [-6.8, 7, 1, 'PHOTOGRAPHS', 5]]) shop(-8.0, z, 'E', { w, floors: fl, sign, pal: pal(p), ...(extra || {}) });
    // ---- the cross street at the end of the tracks: its north side ----
    const northRow = [
      [-118, 8, 1, 'HARNESS & SADDLES', 6], [-108, 7.5, 2, 'HARDWARE', 1], [-98.5, 7, 1, 'LAUNDRY', 7], [-88.5, 8.5, 2, 'SALOON', 2, { top: 'step', sub: 'COLD BEER' }], [-78.5, 7, 1, 'CAFE', 3], [-68.5, 8, 2, 'FURNITURE', 4],
      [-36, 8.5, 2, 'THEATRE', 5, { top: 'arch', balcony: true }], [-26, 7, 1, 'NEWSPAPER', 0], [-16, 8, 2, 'STAGE OFFICE', 6],
      [43, 9, 2, 'HOTEL', 3, { balcony: true }], [53.5, 7.5, 1, 'ICE CREAM', 7], [63, 7, 1, 'TAILOR', 2],
      [91, 8, 2, 'CARPENTER', 6], [101, 7.5, 1, 'WATCHMAKER', 1], [111, 8, 1, 'TIN SHOP', 4],
    ];
    for (const [x, w, fl, sign, p, extra] of northRow) shop(x, 22.6, 'S', { w, floors: fl, sign, pal: pal(p), ...(extra || {}) });
    shop(24, 22.6, 'S', { brick: true, w: 12, d: 15, floors: 2, sign: 'BANK', shop: 'MINERS & MERCHANTS' });
    // its south side, clear of the tracks
    for (const [x, w, fl, sign, p] of [[-30, 7.5, 1, 'WAGON SHOP', 6], [-40, 8, 2, 'ROOMS', 2], [-66, 7.5, 1, 'SECOND HAND', 0], [-76, 7, 1, 'COBBLER', 3], [41, 8, 2, 'LODGING', 5], [51, 7.5, 1, 'GROCER', 1], [61, 7, 1, 'BATHS', 7]]) shop(x, 5.4, 'N', { w, floors: fl, sign, pal: pal(p), d: 10 });
    // ---- the main street: brick blocks and the bigger houses ----
    shop(6, 98.4, 'S', { brick: true, w: 15, d: 17, floors: 3, sign: 'TOWN HALL', shop: 'CITY OFFICES', pal: { body: 0x9a4e3c, trim: 0xd9cfbd, accent: 0x3a3028 } });
    shop(26, 98.4, 'S', { brick: true, w: 17, d: 16, floors: 3, sign: 'GRAND HOTEL', shop: 'DINING ROOM', pal: { body: 0xad5e44, trim: 0xe0d6c2, accent: 0x2c3a34 } });
    shop(-14, 98.4, 'S', { brick: true, w: 11, d: 14, floors: 2, sign: 'POST OFFICE', pal: { body: 0xa35540, trim: 0xd9cfbd, accent: 0x34404e } });
    shop(-30, 98.4, 'S', { brick: true, w: 13, d: 16, floors: 2, sign: 'OPERA HOUSE', pal: { body: 0x94503e, trim: 0xe4dac6, accent: 0x4a2a22 } });
    for (const [x, w, fl, sign, p, extra] of [[-72, 8, 2, 'MINERS HALL', 2, { top: 'step' }], [-82, 7.5, 1, 'BLACKSMITH', 6], [-92.5, 8, 2, 'CLOTHING', 4], [47, 8, 2, 'JEWELER', 0], [57, 7.5, 1, 'BOOKS', 5], [92, 8, 2, 'SURVEYOR', 3], [102, 7.5, 1, 'DOCTOR', 7], [112, 8, 1, 'SCHOOL', 7]]) shop(x, 98.4, 'S', { w, floors: fl, sign, pal: pal(p), ...(extra || {}) });
    for (const [x, w, fl, sign, p, extra] of [[-92, 8, 1, 'LIVERY OFFICE', 6], [-34, 8, 2, 'SALOON', 1, { top: 'step' }], [-24, 7.5, 1, 'CIGARS', 3], [-14, 8, 2, 'GROCERIES', 5, { balcony: true }], [26, 8, 2, 'RESTAURANT', 2], [36, 7.5, 1, 'BARBER', 7], [46, 8, 2, 'HARDWARE', 0], [56.5, 7.5, 1, 'FEED STORE', 4], [91, 8, 1, 'LUMBER CO.', 6], [101, 7.5, 1, 'PAINTS', 1]]) shop(x, 77.6, 'N', { w, floors: fl, sign, pal: pal(p), d: 11, ...(extra || {}) });
    // ---- the livery stable and its corral, the church, cabins round the edges ----
    { const [x, z] = W(-112, 70); K.barn(S, stand(S, x, z, ...FACE.N, 11, 15), { w: 11, d: 15, sign: 'LIVERY STABLE' }); const F = onGround(...W(-128, 66), ...FACE.N); K.fence(S, F, -8, -8, 8, -8); K.fence(S, F, 8, -8, 8, 8); K.fence(S, F, -8, 8, 8, 8); K.fence(S, F, -8, -8, -8, 8); }
    { const [x, z] = W(142, 116); K.church(S, stand(S, x, z, ...FACE.W, 9, 18)); }
    const cabins = [[-140, 36, 'E', 'log'], [-152, 52, 'E', 'batten'], [-138, 104, 'S', 'log'], [-126, 118, 'S', 'batten'], [-100, 122, 'S', 'log'], [-60, 124, 'S', 'clap'], [-44, 128, 'S', 'batten'], [70, 124, 'S', 'clap'], [90, 128, 'S', 'log'], [112, 126, 'S', 'batten'],
      [134, 40, 'W', 'clap'], [146, 56, 'W', 'log'], [132, 72, 'W', 'batten'], [150, 84, 'W', 'clap'], [128, -6, 'N', 'log'], [142, -14, 'N', 'batten'], [-128, -8, 'N', 'log'], [-142, -20, 'E', 'batten'], [38, -40, 'W', 'batten'], [46, -70, 'W', 'log'], [40, -104, 'W', 'clap'], [52, -128, 'W', 'log']];
    cabins.forEach(([x, z, face, kind], i) => { const [cx, cz] = W(x, z), w = 4.6 + (i % 3) * 0.6, d = 6 + (i % 2); K.cabin(S, stand(S, cx, cz, ...FACE[face], w, d), { w, d, kind, pal: pal(i + 2), seed: i + 40, porch: i % 3 === 0 }); if (i % 2 === 0) { const [qx, qz] = W(x + 5, z + 4); K.lumber(S, onGround(qx, qz, 1, 0), 2.2, 1.2, 0.7, 0x9a7a52); } });
    // ---- things in the streets: lamps, hitching rails, wagons, barrels ----
    for (let z = -150; z <= -10; z += 23) { K.lampPost(S, onGround(...W(15.6, z), 1, 0), 0, 0); }
    for (let x = -120; x <= 120; x += 30) { K.lampPost(S, onGround(...W(x, 21.4), 1, 0), 0, 0); K.lampPost(S, onGround(...W(x + 15, 79), 1, 0), 0, 0); K.lampPost(S, onGround(...W(x === -60 ? -53.25 : x, 97), 1, 0), 0, 0); }   // (-60 is the clothing store's doorway now: dsshops.js)
    for (const [x, z, face] of [[14.8, -122, 'N'], [14.8, -61, 'N'], [14.8, -20, 'N'], [-88, 20.6, 'E'], [-36, 20.6, 'E'], [43, 20.6, 'E'], [-34, 79.8, 'E'], [26, 96.4, 'E'], [-30, 96.4, 'E']]) K.hitchRail(S, onGround(...W(x, z), ...FACE[face]), 0, 0, 3.4, Math.PI / 2);
    for (const [x, z, face, kind] of [[12, 30, 'N', 'ore'], [-20, 16, 'E', 'flat'], [60, 12, 'W', 'ore'], [-70, 86, 'E', 'ore'], [40, 90, 'W', 'flat'], [-104, 16, 'E', 'ore'], [88, 16, 'W', 'flat']]) K.wagon(S, onGround(...W(x, z), ...FACE[face]), kind);
    // ---- the freight house by the freight tracks, and the deck across their ends where cars are unloaded ----
    {
      const at = (a, lat) => { const q = rail.silAt(a, lat); return [q[0], q[2]]; }, dA = Sv.into, lA = { x: -Sv.right.x, z: -Sv.right.z };
      const [x, z] = at(83, -13), F = Site.frame(x, yR - SUB, z, yawOf(-lA.x, -lA.z));                 // its dock side toward the main
      K.freightHouse(S, F, { len: 15, d: 6.5, sign: 'FREIGHT', pal: RR_S });
      const [ex, ez] = at(97.4, -10), E = Site.frame(ex, yR - SUB, ez, yawOf(dA.x, dA.z));
      S.box(E, 0, 0.52, 0, 14, 1.05, 7.4, 0xa89678, 0, 'boards');
      S.walkable(E, 0, 0, 7, 3.7, 1.05);                                                                // stand on the dock
      const T = Site.sub(E, 0, 1.05, 0);
      for (const [cx, cz, s] of [[-5.5, -1.2, 0.8], [-4.6, -1.0, 0.6], [-5.4, -1.1, 0.55], [-1, 0.6, 0.7], [2.2, -1.6, 0.9], [5.5, 0.8, 0.7], [6.3, 0.9, 0.5]]) K.crate(S, T, cx, cz, s, s === 0.55 ? 0.8 : 0, cx);
      for (const [cx, cz] of [[-2.8, -1.8], [0.6, -2.2], [1.2, -2.3], [4, 1.8], [-6.6, 2.0]]) K.barrel(S, T, cx, cz);
      for (const [cx, cz, yaw, pose] of [[-3.6, 0.6, 0.3, 'work'], [3.2, 0.2, -2.2, 'work'], [0.4, 1.6, 1.2, 'hips']]) { const p = Site.at(T, cx, 0, cz); person(p[0], T.y, p[2], T.yaw + yaw, LOOKS.man(), pose); }
      K.wagon(S, onGround(...at(70, -22), dA.x, dA.z), 'flat'); K.wagon(S, onGround(...at(62, -17), dA.x, dA.z), 'ore');
      for (const k of ['s-f1', 's-f2', 's-f3']) stopAt(S, rail.lay[k], false);
      stopAt(S, rail.lay['s-wye-south'], true);
    }
    // ---- people about the town ----
    for (const [x, z, yaw, kind, pose] of [
      [17.2, -121, -1.6, 'man', 'lean'], [17.4, -119.6, 1.4, 'man', 'talk'], [16.9, -101, -1.5, 'woman', 'stand'], [17.3, -82.5, -1.3, 'man', 'hips'], [17.1, -60, -1.6, 'woman', 'stand'], [17.5, -58.8, 1.9, 'man', 'talk'], [17.0, -40, -1.5, 'man', 'stand'], [17.2, -21, -1.7, 'woman', 'stand'],
      [-6.2, -55, 1.6, 'man', 'stand'], [-6.4, -36, 1.5, 'woman', 'stand'], [-6.1, -17, 1.4, 'man', 'hips'],
      [8, 14, 0.4, 'miner', 'stand'], [9.2, 14.6, -2.4, 'miner', 'talk'], [-12, 12, 1.0, 'man', 'stand'], [-36, 20.4, 3.1, 'woman', 'stand'], [-88, 20.2, 3.0, 'man', 'lean'], [43, 20.2, 3.2, 'man', 'stand'], [26, 19.6, 3.1, 'woman', 'stand'], [27.2, 19.4, 2.6, 'man', 'talk'],
      [4, 60, 0.2, 'miner', 'stand'], [8, 84, 1.0, 'man', 'stand'], [26, 95.6, 3.1, 'man', 'hips'], [6, 95.8, 3.0, 'woman', 'stand'], [-14, 95.6, 3.2, 'man', 'stand'], [-34, 80.4, 0.1, 'man', 'lean'], [47, 95.8, 3.1, 'woman', 'stand'], [-72, 95.6, 3.0, 'miner', 'talk'], [-70.8, 95.2, 2.2, 'miner', 'stand']]) {
      const [wx, wz] = W(x, z); person(wx, heightAt(wx, wz) + (Math.abs(x - 17.2) < 0.6 || Math.abs(x + 6.2) < 0.4 ? 0.3 : 0), wz, yawOf(dS.x, dS.z) + yaw, LOOKS[kind](), pose);
    }
    // ---- the mine, on the mountain behind the town --------------------------------------------------------
    // A stamp mill steps down a fan of waste rock at the foot of the mountain. Ore comes to it down an incline from
    // the shaft on the bench above, where the headframe and hoist house stand. Old workings dot the face, each with
    // its own streak of pale rock tipped down the slope.
    {
      const gy = env.meshHeightAt || heightAt, F0 = Site.frame(0, 0, 0, 0), WOOD = 0x5e452c;
      const P3 = (x, z, up = 0) => { const q = W(x, z); return [q[0], gy(q[0], q[1]) + up, q[1]]; };
      const across = (p, k) => [p[0] + rS.x * k, p[1], p[2] + rS.z * k];
      // waste rock tipped down the slope from (x0, z0) to (x1, z1): a strip that hugs the drawn ground and widens as it goes
      const dump = (x0, z0, x1, z1, w0, w1, col, seed) => {
        const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / 2)), m = 4, ux = (x1 - x0) / len, uz = (z1 - z0) / len;
        const pt = (i, j) => {
          const t = i / n, u = j / m - 0.5, w = (w0 + (w1 - w0) * t) * (1 + 0.16 * Math.sin(i * 1.3 + seed));
          return P3(x0 + ux * len * t - uz * w * u, z0 + uz * len * t + ux * w * u, -0.25 + 1.3 * Math.pow(Math.max(0, 1 - 4 * u * u), 0.7) * Math.min(1, 6 * t, 6 * (1 - t)));
        };
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) S.quad('rock', F0, pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), [j * 0.8, i * 0.6, (j + 1) * 0.8, (i + 1) * 0.6], col, true);
      };
      // ---- the stamp mill, four steps down the fan ----
      {
        const q = W(-80, 183), F = Site.frame(q[0], yR + 30.7, q[1], yawOf(...FACE.S));
        K.stampMill(S, F, { steps: 4, w: 18, stepD: 9, drop: 7 });
        const G = Site.sub(F, 0, -28, 31.5);                                                              // the lowest step
        for (const sx of [-5.6, 5.6]) S.box(G, sx, 4.3, 4.7, 0.2, 2.2, 0.2, WOOD);
        S.box(G, 0, 4.9, 4.72, 12.6, 1.5, 0.1, 0x3a2f26);
        S.front(G, -6.1, 4.25, 6.1, 5.55, 4.79, (g, Wp, Hp) => K.paintSign(g, 0, 0, Wp, Hp, 'SILVERTON STAMP MILL', 0xe9dfc6, 0x1e1812));
        for (const [sx, k] of [[-11.5, 0], [11.5, 2]]) { const T = Site.sub(F, sx, -7 * (k + 1), 9 * (k + 0.5) + 2.5); K.lumber(S, Site.frame(T.x, gy(T.x, T.z), T.z, T.yaw), 4.5, 1.6, 1.1, 0x9a7a52); }
      }
      // ---- the incline: a skip on rails, let down the mountain by a cable from the hoist at the top ----
      {
        const zA = 184, zB = 215.5, n = Math.round((zB - zA) / 1.5), pts = [];
        for (let i = 0; i <= n; i++) pts.push(P3(-80, zA + (zB - zA) * i / n, 1.0));
        for (let i = 0; i < n; i++) {
          for (const k of [-0.75, 0.75]) S.beam(F0, across(pts[i], k), across(pts[i + 1], k), 0.22, WOOD);
          S.beam(F0, across(pts[i], -1.0), across(pts[i], 1.0), 0.16, 0x6b5038);
          if (i % 2 === 0) for (const k of [-0.75, 0.75]) { const a = across(pts[i], k); S.beam(F0, a, [a[0], a[1] - 1.6, a[2]], 0.18, WOOD); }
          for (const k of [-0.45, 0.45]) { const a = across(pts[i], k), b = across(pts[i + 1], k); S.beam(F0, [a[0], a[1] + 0.16, a[2]], [b[0], b[1] + 0.16, b[2]], 0.07, 0x3a3835, 'iron'); }
        }
        const ia = Math.round(n * 0.42), a = pts[ia], b = pts[ia + 2], top = pts[n];
        S.beam(F0, [a[0], a[1] + 0.85, a[2]], [b[0], b[1] + 0.85, b[2]], 1.25, 0x4a4541, 'iron');                 // the skip
        S.beam(F0, [b[0], b[1] + 0.9, b[2]], [top[0], top[1] + 1.3, top[2]], 0.05, 0x2e2b28, 'iron');             // its cable
        const [hx, hz] = W(-80, 220.5);
        K.railShed(S, stand(S, hx, hz, ...FACE.S, 5.5, 4.6), { w: 5.5, d: 4.6, sign: 'HOIST', pal: { body: 0x7d6a55, trim: 0x4a3a2c, accent: 0x4a3a2c } });
      }
      // ---- on the bench above: the headframe over the shaft, the hoist house behind it, bunkhouses ----
      {
        const [x, z] = W(-56, 220.5), F = Site.frame(x, gy(x, z) - 0.1, z, yawOf(...FACE.S));
        K.headframe(S, F, { h: 15 });
        const [bx, bz] = W(-56, 235.5), B = stand(S, bx, bz, ...FACE.S, 8, 9);
        K.barn(S, B, { w: 8, d: 9, col: 0x7d6a55 });
        S.tube(B, 2.6, 4.2, -2, 0.34, 0.28, 6.5, 0x3a3835, 10, 'iron'); S.tube(B, 2.6, 10.7, -2, 0.42, 0.42, 0.22, 0x2e2b28, 10, 'iron', false);
        for (const [cx, cz, kind, i] of [[-30, 226, 'batten', 0], [-18, 232, 'log', 1], [-98, 232, 'batten', 2]]) { const [wx, wz] = W(cx, cz); K.cabin(S, stand(S, wx, wz, ...FACE.S, 5.2, 7), { w: 5.2, d: 7, kind, pal: pal(i + 5), seed: i + 70 }); }
        for (const [px, pz, yaw, pose] of [[-52, 219.5, 2.8, 'work'], [-60.5, 222.5, 0.6, 'stand'], [-78, 217.5, 3.0, 'hips']]) { const p = P3(px, pz); person(p[0], p[1], p[2], yawOf(dS.x, dS.z) + yaw, LOOKS.miner(), pose); }
      }
      // ---- waste rock: below the shaft, beside the mill, and under each old working on the face ----
      dump(-46, 214, -40, 176, 6, 15, 0x8a8478, 3);
      dump(-104, 213, -116, 178, 5, 13, 0x93835f, 8);
      // ---- old workings on the face: a timbered mouth, a deck on posts in front of it, rock tipped below ----
      for (const [x, z, col, seed] of [[-134, 195, 0x9a875f, 1], [12, 193, 0x8c7c5c, 5], [44, 197, 0x948a72, 9], [-14, 203, 0x878176, 4]]) {
        const p = P3(x, z), F = Site.frame(p[0], p[1], p[2], yawOf(...FACE.S));
        K.minePortal(S, F, { w: 2.4, h: 2.3 });
        S.box(F, 0, -0.14, 2.3, 4.4, 0.28, 4.2, 0x7a5c40, 0, 'boards');
        const feet = [];
        for (const sx of [-1.9, 1.9]) for (const sz of [0.6, 4.1]) { const c = Site.at(F, sx, -0.28, sz), f = [c[0], Math.min(c[1] - 0.4, gy(c[0], c[2]) - 0.4), c[2]]; S.beam(F0, c, f, 0.3, WOOD); feet.push([c, f]); }
        for (const [i, j] of [[0, 1], [2, 3], [1, 3]]) { const a = feet[i], b = feet[j], t = Math.min(1, 2.6 / Math.max(0.5, a[0][1] - a[1][1])); S.beam(F0, a[0], [b[0][0], b[0][1] - (b[0][1] - b[1][1]) * Math.min(1, 2.6 / Math.max(0.5, b[0][1] - b[1][1])), b[0][2]], 0.16, WOOD); S.beam(F0, b[0], [a[0][0], a[0][1] - (a[0][1] - a[1][1]) * t, a[0][2]], 0.16, WOOD); }
        K.wagon(S, Site.sub(F, 0.4, 0, 2.6, 0.2), 'ore');
        dump(x, z - 4.6, x + (seed % 3 - 1) * 3, z - 30, 3.2, 9, col, seed);
      }
      // ---- at the foot of the mill: the mine office, wagons, props for the tunnels, a heap of tailings ----
      { const [x, z] = W(-56, 138); K.railShed(S, stand(S, x, z, ...FACE.S, 6.5, 4.6), { w: 6.5, d: 4.6, sign: 'MINE OFFICE', pal: { body: 0x8a7a5c, trim: 0x4a3a2c, accent: 0x4a3a2c } }); }
      for (const [x, z, face, kind] of [[-96, 139, 'E', 'ore'], [-72, 141, 'W', 'ore'], [-88, 134, 'E', 'flat']]) K.wagon(S, onGround(...W(x, z), ...FACE[face]), kind);
      for (const [x, z, yaw] of [[-106, 143, 0.3], [-103, 139, 1.2], [-46, 146, 0.8]]) K.lumber(S, Site.frame(...P3(x, z), yaw), 4.2, 1.5, 1.0, 0x9a7a52);
      { const [x, z] = W(-64, 133); K.rockPile(S, onGround(x, z, 1, 0), 4.5, 2.2, 0x9a875f, 12); }
      for (const [x, z, yaw, pose] of [[-56, 134.6, 3.1, 'hips'], [-54.6, 134.2, 2.2, 'talk'], [-94, 141, 0.9, 'work'], [-80, 145.5, 3.0, 'stand'], [-70, 139, -1.2, 'lean']]) { const p = P3(x, z); person(p[0], p[1], p[2], yawOf(dS.x, dS.z) + yaw, LOOKS.miner(), pose); }
    }
    sites.push(S.build(scene, addBlocker, env.addWalkable));
  }

  // ================================================================= the people, one piece for each 300 m square
  if (folk.length) {
    // The townsfolk are merged by where they stand: one mesh for each 300 m square, shown only within 750 m. They
    // used to be ONE mesh for the whole railway, never skipped: 1.8 million triangles drawn from everywhere in the
    // world, facing it or not, with their shadows.
    //
    // A square's people are now MADE only when somebody comes near: nobody is posed, dressed or merged while the game
    // loads (that was 194 MB of triangles and part of the loading wait, for towns most games never reach).
    // From AHEAD metres a square is made a person at a time, one to a frame, so it is whole long before the 750 m
    // at which it is first drawn; anyone who arrives all at once (a ticket, fast travel, the map) gets the rest in
    // one go. A square nobody has been near for a while is given back, and made again on the next visit.
    const AHEAD = 1150, NOW = 790, AWAY = 1700, IDLE_MS = 20000, SHOWN = 750;
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    // one person, dressed, posed and stood in the world, as flat triangles
    const bake = (f, k) => {
      const rig = makeRig();
      dressRig(rig, f.look);
      if (f.look.long) {                                                                               // a long skirt to the ankles
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.46, 1.22, 12), CHAR_MAT);
        const g = skirt.geometry, c = new THREE.Color(f.look.shirt), cols = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < cols.length; i += 3) { cols[i] = c.r * 0.85; cols[i + 1] = c.g * 0.85; cols[i + 2] = c.b * 0.85; }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        skirt.position.y = -0.62; rig.hips.add(skirt);
      }
      const A = rig.armL, B = rig.armR, eA = A.userData.elbow, eB = B.userData.elbow;
      let drop = 0;
      if (f.pose === 'sit') { for (const l of [rig.legL, rig.legR]) { l.rotation.x = -1.5; l.userData.knee.rotation.x = 1.5; } A.rotation.x = B.rotation.x = -0.5; eA.rotation.x = eB.rotation.x = -0.8; drop = 0.62; }
      else if (f.pose === 'talk') { B.rotation.x = -0.9; eB.rotation.x = -1.2; A.rotation.x = 0.1; rig.head.rotation.y = 0.25; }
      else if (f.pose === 'hips') { A.rotation.z = -0.5; B.rotation.z = 0.5; eA.rotation.z = 1.5; eB.rotation.z = -1.5; }
      else if (f.pose === 'lean') { rig.root.rotation.x = -0.08; A.rotation.x = -0.3; eA.rotation.x = -1.6; B.rotation.x = -0.3; eB.rotation.x = -1.6; rig.legR.rotation.x = -0.25; rig.legR.userData.knee.rotation.x = 0.5; }
      else if (f.pose === 'work') { A.rotation.x = B.rotation.x = -1.0; eA.rotation.x = eB.rotation.x = -0.6; rig.chest.rotation.x = 0.2; }
      else { A.rotation.x = 0.06; B.rotation.x = -0.05; eA.rotation.x = -0.15; eB.rotation.x = -0.2; rig.head.rotation.y = (k % 5 - 2) * 0.15; }
      const size = 0.64 + (k % 7) * 0.012;
      const holder = new THREE.Group();
      rig.root.scale.setScalar(size);
      holder.add(rig.root);
      holder.position.set(f.x, gy[k] - drop * size, f.z);
      holder.rotation.y = f.yaw;
      holder.updateMatrixWorld(true);
      const parts = []; let n = 0, ni = 0;
      holder.traverse((m) => { if (m.isMesh) { const g = m.geometry; parts.push(m); n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; } });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = new Uint32Array(ni);
      let o = 0, oi = 0;
      for (const m of parts) {
        const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, first = o / 3;
        nm.getNormalMatrix(m.matrixWorld);
        for (let i = 0; i < P.count; i++, o += 3) {
          v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
          v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[o] = v.x; nor[o + 1] = v.y; nor[o + 2] = v.z;
          if (C) { col[o] = C.getX(i); col[o + 1] = C.getY(i); col[o + 2] = C.getZ(i); } else { col[o] = 0.5; col[o + 1] = 0.45; col[o + 2] = 0.4; }
        }
        if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[oi + i] = a[i] + first; oi += a.length; }   // the corners stay shared
        else { for (let i = 0; i < P.count; i++) idx[oi + i] = first + i; oi += P.count; }
        g.dispose();
      }
      return { pos, nor, col, idx };
    };
    const cells = new Map(), NONE = new THREE.BufferGeometry();
    const gy = folk.map((f) => f.y ?? heightAt(f.x, f.z));                                             // the ground under each, asked once
    folk.forEach((f, k) => {
      const key = Math.floor(f.x / 300) + ',' + Math.floor(f.z / 300);
      let c = cells.get(key); if (!c) cells.set(key, c = { who: [], box: new THREE.Box3() });
      c.who.push([f, k]); c.box.expandByPoint(v.set(f.x, gy[k], f.z)); c.box.expandByPoint(v.set(f.x, gy[k] + 1.4, f.z));
    });
    for (const c of cells.values()) {
      const ctr = c.box.getCenter(new THREE.Vector3());
      const mesh = new THREE.Mesh(NONE, CHAR_MAT);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.noCull = true;
      const lod = new THREE.LOD(), slot = new THREE.Group();
      lod.position.copy(ctr); lod.addLevel(slot, 0); lod.addLevel(new THREE.Object3D(), SHOWN);
      let bits = [], made = false, lastStep = 0, lastNear = 0;
      const whole = () => {                                                                            // every person is baked: one mesh of them all
        let n = 0, ni = 0; for (const b of bits) { n += b.pos.length; ni += b.idx.length; }
        const geo = new THREE.BufferGeometry();
        for (const [from, to] of [['pos', 'position'], ['nor', 'normal'], ['col', 'color']]) {
          const all = new Float32Array(n); let o = 0;
          for (const b of bits) { all.set(b[from], o); o += b[from].length; }
          geo.setAttribute(to, new THREE.BufferAttribute(all, 3));
        }
        { const all = new Uint32Array(ni); let o = 0, first = 0;
          for (const b of bits) { const a = b.idx; for (let i = 0; i < a.length; i++) all[o + i] = a[i] + first; o += a.length; first += b.pos.length / 3; }
          geo.setIndex(new THREE.BufferAttribute(all, 1)); }
        geo.translate(-ctr.x, -ctr.y, -ctr.z);
        geo.computeBoundingSphere();
        mesh.geometry = geo; slot.add(mesh); bits = []; made = true;
      };
      const flat = lod.update;
      lod.update = function (camera) {                                                                 // the renderer calls this for every camera that draws the world
        flat.call(this, camera);
        const now = performance.now(), d = v.setFromMatrixPosition(camera.matrixWorld).distanceTo(ctr);
        if (d < AWAY) lastNear = now;
        if (made) {
          if (now - lastNear > IDLE_MS) { slot.remove(mesh); mesh.geometry.dispose(); mesh.geometry = NONE; made = false; }
          return;
        }
        if (d < NOW) { while (bits.length < c.who.length) bits.push(bake(...c.who[bits.length])); whole(); }
        else if (d < AHEAD) {
          if (now - lastStep > 6) { bits.push(bake(...c.who[bits.length])); lastStep = performance.now(); if (bits.length === c.who.length) whole(); }
        } else if (bits.length && now - lastNear > IDLE_MS) bits = [];
      };
      lod.userData.dsFolk = { count: c.who.length, made: () => made, baked: () => bits.length };
      scene.add(lod);
    }
  }
  return { sites, silvertonSpawn, setNight(k) { for (const s of sites) s.setNight(k); } };
}
