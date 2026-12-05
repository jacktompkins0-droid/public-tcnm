// dev/airport/lib.js — helpers that run INSIDE the loaded game page (window.AT), used by the scripted airport trips.
// Loaded with `node dev/airport/session.mjs js dev/airport/lib.js`. Nothing here is part of the game.
//
// The player is moved the way the game moves it (Player.updateWalk: real walls, real floors), along a path found on a
// 1 m grid of spots the game's own collision says you can stand on. So "walked from the curb to the gate" means there
// really is a way through on foot, and a hole in a floor or a wall across a doorway shows up as a failed walk.
(() => {
  const T = window.TCNM;
  const AT = window.AT = { toasts: [], log: [] };
  window.__tcnmFreeze = true;                 // the test drives every frame by hand
  window.__tcnmNoRender = true;

  // ---- toasts: everything the game tells the player ----
  const toastEl = document.getElementById('hud-toast');
  {                                            // (every write to the toast, even two in one frame)
    const d = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
    Object.defineProperty(toastEl, 'textContent', { configurable: true, get() { return d.get.call(this); }, set(v) { if (v) AT.toasts.push(String(v)); d.set.call(this, v); } });
  }
  AT.takeToasts = () => { const t = AT.toasts.slice(); AT.toasts.length = 0; return t; };
  AT.lastToast = () => AT.toasts[AT.toasts.length - 1] || '';

  // ---- frames ----
  AT.frames = (n = 1, dt = 1 / 30) => { window.__tcnmDt = dt; for (let i = 0; i < n; i++) { T.scene.updateMatrixWorld(true); T.step(); } };
  AT.pos = () => { const p = T.player.group.position; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }; };
  AT.prompt = () => { AT.frames(1); return T.getNearest() || ''; };
  // press E on whatever the game is offering; gives back the prompt that was showing and what it said
  AT.pressE = () => {
    const label = AT.prompt();
    const before = AT.toasts.length;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true }));
    AT.frames(2);
    return { label, said: AT.toasts.slice(before) };
  };

  // ---- standing and walking ----
  const P = T.player;
  // can you stand at (x, z) at about height y? (the game's blockers push you out of solid things)
  function standable(x, z, y) {
    const p = P.group.position, hv = P._hv;
    const sx = p.x, sy = p.y, sz = p.z, og = P.onGround, vy = P.vel.y;
    if (hv) hv.set(0, 0);
    p.set(x, y, z); P.onGround = true;
    P.updateWalk(1e-4, 0, 0, false, false);
    const ok = Math.hypot(p.x - x, p.z - z) < 0.02 && Math.abs(p.y - y) < 0.7 && P.onGround;
    const gy = p.y;
    p.set(sx, sy, sz); P.onGround = og; P.vel.y = vy;
    return ok ? gy : null;
  }
  AT.standable = standable;
  // put the player down at (x, z) on the floor nearest height y (default: whatever is there)
  AT.place = (x, z, y) => { P.spawn(x, z); if (y != null) P.group.position.y = T.groundHeightAt(x, z, y + 0.5); P.vel.set(0, 0, 0); P.onGround = true; if (P._hv) P._hv.set(0, 0); if (T.mode !== 'walk') T.setMode('walk'); AT.frames(2); return AT.pos(); };

  // a way on foot from where you are to (tx, tz): breadth-first over a 1 m grid, 8 directions, at most `reach` metres out
  // The grid is lined up on the target, so a slot 1.2 m wide (a security lane, a doorway) is found when you aim at its middle.
  function findPath(tx, tz, reach = 420, near = 1.01) {
    const p0 = P.group.position, S = 1;
    const key = (i, j) => (i + 2048) * 4096 + (j + 2048);
    const yAt = new Map(), from = new Map();
    const y0 = standable(p0.x, p0.z, p0.y) ?? p0.y;
    const si = Math.floor(p0.x - tx), sj = Math.floor(p0.z - tz);
    let q = [], goal = null, best = null, bestD = Math.hypot(p0.x - tx, p0.z - tz);
    if (bestD < near) return { ok: true, pts: [{ x: p0.x, z: p0.z }], short: 0, cells: 0 };
    for (const [i, j] of [[si, sj], [si + 1, sj], [si, sj + 1], [si + 1, sj + 1]]) {       // the grid points round where you stand
      const y = standable(tx + i, tz + j, y0);
      if (y != null) { yAt.set(key(i, j), y); q.push([i, j]); }
    }
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (q.length && !goal) {
      const nq = [];
      for (const [i, j] of q) {
        const d = Math.hypot(i, j);
        if (d < bestD) { bestD = d; best = [i, j]; }
        if (d < near) { goal = [i, j]; break; }
        const y = yAt.get(key(i, j));
        for (const [di, dj] of D) {
          const a = i + di, b = j + dj, k = key(a, b);
          if (yAt.has(k) || Math.abs(a - si) > reach || Math.abs(b - sj) > reach) continue;
          const ny = standable(tx + a * S, tz + b * S, y);
          if (ny == null) continue;
          if (standable(tx + (i + di / 2) * S, tz + (j + dj / 2) * S, y) == null) continue;      // a thin thing between two grid points (a shop shelf, a rail)
          if (di && dj && (standable(tx + a * S, tz + j * S, y) == null || standable(tx + i * S, tz + b * S, y) == null)) continue;   // no cutting corners
          yAt.set(k, ny); from.set(k, [i, j]); nq.push([a, b]);
        }
      }
      q = nq;
    }
    const end = goal || best, pts = [];
    for (let c = end; c; c = from.get(key(c[0], c[1]))) pts.push({ x: tx + c[0] * S, z: tz + c[1] * S });
    pts.push({ x: p0.x, z: p0.z });
    pts.reverse();
    return { ok: !!goal, pts, short: goal ? 0 : +bestD.toFixed(1), cells: yAt.size };
  }
  // walk (run) there on your own feet: the W and Shift keys are held and the camera is turned toward the next point of
  // the path, so it is the game's own frame loop that moves you (time passes, doors and checkpoints notice you).
  // Returns { ok, metres, seconds, why }.
  const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
  AT.walkTo = (tx, tz, opts = {}) => {
    if (T.mode !== 'walk') return { ok: false, why: 'not on foot (mode ' + T.mode + ')' };
    const near = Math.max(0.3, opts.near || 0.3);
    { const q = P.group.position, far = Math.hypot(tx - q.x, tz - q.z); if (far > 900) return { ok: false, why: `it is ${Math.round(far)} m away: you are not at that airport` }; }
    const path = findPath(tx, tz, opts.reach || Math.max(420, Math.hypot(tx - P.group.position.x, tz - P.group.position.z) + 60), Math.max(1.01, near - 0.4));   // (Galveston's Concourse B is 504 m from end to end)
    const p = P.group.position, dt = 1 / 30;
    let metres = 0, t = 0, maxDrop = 0, lastY = p.y, why = null;
    const pts = path.pts.concat(path.ok && near < 1 ? [{ x: tx, z: tz }] : []);
    key('keydown', 'KeyW'); if (!opts.slow) key('keydown', 'ShiftLeft');
    window.__tcnmDt = dt;
    outer: for (let n = 1; n < pts.length; n++) {
      const w = pts[n];
      let stuck = 0;
      for (let k = 0; k < 400; k++) {
        const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
        if (d < (n === pts.length - 1 ? 0.3 : 0.5)) break;
        if (Math.hypot(tx - p.x, tz - p.z) < near) break outer;
        const bx = p.x, bz = p.z;
        T.rig.yaw = Math.atan2(-dx, -dz); T.rig.lookIdle = 0;
        T.scene.updateMatrixWorld(true); T.step();
        if (T.mode !== 'walk') { why = 'the game took you off your feet (mode ' + T.mode + ')'; break outer; }
        const went = Math.hypot(p.x - bx, p.z - bz);
        metres += went; t += dt;
        maxDrop = Math.max(maxDrop, lastY - p.y); lastY = p.y;
        stuck = went < 0.005 ? stuck + 1 : 0;
        if (stuck > 60) { why = `stuck against something at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} on the way to ${tx.toFixed(1)}, ${tz.toFixed(1)}`; break outer; }
      }
    }
    key('keyup', 'KeyW'); key('keyup', 'ShiftLeft');
    AT.frames(12, dt);
    if (why) return { ok: false, why, metres: Math.round(metres) };
    const left = Math.hypot(tx - p.x, tz - p.z);
    return path.ok && left < Math.max(1.5, near + 0.6)
      ? { ok: true, metres: Math.round(metres), seconds: Math.round(t), fell: +maxDrop.toFixed(2) }
      : { ok: false, why: path.ok ? `ended ${left.toFixed(1)} m short` : `no way on foot: the nearest reachable spot is ${path.short} m from it (searched ${path.cells} spots)`, metres: Math.round(metres) };
  };

  // ---- the camera, for pictures ----
  // stand the camera at (cx, cy, cz) looking at (lx, ly, lz) and draw. The game's own camera rig is left alone otherwise.
  AT.view = (cx, cy, cz, lx, ly, lz) => {
    const n = window.__tcnmNoRender; window.__tcnmNoRender = false;
    for (let i = 0; i < 3; i++) {
      AT.frames(1, 1 / 60);
      T.camera.position.set(cx, cy, cz); T.camera.lookAt(lx, ly, lz); T.camera.updateMatrixWorld(true);
      T.settleCull(4);
      T.gfx.render(1 / 60);
    }
    window.__tcnmNoRender = n;
    return 1;
  };
  // the player's own view: camera behind (or beside) them at the rig's distance
  AT.selfie = (yaw, dist = 7, up = 3) => {
    const p = P.group.position;
    return AT.view(p.x - Math.sin(yaw) * dist, p.y + up, p.z - Math.cos(yaw) * dist, p.x, p.y + 1.4, p.z);
  };
  // pictures show the game and what it tells you (clock, prompt, toast, phone), not the menus round the edge
  AT.tidy = () => { for (const id of ['hud-tools', 'hud-help', 'hud-map', 'hud-coins', 'badge-pop', 'howto', 'hud-bag']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } for (let i = 0; i < 9; i++) { const b = document.querySelector('#howto [data-go="next"]'); if (b) b.click(); } return 1; };
  // run the game until fn() is true (checked every `every` frames); gives back the game seconds it took, or -1
  AT.until = (fn, maxSec = 600, dt = 1 / 20, every = 10) => { let n = 0; const max = maxSec / dt; while (n < max) { if (fn()) return +(n * dt).toFixed(1); AT.frames(every, dt); n += every; } return fn() ? +(n * dt).toFixed(1) : -1; };
  // a picture from beside the player, in the airport's own frame: cam and look are [across (+ toward the curb), up, along]
  AT.vHub = (id, cam, look) => {
    const A = T.bigAirportsFx.byId[id], yaw = A ? A.yaw : 0, c = Math.cos(yaw), s = Math.sin(yaw), p = P.group.position;
    const w = (o) => [p.x + o[0] * c + o[2] * s, p.y + o[1], p.z - o[0] * s + o[2] * c];
    return AT.view(...w(cam), ...w(look));
  };
  AT.errors = () => (window.__errs || []).slice();
  return 'AT ready';
})()
