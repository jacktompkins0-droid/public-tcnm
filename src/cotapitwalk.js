// cotapitwalk.js — the PIT WALK at the Circuit of the Americas (the owner's ask, 9 Dec 2026: "a time where teams do pit
// stop practice and are getting ready. During this time anyone can go and walk the main straight and the pitlane. Ropes
// can be put up to keep people from getting to the paddock and people still on track after when they were supposed to
// leave get respawned at the main fan zone.")
//
// When (cotaweekend.js PIT_WALK): Friday 12:30 to 1:45 PM on the game clock, between Practice 1 and Practice 2, and only
// once every F1 and support car is back in its garage.
//
//   - THE GATE: a double gate in the catch fence in front of the main grandstand, by the start line (a 26..38). Shut and
//     solid the rest of the weekend; the leaves swing open for the pit walk. An arch over it says PIT WALK and a board
//     beside it says OPEN / CLOSED and when the next one is.
//   - THE WALK: the main straight from the west end of the grandstand to just past the start gantry (a -450..70) and the
//     pit lane's fast lane, through three openings in the pit wall (cota.js leaves them; the wall is solid elsewhere).
//   - THE ROPES: chrome stanchions with red ropes, put up only for the pit walk: along the pit lane (n 28.5) so the teams'
//     boxes and garages (and the paddock behind them) stay theirs, and across the track and pit lane at both ends.
//   - PIT STOP PRACTICE: every team pushes one of its cars out of the garage into its box and practises stops over and
//     over: the car is pushed in, the crew run to the wheels, the jacks lift it, wheels change, it drops, they push it
//     back for the next go. The four crews nearest you are people (a pool of 28 mechanics); the cars are the race cars.
//   - CLOSING: a last call at 1:30; at 1:45 the gate shuts, the ropes come down, the cars go back in, and anyone still on
//     the straight or in the pit lane is walked back to the fan zone (main.js calls guard()).
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, heightAt } from './world.js';
import { makeRig, dressRig, animateHuman, settleHuman } from './gfx/human.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// where things are, in the straight's measure (cotalayout.js: a along it, n across it)
export const PIT_WALK_AREA = { a0: -450, a1: 70, n0: -21.6, rope: 28.5 };
export const PIT_WALK_GATE = { a0: 26, a1: 38 };
export const PIT_WALL_GAPS = [-395, -235, -75];              // (3 m openings in the pit wall, cota.js)
const CREW_SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
const CYCLE = 20;                                             // seconds of one practice stop, push in to push back

function wordsTex(lines, bg, fg, w = 512, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const draw = (ls) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const rows = [].concat(ls), rh = h / rows.length;
    rows.forEach((t, k) => { let size = Math.round(rh * (k === 0 ? 0.62 : 0.5)); g.font = `bold ${size}px "Segoe UI", Verdana, sans-serif`; while (g.measureText(t).width > w * 0.92 && size > 10) { size -= 2; g.font = `bold ${size}px "Segoe UI", Verdana, sans-serif`; } g.fillText(t, w / 2, rh * (k + 0.5) + 2); });
  };
  draw(lines);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.redraw = (ls, b2, f2) => { if (b2) bg = b2; if (f2) fg = f2; draw(ls); t.needsUpdate = true; };
  return t;
}
function plate(w, h, tex, x, y, z, yaw, parent) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = yaw; parent.add(m); return m;
}
function chainTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.strokeStyle = 'rgba(200,205,212,0.95)'; g.lineWidth = 1.4;
  for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16 + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k * 16 + 64, 0); g.lineTo(k * 16, 64); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// o: { A, trackY, YAW, GPITCH, race, gap (cotacircuit fences.gaps entry for the gate), fanZone: { x, z } }
export function buildCotaPitWalk(root, o) {
  const { A, trackY, YAW, GPITCH, race } = o;
  const group = new THREE.Group(); root.add(group);
  const fx = Math.sin(YAW), fz = Math.cos(YAW);                 // +a in world x, z
  const toAN = (() => { const [x0, z0] = A(0, 0), [x1, z1] = A(1, 0), [x2, z2] = A(0, 1); const ax = x1 - x0, az = z1 - z0, nx = x2 - x0, nz = z2 - z0;
    return (x, z) => [(x - x0) * ax + (z - z0) * az, (x - x0) * nx + (z - z0) * nz]; })();
  const out = { group, open: false, onTrack: false };

  // ================================================================ THE GATE
  const gate = (() => {
    const gp = o.gap, from = gp.from, to = gp.to;
    const w = Math.hypot(to.x - from.x, to.z - from.z), yawG = Math.atan2(to.x - from.x, to.z - from.z);   // +z of a frame at this yaw runs from -> to
    const y0 = Math.min(from.y, to.y), H = gp.wallH + gp.meshH;
    const parts = [];
    const P = (t, side, y) => ({ x: from.x + (to.x - from.x) * t + Math.cos(yawG) * side, y, z: from.z + (to.z - from.z) * t - Math.sin(yawG) * side });
    // two tall posts and an arch beam over the gap
    for (const t of [0, 1]) { const p = P(t, 0, y0 + 2.9); parts.push({ geo: B(0.5, 5.8 + 0.4, 0.5), color: 0x5a5f66, x: p.x, y: p.y - 0.2, z: p.z, ry: yawG }); }
    { const p = P(0.5, 0, y0 + 5.6); parts.push({ geo: B(0.45, 0.45, w + 0.5), color: 0x5a5f66, x: p.x, y: p.y, z: p.z, ry: yawG }); }
    // a low kerb across the opening (the wall's own concrete, cut down to a step you walk over)
    { const p = P(0.5, 0, y0 + 0.04); parts.push({ geo: B(0.55, 0.08, w), color: 0xdedfda, x: p.x, y: p.y, z: p.z, ry: yawG }); }
    group.add(new THREE.Mesh(mergeParts(parts), PART_MAT));
    // the arch's sign, both faces
    { const tex = wordsTex(['PIT WALK', 'FRIDAY 12:30 – 1:45 PM'], '#c8102e', '#ffffff', 1024, 192), p = P(0.5, 0, y0 + 6.55);
      for (const f of [-1, 1]) { const m = plate(w * 0.9, 1.5, tex, p.x + Math.cos(yawG) * f * 0.24, p.y, p.z - Math.sin(yawG) * f * 0.24, yawG + f * Math.PI / 2, group); m.material.side = THREE.FrontSide; } }
    // the two leaves: steel frame + chain-link, hinged at the posts, swing out (away from the track)
    const meshMat = new THREE.MeshLambertMaterial({ map: chainTex(), transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide, color: 0xd5d9de });
    const leafW = w / 2 - 0.3, leafH = H - 0.2;
    const leaves = [0, 1].map((k) => {
      const hinge = new THREE.Group(), p = P(k, 0, y0);
      hinge.position.set(p.x, p.y, p.z); hinge.rotation.y = yawG; group.add(hinge);
      const dir = k ? -1 : 1, frame = [];
      for (const yy of [0.15, leafH / 2, leafH]) frame.push({ geo: B(0.08, 0.08, leafW), color: 0x8b9199, x: 0, y: yy, z: dir * (leafW / 2 + 0.25), ry: 0 });
      for (const zz of [0.25, 0.25 + leafW]) frame.push({ geo: B(0.08, leafH, 0.08), color: 0x8b9199, x: 0, y: leafH / 2 + 0.05, z: dir * zz, ry: 0 });
      hinge.add(new THREE.Mesh(mergeParts(frame), PART_MAT));
      const g2 = new THREE.PlaneGeometry(leafW, leafH - 0.15); g2.rotateY(Math.PI / 2); g2.translate(0, leafH / 2 + 0.05, dir * (leafW / 2 + 0.25));
      const uv = g2.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * leafW / 0.8, uv.getY(i) * leafH / 0.8);
      hinge.add(new THREE.Mesh(g2, meshMat));
      return { hinge, dir };
    });
    // the board beside it, on the grandstand side
    // which way is "out" (away from the track): the side of the gate line farther from the straight's middle
    const [, nFrom] = toAN(from.x, from.z), [, nPlus] = toAN(from.x + Math.cos(yawG), from.z - Math.sin(yawG));
    const outward = nPlus < nFrom ? 1 : -1;                    // + frame x is outward when it lowers n (the grandstand side is -n)
    const bp = P(-0.25, outward * 1.6, y0);
    const boardTex = wordsTex(['PIT WALK CLOSED', 'NEXT: FRIDAY 12:30 PM'], '#1b1d22', '#ffffff', 512, 192);
    { const legs = []; for (const s of [-0.8, 0.8]) legs.push({ geo: B(0.1, 2.2, 0.1), color: 0x5a5f66, x: bp.x + Math.sin(yawG) * s, y: bp.y + 1.1, z: bp.z + Math.cos(yawG) * s, ry: yawG }); group.add(new THREE.Mesh(mergeParts(legs), PART_MAT)); }
    const board = plate(2.0, 0.75, boardTex, bp.x - Math.cos(yawG) * outward * 0.06, bp.y + 1.85, bp.z + Math.sin(yawG) * outward * 0.06, yawG + (outward > 0 ? Math.PI / 2 : -Math.PI / 2), group);
    board.material.side = THREE.FrontSide;
    // a marshal in orange by the gate (on the outside)
    const marshal = makeRig(); dressRig(marshal, { shirt: 0xff6a13, pants: 0x1d2027, skin: CREW_SKIN[1], hatStyle: 'cap', hatColor: 0xff6a13, hair: 0x3a2a1c, shoes: 0x111111, shortSleeve: true });
    marshal.root.scale.setScalar(0.64);
    const mg = new THREE.Group(); mg.add(marshal.root); { const p = P(1.08, outward * 1.4, y0); mg.position.set(p.x, heightAt(p.x, p.z), p.z); } mg.rotation.y = yawG + (outward > 0 ? Math.PI / 2 : -Math.PI / 2); group.add(mg);
    animateHuman(marshal, { speed: 0 }, 0);
    // solid while shut
    const mid = P(0.5, 0, 0);
    const blocker = addBlocker(mid.x, mid.z, yawG, 0.45, w / 2, y0 + H);
    const outside = P(0.5, outward * 4, 0);
    return { leaves, blocker, topY: y0 + H, board, boardTex, marshal, open: 0, x: mid.x, z: mid.z, outside: { x: outside.x, z: outside.z }, w, yawG, outward, shown: '' };
  })();
  out.gate = gate;

  // ================================================================ THE PIT WALL OPENINGS' little gate posts (always there)
  {
    const parts = [];
    for (const a of PIT_WALL_GAPS) for (const s of [-1.6, 1.6]) { const [x, z] = A(a + s, 19.4); parts.push({ geo: B(0.12, 1.5, 0.12), color: 0xc8102e, x, y: trackY(a) + 0.75, z, ry: YAW }); }
    group.add(new THREE.Mesh(mergeParts(parts), PART_MAT));
  }

  // ================================================================ THE ROPES (only up for the pit walk)
  const ropes = (() => {
    const g = new THREE.Group(); g.visible = false; group.add(g);
    const posts = [], ropeParts = [], blockers = [];
    const RH = 0.95;                                            // rope height at the posts
    const line = (pts) => {                                     // pts: [[a, n], ...] a straight run; a post every ~2.5 m
      const [a0, n0] = pts[0], [a1, n1] = pts[1], len = Math.hypot(a1 - a0, n1 - n0), k = Math.max(1, Math.round(len / 2.5));
      let prev = null;
      for (let i = 0; i <= k; i++) {
        const a = a0 + (a1 - a0) * i / k, n = n0 + (n1 - n0) * i / k, [x, z] = A(a, n), y = Math.max(heightAt(x, z), trackY(a) - 0.06) + 0.12;
        posts.push([x, y, z]);
        if (prev) {                                             // the rope: a few straight pieces sagging between the posts
          const S = 4;
          for (let j = 0; j < S; j++) {
            const t0 = j / S, t1 = (j + 1) / S, sag = (t) => -0.16 * 4 * t * (1 - t);
            const p0 = [prev[0] + (x - prev[0]) * t0, prev[1] + (y - prev[1]) * t0 + RH + sag(t0), prev[2] + (z - prev[2]) * t0];
            const p1 = [prev[0] + (x - prev[0]) * t1, prev[1] + (y - prev[1]) * t1 + RH + sag(t1), prev[2] + (z - prev[2]) * t1];
            const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2], l = Math.hypot(dx, dy, dz);
            const geo = new THREE.CylinderGeometry(0.022, 0.022, l, 6); geo.rotateX(Math.PI / 2);
            geo.rotateX(-Math.atan2(dy, Math.hypot(dx, dz))); geo.rotateY(Math.atan2(dx, dz));
            ropeParts.push({ geo, color: 0xc8102e, x: (p0[0] + p1[0]) / 2, y: (p0[1] + p1[1]) / 2, z: (p0[2] + p1[2]) / 2 });
          }
        }
        prev = [x, y, z];
      }
      const [cx, cz] = A((a0 + a1) / 2, (n0 + n1) / 2), yaw = Math.atan2(...(() => { const [xa, za] = A(a0, n0), [xb, zb] = A(a1, n1); return [xb - xa, zb - za]; })());
      const b = addBlocker(cx, cz, yaw, 0.25, len / 2 + 0.2, trackY((a0 + a1) / 2) + 1.1); b.topY = -Infinity; blockers.push(b);
    };
    const R = PIT_WALK_AREA;
    line([[R.a0, R.rope], [R.a1, R.rope]]);                    // along the pit lane: the teams' side
    for (const a of [R.a0, R.a1]) { line([[a, R.n0 + 0.4], [a, 18.9]]); line([[a, 19.9], [a, R.rope]]); }   // across the track, and the pit lane (the pit wall between)
    // stanchions: a chrome post on a round black foot
    const post = new THREE.CylinderGeometry(0.03, 0.03, RH + 0.05, 10); post.translate(0, (RH + 0.05) / 2, 0);
    const foot = new THREE.CylinderGeometry(0.17, 0.19, 0.05, 16); foot.translate(0, 0.025, 0);
    const knob = new THREE.SphereGeometry(0.05, 10, 6); knob.translate(0, RH + 0.06, 0);
    const mk = (geo, col) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: col }), posts.length); const m4 = new THREE.Matrix4(); posts.forEach(([x, y, z], i) => { m4.makeTranslation(x, y - 0.12, z); m.setMatrixAt(i, m4); }); g.add(m); };
    mk(post, 0xd8dce2); mk(foot, 0x1b1d22); mk(knob, 0xd8dce2);
    g.add(new THREE.Mesh(mergeParts(ropeParts), PART_MAT));
    // little signs on the ropes
    const signs = [];
    const teamTex = wordsTex(['TEAM AREA', 'PLEASE STAY BEHIND THE ROPE'], '#1b1d22', '#ffffff', 512, 160);
    const endTex = wordsTex(['PIT WALK ENDS HERE', 'PLEASE TURN BACK'], '#c8102e', '#ffffff', 512, 160);
    for (let a = R.a0 + 40; a < R.a1 - 10; a += 80) { const [x, z] = A(a, R.rope - 0.05); signs.push(plate(0.9, 0.28, teamTex, x, trackY(a) + 0.82, z, YAW - Math.PI / 2, g)); }
    for (const a of [R.a0, R.a1]) for (const n of [-6, 8, 24]) { const [x, z] = A(a + (a < 0 ? 0.05 : -0.05), n); signs.push(plate(0.9, 0.28, endTex, x, trackY(a) + 0.82, z, YAW + (a < 0 ? Math.PI : 0), g)); }
    return { g, blockers };
  })();

  // ================================================================ PIT STOP PRACTICE
  const NT = Math.round(480 / GPITCH);
  const rng = mulberry32(9122026);
  const teams = [];
  for (let t = 0; t < NT; t++) {
    const car = race.cars.find((c) => c.teamIndex === t && !c.mate) || race.cars.find((c) => c.teamIndex === t);
    teams.push({ t, car, boxA: -480 + GPITCH / 2 + t * GPITCH - 9, phase0: rng() * CYCLE, out: 0, pose: null });
  }
  const BOX_N = 33, BACK = 12;                                  // the car stops at the box; it is pushed back 12 m for each go
  const ease = (u) => u * u * (3 - 2 * u);
  const lerpAng = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
  // where the practice car is at time u (0..CYCLE) of its cycle: { a, lift }
  function carAt(T, u) {
    if (u < 3) return { a: T.boxA - BACK * (1 - ease(u / 3)), lift: 0 };                 // pushed in
    if (u < 6.2) return { a: T.boxA, lift: u > 3.5 && u < 6 ? Math.min(1, (u - 3.5) / 0.25, (6 - u) / 0.25) * 0.07 : 0 };   // the stop
    if (u < 7.2) return { a: T.boxA, lift: 0 };
    if (u < 15.2) return { a: T.boxA - BACK * ease((u - 7.2) / 8), lift: 0 };          // pushed back
    return { a: T.boxA - BACK, lift: 0 };
  }
  // the pose the race car is drawn at (cota.js asks for each car), or null to leave it where the race has it
  out.pose = (c) => {
    const T = teams[c.teamIndex];
    if (!T || T.car !== c || T.out <= 0) return null;
    return T.pose;
  };
  // crew: 7 to a team (four on the wheels, a jack at each end, the lollipop man), for the four teams nearest you
  const CREW_PER = 7, CREW_TEAMS = 4;
  const crew = [];
  for (let i = 0; i < CREW_PER * CREW_TEAMS; i++) {
    const rig = makeRig(), g = new THREE.Group(); g.add(rig.root); rig.root.scale.setScalar(0.64);
    g.visible = false; g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); group.add(g);
    crew.push({ rig, g, team: -1, role: i % CREW_PER, x: 0, z: 0, yaw: 0, dressed: -1 });
  }
  const dress = (p, T) => {
    const c = T.car, shirt = c.colors[0] === 0xf4f4f4 || c.colors[0] === 0xffffff ? 0x1b1d22 : c.colors[0];
    const cap = c.colors[1] === 0xf4f4f4 || c.colors[1] === 0xf2f2f2 ? shirt : c.colors[1];
    dressRig(p.rig, { shirt, pants: 0x1a1c20, skin: CREW_SKIN[(p.role + T.t) % 4], hatStyle: 'cap', hatColor: cap, hair: 0x2a1a10, shoes: 0x111111, shortSleeve: true });
    p.dressed = T.t;
  };
  // where crew member `role` wants to be at time u, and whether they are bent over working
  function crewTarget(T, role, u, carA) {
    const ready = () => A(T.boxA + (role - 3) * 1.2, 41.2);                            // lined up at the garage mouth
    const wheel = (r, off = 0) => A(carA + (r < 2 ? 1.55 : -1.65), BOX_N + (r % 2 ? 1 : -1) * (1.25 + off));
    if (role < 4) {                                                                  // the wheel men
      if (u < 2.4) return [ready(), false];
      if (u < 6.3) return [wheel(role, u > 2.9 ? 0.35 : 0.9), u > 3.2 && u < 6.0];
      if (u < 15.2) return [wheel(role, 0.5), u > 7.2];                            // hands on the car, pushing it back
      return [ready(), false];
    }
    if (role === 4) { if (u < 2.6 || u > 15.2) return [ready(), false]; return [A(carA + 3.4, BOX_N), u > 3.2 && u < 6.1]; }   // front jack
    if (role === 5) { if (u < 2.6 || u > 15.2) return [ready(), false]; return [A(carA - 3.3, BOX_N), u > 3.2 && u < 6.1]; }   // rear jack
    return [A(T.boxA + 4.6, BOX_N - 2.4), false];                                    // the lollipop man, in front of the box
  }

  // ================================================================ the state, every frame
  let wasOpen = false;
  function drawBoard(W) {
    const pw = W && W.pitWalk, fmt = W ? W.fmtHour : null;
    let lines, bg;
    if (pw && pw.open) { lines = [pw.lastCall ? 'LAST CALL' : 'PIT WALK OPEN', 'UNTIL ' + (fmt ? fmt(pw.e.to) : '')]; bg = pw.lastCall ? '#c27a00' : '#16823a'; }
    else if (pw) { lines = ['PIT WALK', 'OPENING SOON']; bg = '#c27a00'; }
    else { const nx = W && W.nextPitWalk; lines = ['PIT WALK CLOSED', nx ? 'NEXT: ' + ['FRIDAY', 'SATURDAY', 'SUNDAY'][nx.day - 1] + ' ' + (fmt ? fmt(nx.from) : '') : '']; bg = '#1b1d22'; }
    const key = lines.join('|');
    if (key !== gate.shown) { gate.shown = key; gate.boardTex.redraw(lines, bg, '#ffffff'); }
  }
  out.update = (dt, near, W, cam) => {
    const pw = W && W.pitWalk, open = !!(pw && pw.open);
    out.open = open; out.lastCall = !!(pw && pw.lastCall); out.window = !!pw;
    if (open !== wasOpen) { wasOpen = open; ropes.g.visible = open; for (const b of ropes.blockers) b.topY = open ? trackY(0) + 1.1 : -Infinity; }
    // the gate
    const want = open ? 1 : 0;
    gate.open += Math.sign(want - gate.open) * Math.min(Math.abs(want - gate.open), dt * 0.6);
    gate.blocker.topY = gate.open > 0.9 ? -Infinity : gate.topY;
    const sw = ease(gate.open) * Math.PI * 0.5;
    for (const L of gate.leaves) L.hinge.rotation.y = gate.yawG + L.dir * gate.outward * sw;
    if (near) drawBoard(W);
    // the practice cars: out of the garage while the pit walk is open, back in once it shuts (pushed, not snapped)
    const clock = performance.now() / 1000;
    for (const T of teams) {
      const c = T.car; if (!c) continue;
      const parked = c.gar && c.gar.mode === 'parked';
      T.out = open && parked ? Math.min(1, T.out + dt / 8) : Math.max(0, T.out - dt / 8);
      if (!parked) T.out = 0;
      if (T.out <= 0) { T.pose = null; continue; }
      const u = (((clock + T.phase0) % CYCLE) + CYCLE) % CYCLE, st = carAt(T, T.out < 1 ? CYCLE - 0.1 : u);   // (pushed out to the start mark first)
      T.u = T.out < 1 ? -1 : u; T.carA = st.a;
      const [bx, bz] = A(st.a, BOX_N), k = ease(T.out);
      T.pose = { x: c.x + (bx - c.x) * k, z: c.z + (bz - c.z) * k, y: (c.y ?? trackY(st.a)) + ((trackY(st.a) - (c.y ?? trackY(st.a))) * k), yaw: lerpAng(c.yaw, YAW, k), lift: st.lift * k };
    }
    // the crews, for the four teams nearest the camera
    if (!near || !cam || !teams.some((T) => T.out > 0)) { for (const p of crew) p.g.visible = false; return; }
    const [ca, cn] = toAN(cam.x, cam.z);
    const close = teams.filter((T) => T.out >= 1 && Math.abs(cn - 30) < 260).sort((p, q) => Math.abs(p.boxA - ca) - Math.abs(q.boxA - ca)).slice(0, CREW_TEAMS);
    // keep a team's crew where it was (only swap the ones that moved off the list)
    const slots = []; for (let k = 0; k < CREW_TEAMS; k++) slots.push(crew.slice(k * CREW_PER, (k + 1) * CREW_PER));
    const used = new Set(), free = [];
    for (const s of slots) { const t = s[0].team, T = close.find((q) => q.t === t); if (T) used.add(T.t); else free.push(s); }
    for (const T of close) if (!used.has(T.t) && free.length) { const s = free.shift(); for (const p of s) { p.team = T.t; if (p.dressed !== T.t) dress(p, T); const [x, z] = crewTarget(T, p.role, T.u, T.carA)[0]; p.x = x; p.z = z; } }
    for (const s of free) for (const p of s) { p.team = -1; p.g.visible = false; }
    for (const p of crew) {
      if (p.team < 0) continue;
      const T = teams[p.team];
      if (!close.includes(T)) { p.g.visible = false; continue; }
      const [[tx, tz], bent] = crewTarget(T, p.role, T.u, T.carA);
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      let speed = 0;
      if (d > 0.08) { speed = d > 1.5 ? 5.5 : Math.max(1.2, d * 3); const step = Math.min(d, speed * dt); p.x += dx / d * step; p.z += dz / d * step; }
      if (d > 0.4) p.yaw = Math.atan2(dx, dz);
      else if (p.role === 6) p.yaw = YAW + Math.PI;                                // the lollipop man faces the car coming in
      else { const [cx, cz] = A(T.carA, BOX_N); p.yaw = Math.atan2(cx - p.x, cz - p.z); }
      p.g.position.set(p.x, heightAt(p.x, p.z), p.z); p.g.rotation.y = p.yaw; p.g.visible = true;
      if (speed > 0.6) animateHuman(p.rig, { speed }, dt);
      else {
        settleHuman(p.rig, dt);
        if (bent) { p.rig.chest.rotation.x = 0.55; p.rig.armL.rotation.x = -1.1; p.rig.armR.rotation.x = -1.1; for (const L of [p.rig.legL, p.rig.legR]) { L.rotation.x = -0.5; L.userData.knee.rotation.x = 0.9; L.userData.ankle.rotation.x = -0.4; } p.rig.root.position.y = -0.12; }
        else if (p.role === 6 && T.u > 0.5 && T.u < 6.2) { p.rig.armR.rotation.x = -1.4; }                                   // the lollipop held out
      }
    }
  };

  // ================================================================ GUARD: who is inside, and walking them back out
  // inside the pit walk area: on the straight or in the pit lane (not on the footbridge, not in the stands)
  out.inside = (x, y, z) => {
    const [a, n] = toAN(x, z), R = PIT_WALK_AREA;
    return a > R.a0 - 2 && a < R.a1 + 2 && n > R.n0 - 0.3 && n < 44 && Math.abs(y - trackY(a)) < 3.5;
  };
  let toasted = '', lastMove = 0;
  out.guard = (p, api) => {
    const inside = out.inside(p.x, p.y, p.z), now = performance.now();
    out.onTrack = inside;
    if (out.open) {
      const nearGate = Math.hypot(p.x - gate.x, p.z - gate.z) < 45;
      if (nearGate && !inside && toasted !== 'open') { toasted = 'open'; api.toast('🏁 Pit walk open! Walk through the gate to the main straight and the pit lane. The teams are practising pit stops.', 7000); }
      if (inside && out.lastCall && toasted !== 'last') { toasted = 'last'; api.toast('📣 Last call: the pit walk closes soon. Please head back out through the gate by the start line.', 7000); }
      return false;
    }
    if (!inside) { if (!out.window) toasted = ''; return false; }
    // closed (or the cars are coming): back to the fan zone
    const f = o.fanZone; api.moveTo(f.x, heightAt(f.x, f.z) + 0.1, f.z);
    if (now - lastMove > 4000) { lastMove = now; api.toast('🚩 The pit walk is over and the track is closed. A marshal walked you back to the fan zone.', 7000); }
    return true;
  };
  return out;
}
