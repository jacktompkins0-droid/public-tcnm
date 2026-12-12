// cotagames.js — the two games in the TX Speedway fan zone's new buildings (cotafans.js puts the rigs and the garage there):
//
//   simLap(ctx)      the F1 SIM CENTRE: one flying lap of the Texas Speedway at its real length, from the
//                    cockpit. Hold ↑ / W for throttle, ↓ / S / Space to brake; the car steers itself, so the whole game
//                    is where you brake and when you get back on the power. Each bend has the most speed it can be
//                    taken at (from how sharply it turns); arrive faster and you run wide over the kerb, much faster
//                    and you go off. A lap within 4% of the ideal lap wins the Sim Champion trophy.
//   pitStopSim(ctx)  the PIT STOP SIM: you are the wheel guns. Each wheel shows a key: press it to take the nut off,
//                    wait for the new tyre to go on (yellow), press its new key to do the nut up. When all four are
//                    green and the car drops, the light goes green: Space to release. Too early is an unsafe release.
//
// ctx is main.js's amenity context: { toast, addCoins, give, owns }. Both games draw in a page-sized panel over the
// game and take the keys while it is open (Esc leaves). Pure page code: nothing here touches the 3D scene.
import { PTS } from './cotalayout.js';
import { COTA_PRIZES } from './shop.js';

const SCALE = 1.8;                                    // the game's circuit is 1.8 times the real one
const VTOP = 92, ALAT = 34, BRAKE = 44, ACC = 14;      // m/s, m/s² (about 330 km/h, 3.5 g in the bends, 4.5 g braking)
const prize = (id) => COTA_PRIZES.find((p) => p.id === id);

function overlay(onKey, onClose) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:10002;background:#05070c;display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Verdana,sans-serif;color:#fff;touch-action:none';
  const keys = new Set();
  const kd = (e) => { e.stopImmediatePropagation(); e.preventDefault(); if (e.key === 'Escape') { close(); return; } if (!e.repeat) onKey(e.key.toLowerCase(), true); keys.add(e.key.toLowerCase()); };
  const ku = (e) => { e.stopImmediatePropagation(); e.preventDefault(); keys.delete(e.key.toLowerCase()); onKey(e.key.toLowerCase(), false); };
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
  for (const ev of ['pointerdown', 'mousedown', 'wheel', 'touchstart']) el.addEventListener(ev, (e) => e.stopPropagation());
  let open = true;
  function close() { if (!open) return; open = false; window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); el.remove(); onClose && onClose(); }
  document.body.appendChild(el);
  return { el, keys, close, get open() { return open; } };
}

// ------------------------------------------------------------------ the circuit, sampled for the sim
let TRACK = null;
function track() {
  if (TRACK) return TRACK;
  // resample the centre line every 2 m (game metres), then work out how sharply it bends
  const raw = PTS.map((p) => [p[0], p[2]]), pts = [];
  for (let i = 0; i < raw.length; i++) {
    const [x0, z0] = raw[i], [x1, z1] = raw[(i + 1) % raw.length], d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(d / 2));
    for (let k = 0; k < n; k++) pts.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]);
  }
  const N = pts.length, hd = new Float64Array(N), cum = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % N]; hd[i] = Math.atan2(x1 - x0, z1 - z0); cum[i + 1] = cum[i] + Math.hypot(x1 - x0, z1 - z0); }
  const L = cum[N] / SCALE, ds = L / N;               // real metres
  const K = new Float64Array(N);                       // curvature (1/m, real), signed, smoothed over ±20 m
  const W = Math.round(20 / ds);
  for (let i = 0; i < N; i++) { let a = hd[(i + W) % N] - hd[(i - W + N) % N]; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; K[i] = a / (2 * W * ds); }
  const VMAX = new Float64Array(N); for (let i = 0; i < N; i++) VMAX[i] = Math.min(VTOP, Math.sqrt(ALAT / Math.max(1e-5, Math.abs(K[i]))));
  // the ideal lap: as fast as the bends allow, braking back from each one
  const V = Float64Array.from(VMAX);
  for (let pass = 0; pass < 2; pass++) for (let i = 2 * N - 1; i >= 0; i--) { const j = i % N, nx = (j + 1) % N; V[j] = Math.min(V[j], Math.sqrt(V[nx] * V[nx] + 2 * BRAKE * ds)); }
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 2 * N; i++) { const j = i % N, pv = (j - 1 + N) % N; V[j] = Math.min(V[j], Math.sqrt(V[pv] * V[pv] + 2 * ACC * (1 - (V[pv] / VTOP) ** 2) * ds)); }
  let ideal = 0; for (let i = 0; i < N; i++) ideal += ds / Math.max(5, V[i]);
  // the bends, numbered from the start line: stretches where the car must be under 85% of top speed
  const turns = []; let inT = false;
  for (let i = 0; i < N; i++) { const t = VMAX[i] < VTOP * 0.85; if (t && !inT) turns.push({ i0: i, vmin: VMAX[i], iMin: i }); if (t) { const tt = turns[turns.length - 1]; if (VMAX[i] < tt.vmin) { tt.vmin = VMAX[i]; tt.iMin = i; } tt.i1 = i; } inT = t; }
  for (let k = turns.length - 1; k > 0; k--) { const a = turns[k - 1], b = turns[k]; if ((b.i0 - a.i1) * ds < 25) { if (b.vmin < a.vmin) { a.vmin = b.vmin; a.iMin = b.iMin; } a.i1 = b.i1; turns.splice(k, 1); } }   // an S of bends close together is one turn
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity; for (const [x, z] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  TRACK = { pts, N, L, ds, K, VMAX, ideal, turns, box: { minX, maxX, minZ, maxZ } };
  return TRACK;
}
export const simTrackInfo = () => { const t = track(); return { L: t.L, ideal: t.ideal, turns: t.turns.length }; };
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`;

// ------------------------------------------------------------------ the F1 sim
export function simLap(ctx, rigName = 'TX Speedway F1 SIM', test = null) {      // (test: { s, v } starts mid-lap, for checks)
  const T = track(), { N, L, ds, K, VMAX } = T;
  let best = 0; try { best = +(localStorage.getItem('tcnm_cota_sim_best') || 0); } catch (e) { /* none */ }
  const st = { s: 0, v: 0, t: 0, phase: 'lights', lightT: 0, outAt: 2.6 + Math.random() * 1.2, msg: '', msgT: 0, offs: 0, done: false, thr: false, brk: false, wide: 0 };
  if (test) Object.assign(st, test, { phase: 'run' });
  const ov = overlay((k, down) => {
    if (['arrowup', 'w'].includes(k)) st.thr = down;
    if (['arrowdown', 's', ' '].includes(k)) st.brk = down;
    if (st.done && down && (k === 'enter' || k === ' ' || k === 'r')) restart();
  }, () => { cancelAnimationFrame(raf); });
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540; cv.style.cssText = 'width:min(96vw,170vh);height:auto;border-radius:10px;box-shadow:0 0 40px #000';
  ov.el.appendChild(cv);
  const pad = document.createElement('div'); pad.style.cssText = 'position:fixed;bottom:18px;left:0;right:0;display:flex;justify-content:space-between;padding:0 24px;pointer-events:none';
  const btn = (label, col, on, off) => { const b = document.createElement('div'); b.textContent = label; b.style.cssText = `pointer-events:auto;user-select:none;width:120px;height:72px;border-radius:14px;background:${col};display:flex;align-items:center;justify-content:center;font:800 20px inherit;opacity:.85`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); on(); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, off); return b; };
  pad.append(btn('BRAKE', '#b3261e', () => { st.brk = true; }, () => { st.brk = false; }), btn('GAS', '#2e9e4f', () => { st.thr = true; }, () => { st.thr = false; }));
  ov.el.appendChild(pad);
  const quit = document.createElement('div'); quit.textContent = '✕ Leave the sim (Esc)'; quit.style.cssText = 'position:fixed;top:14px;right:18px;cursor:pointer;font:700 14px inherit;opacity:.8'; quit.onclick = () => ov.close(); ov.el.appendChild(quit);
  const g = cv.getContext('2d');
  const idx = (s) => Math.floor((((s % L) + L) % L) / ds) % N;
  const restart = () => { Object.assign(st, { s: 0, v: 0, t: 0, phase: 'lights', lightT: 0, outAt: 2.6 + Math.random() * 1.2, msg: '', offs: 0, done: false, wide: 0 }); };
  const say = (m, t = 1.8) => { st.msg = m; st.msgT = t; };
  let last = performance.now(), raf = 0;
  function finish() {
    st.done = true; const lap = st.t, pb = !best || lap < best;
    if (pb) { best = lap; try { localStorage.setItem('tcnm_cota_sim_best', String(best)); } catch (e) { /* this visit */ } }
    const champ = lap <= T.ideal * 1.04, first = champ && !ctx.owns('cota_prize_sim');
    if (champ) ctx.addCoins(15); if (first) ctx.give('cota_prize_sim');
    if (ctx.note) ctx.note('sim', 1);
    st.result = { lap, pb, champ, first };
    ctx.toast(`🏎️ ${rigName}: ${fmt(lap)}${pb ? ' · personal best!' : ''}${champ ? ' · +15 🪙' : ''}${first ? ` · the ${prize('cota_prize_sim').name} is yours!` : ''}`, 7000);
  }
  function step(dt) {
    if (st.phase === 'lights') { st.lightT += dt; if (st.lightT >= st.outAt) { st.phase = 'run'; say('LIGHTS OUT!', 1.2); } return; }
    if (st.done) return;
    st.t += dt;
    const i = idx(st.s), vmax = VMAX[i];
    let a = st.thr ? ACC * (1 - (st.v / VTOP) ** 2) : -(0.9 + 0.00045 * st.v * st.v);
    if (st.brk) a = -BRAKE * (0.6 + 0.4 * Math.min(1, st.v / 60));
    st.v = Math.max(st.brk ? 0 : 3, st.v + a * dt);
    if (st.v > vmax * 1.14 && st.wide <= 0) {       // far too fast for the bend: off into the run-off
      st.offs++; st.v = vmax * 0.42; st.wide = 1.6; say('OFF TRACK! Brake earlier for this one.', 2.2);
    } else if (st.v > vmax * 1.02) {                 // a bit too fast: over the kerb, scrubbing speed
      st.v -= (st.v - vmax) * 2.6 * dt; st.wide = Math.max(st.wide, 0.5); if (st.msgT <= 0) say('Wide over the kerb…', 0.8);
    }
    st.wide = Math.max(0, st.wide - dt);
    st.s += st.v * dt;
    if (st.s >= L) { st.s = L; finish(); }
  }
  function draw() {
    const W = 960, H = 540, hz = 214;
    // sky and grass
    const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#5d9fe0'); sky.addColorStop(1, '#cfe3f3'); g.fillStyle = sky; g.fillRect(0, 0, W, hz);
    g.fillStyle = '#7f9d5a'; g.fillRect(0, hz, W, H - hz);
    // the road ahead: segments every 3 m out to 240 m, bent by the curvature, in perspective
    const i0 = idx(st.s), segs = 80, segLen = 3, camH = 1.0, f = 300;
    let x = st.wide * 3.5 * Math.sign(K[i0] || 1), dx = 0, prev = null;
    const hdr = (bend) => bend;   // (screen bends opposite to a right-hander turning: sign kept as is)
    for (let k = 0; k <= segs; k++) {
      const z = 2 + k * segLen, ii = idx(st.s + z), sx = W / 2 - (x - 0) * f / z, sy = hz + camH * f / z, half = 7.5 * f / z;
      if (prev) {
        const stripe = Math.floor((st.s + z) / 6) % 2, corner = VMAX[ii] < VTOP * 0.85;
        g.fillStyle = stripe ? '#6f8f4e' : '#7f9d5a'; g.fillRect(0, sy, W, prev.sy - sy + 1);
        const quad = (w0, w1, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(prev.sx - prev.half * w0, prev.sy); g.lineTo(prev.sx + prev.half * w0, prev.sy); g.lineTo(sx + half * w1, sy); g.lineTo(sx - half * w1, sy); g.closePath(); g.fill(); };
        if (corner) quad(1.16, 1.16, stripe ? '#d0021b' : '#f4f4f4');
        quad(1.0, 1.0, stripe ? '#3a3b40' : '#36373c');
        g.fillStyle = '#e9e9e9'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(prev.sx + sd * prev.half * 0.96, prev.sy); g.lineTo(prev.sx + sd * prev.half, prev.sy); g.lineTo(sx + sd * half, sy); g.lineTo(sx + sd * half * 0.96, sy); g.fill(); }
      }
      prev = { sx, sy, half };
      dx += hdr(K[ii]) * segLen * 1.0; x += dx * segLen;
    }
    // brake boards before the next bend
    const nt = T.turns.find((t) => t.i0 * ds > st.s) || T.turns[0], dist = ((nt.i0 * ds - st.s) + L) % L;
    // the cockpit: halo, the car's nose, the wheel with its screen
    g.fillStyle = '#141518'; g.fillRect(0, H - 120, W, 120);
    g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(W / 2 - 70, H - 120); g.lineTo(W / 2 + 70, H - 120); g.lineTo(W / 2 + 26, hz + 120); g.lineTo(W / 2 - 26, hz + 120); g.closePath(); g.fill();
    g.strokeStyle = '#141518'; g.lineWidth = 22; g.beginPath(); g.moveTo(W / 2, H - 120); g.lineTo(W / 2, 40); g.stroke();
    g.lineWidth = 18; g.beginPath(); g.moveTo(80, H - 120); g.quadraticCurveTo(W / 2, -10, W - 80, H - 120); g.stroke();
    const steer = Math.max(-1, Math.min(1, K[i0] * 60));
    g.save(); g.translate(W / 2, H - 70); g.rotate(steer * 0.8);
    g.fillStyle = '#1e1f23'; g.beginPath(); g.ellipse(0, 0, 150, 62, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0b0c0e'; g.fillRect(-62, -40, 124, 56);
    g.fillStyle = '#26d07c'; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(Math.round(st.v * 3.6)), 0, -18); g.font = 'bold 13px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#9ab'; g.fillText('KM/H', 0, 6);
    const gear = st.v < 22 ? 2 : st.v < 32 ? 3 : st.v < 42 ? 4 : st.v < 54 ? 5 : st.v < 66 ? 6 : st.v < 78 ? 7 : 8;
    g.fillStyle = '#f2c12e'; g.font = 'bold 22px "Segoe UI", Verdana, sans-serif'; g.fillText(String(gear), -46, -12);
    for (let k = 0; k < 10; k++) { g.fillStyle = st.v / VTOP * 10 > k ? (k < 4 ? '#26d07c' : k < 7 ? '#e8322b' : '#5aa0ff') : '#222'; g.fillRect(-58 + k * 11.6, -48, 9, 5); }
    g.restore();
    // the lights at the start
    if (st.phase === 'lights') { const on = Math.min(5, Math.floor(st.lightT / 0.5) + 1); for (let k = 0; k < 5; k++) { g.fillStyle = '#111'; g.fillRect(W / 2 - 160 + k * 66, 70, 56, 100); for (const yy of [100, 140]) { g.fillStyle = k < on ? '#ff2a1a' : '#3a0a0a'; g.beginPath(); g.arc(W / 2 - 132 + k * 66, yy, 18, 0, Math.PI * 2); g.fill(); } } }
    // timing, the next bend, the map
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(14, 14, 260, 96);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.fillText(fmt(st.t), 26, 46);
    g.font = '15px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#cfd6e0'; g.fillText(`Best ${best ? fmt(best) : '—'}  ·  Pole ${fmt(T.ideal)}`, 26, 72); g.fillText(`${Math.round(st.s)} / ${Math.round(L)} m${st.offs ? `  ·  ${st.offs} off` : ''}`, 26, 96);
    if (st.phase === 'run' && !st.done) {
      const tn = T.turns.indexOf(nt) + 1, warn = dist < 160 && st.v > nt.vmin * 1.05;
      g.fillStyle = warn ? 'rgba(200,16,46,.85)' : 'rgba(0,0,0,.6)'; g.fillRect(W - 284, 14, 270, 70);
      g.fillStyle = '#fff'; g.font = 'bold 20px "Segoe UI", Verdana, sans-serif'; g.fillText(`TURN ${tn} in ${Math.round(dist)} m`, W - 270, 42);
      g.font = '15px "Segoe UI", Verdana, sans-serif'; g.fillText(`take it at ${Math.round(nt.vmin * 3.6)} km/h${warn ? '  ·  BRAKE!' : ''}`, W - 270, 68);
    }
    { const b = T.box, sc = 150 / Math.max(b.maxX - b.minX, b.maxZ - b.minZ), ox = W - 175, oy = 96;
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.beginPath();
      for (let k = 0; k <= N; k += 10) { const [px, pz] = T.pts[k % N]; const X = ox + (px - b.minX) * sc, Y = oy + (pz - b.minZ) * sc; k ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke();
      const [px, pz] = T.pts[i0]; g.fillStyle = '#ff2a1a'; g.beginPath(); g.arc(ox + (px - b.minX) * sc, oy + (pz - b.minZ) * sc, 5, 0, Math.PI * 2); g.fill(); }
    if (st.msgT > 0) { g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.strokeStyle = '#000'; g.lineWidth = 6; g.strokeText(st.msg, W / 2, 200); g.fillText(st.msg, W / 2, 200); }
    if (st.phase === 'lights' || (st.t < 6 && !st.done)) { g.textAlign = 'center'; g.font = '16px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#fff'; g.fillText('Hold ↑ or W for throttle · ↓, S or Space to brake · the car steers itself · Esc leaves', W / 2, H - 132); }
    if (st.done && st.result) { const r = st.result; g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(250, 150, 460, 200); g.textAlign = 'center'; g.fillStyle = '#f2c12e'; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText('CHEQUERED FLAG', W / 2, 196);
      g.fillStyle = '#fff'; g.font = 'bold 40px "Segoe UI", Verdana, sans-serif'; g.fillText(fmt(r.lap), W / 2, 248); g.font = '17px "Segoe UI", Verdana, sans-serif';
      g.fillText(r.champ ? `Within 4% of pole: +15 🪙${r.first ? ' and the Sim Champion trophy' : ''}` : `Pole is ${fmt(T.ideal)}: get within 4% (${fmt(T.ideal * 1.04)}) for the trophy`, W / 2, 284);
      g.fillText('Enter: go again  ·  Esc: leave', W / 2, 322); }
  }
  function loop(now) {
    if (!ov.open) return;
    let dt = Math.min(0.25, (now - last) / 1000); last = now;
    if (st.msgT > 0) st.msgT -= dt;
    while (dt > 0) { const h = Math.min(0.02, dt); step(h); dt -= h; }      // small steps, so a slow frame plays the same
    draw();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  return ov;
}

// ------------------------------------------------------------------ the pit stop sim
const WHEELS = [['FL', 'Front left'], ['FR', 'Front right'], ['RL', 'Rear left'], ['RR', 'Rear right']];
const LETTERS = 'ASDFJKL';
export function pitStopSim(ctx) {
  let best = 0; try { best = +(localStorage.getItem('tcnm_cota_pit_best') || 0); } catch (e) { /* none */ }
  const pick = (not) => { let c; do c = LETTERS[Math.floor(Math.random() * LETTERS.length)]; while (not.includes(c)); return c; };
  let st;
  const reset = () => { const used = []; st = { phase: 'in', t: 0, clock: 0, pen: 0, msg: '', msgT: 0, jack: 0, wheels: WHEELS.map(() => { const c = pick(used); used.push(c); return { state: 'nut', key: c, swapT: 0 }; }), result: null }; };
  reset();
  const ov = overlay((k, down) => {
    if (!down) return;
    if (st.phase === 'done') { if (k === 'enter' || k === ' ') reset(); return; }
    if (st.phase !== 'work' && st.phase !== 'release') { return; }
    if (k === ' ') {
      if (st.phase === 'release') { st.phase = 'done'; finish(); }
      else { st.pen += 5; say('UNSAFE RELEASE! +5 s', 2); }
      return;
    }
    const L = k.toUpperCase(), w = st.wheels.find((x) => x.key === L && (x.state === 'nut' || x.state === 'ready'));
    if (!w) { if (LETTERS.includes(L)) { st.pen += 0.3; say('Wrong wheel! +0.3 s', 1); } return; }
    if (w.state === 'nut') { w.state = 'swap'; w.swapT = 0.55 + Math.random() * 0.25; }
    else { w.state = 'done'; }
  }, () => cancelAnimationFrame(raf));
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540; cv.style.cssText = 'width:min(96vw,170vh);height:auto;border-radius:10px';
  ov.el.appendChild(cv);
  const quit = document.createElement('div'); quit.textContent = '✕ Leave (Esc)'; quit.style.cssText = 'position:fixed;top:14px;right:18px;cursor:pointer;font:700 14px inherit;opacity:.8'; quit.onclick = () => ov.close(); ov.el.appendChild(quit);
  // on a phone: tap a wheel instead of its key, and the light to release
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * 960 / r.width, y = (e.clientY - r.top) * 540 / r.height;
    if (st.phase === 'done') { reset(); return; }
    if (Math.hypot(x - 480, y - 70) < 60) { press(' '); return; }
    WPOS.forEach(([wx, wy], i) => { if (Math.hypot(x - wx, y - wy) < 70) press(st.wheels[i].key.toLowerCase()); });
  });
  const press = (k) => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k })); window.dispatchEvent(new KeyboardEvent('keyup', { key: k })); };
  const g = cv.getContext('2d');
  const WPOS = [[600, 170], [600, 370], [330, 170], [330, 370]];       // the car's nose points right
  const say = (m, t = 1.4) => { st.msg = m; st.msgT = t; };
  function finish() {
    const t = st.clock + st.pen, pb = !best || t < best;
    if (pb) { best = t; try { localStorage.setItem('tcnm_cota_pit_best', String(best)); } catch (e) { /* this visit */ } }
    const win = t < 3.5, first = win && !ctx.owns('cota_prize_wheelgun');
    if (win) ctx.addCoins(15); if (first) ctx.give('cota_prize_wheelgun');
    if (ctx.note) ctx.note('sim', 1);
    st.result = { t, pb, win, first };
    ctx.toast(`🔧 Pit stop: ${t.toFixed(2)} s${pb ? ' · personal best!' : ''}${win ? ' · +15 🪙' : ''}${first ? ' · the Golden Wheel Gun is yours!' : ''}`, 7000);
  }
  let last = performance.now(), raf = 0;
  function step(dt) {
    st.t += dt;
    if (st.phase === 'in') { if (st.t > 1.2) { st.phase = 'work'; st.t = 0; say('ON THE JACKS! Guns!', 1); } return; }
    if (st.phase === 'work' || st.phase === 'release') st.clock += dt;
    if (st.phase === 'work') {
      for (const w of st.wheels) if (w.state === 'swap') { w.swapT -= dt; if (w.swapT <= 0) { w.state = 'ready'; w.key = pick(st.wheels.filter((x) => x !== w && x.state !== 'done').map((x) => x.key)); } }
      if (st.wheels.every((w) => w.state === 'done')) { st.jack += dt; if (st.jack > 0.25) { st.phase = 'release'; } }
    }
  }
  function draw() {
    const W = 960, H = 540;
    g.fillStyle = '#3a3c42'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#4a4d55'; g.fillRect(0, 120, W, 300);
    g.fillStyle = '#f2c12e'; for (const [x, y] of WPOS) { g.fillRect(x - 46, y - 2, 92, 4); }
    // the car from above, nose right; it rolls in at the start and out at the end
    const slide = st.phase === 'in' ? (1 - Math.min(1, st.t / 1.2)) ** 2 * -700 : st.phase === 'done' ? Math.min(900, st.t * 0) : 0;
    g.save(); g.translate(slide, 0);
    g.fillStyle = '#c8102e';
    g.beginPath(); g.moveTo(230, 250); g.lineTo(420, 228); g.lineTo(520, 236); g.lineTo(760, 258); g.lineTo(760, 282); g.lineTo(520, 304); g.lineTo(420, 312); g.lineTo(230, 290); g.closePath(); g.fill();
    g.fillStyle = '#f4f4f4'; g.fillRect(200, 214, 34, 112); g.fillRect(740, 196, 26, 148);
    g.fillStyle = '#17181b'; g.beginPath(); g.ellipse(470, 270, 34, 20, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2c12e'; g.beginPath(); g.arc(470, 270, 13, 0, Math.PI * 2); g.fill();
    st.wheels.forEach((w, i) => {
      const [x, y] = WPOS[i], off = w.state === 'swap';
      g.fillStyle = off ? 'rgba(20,20,22,.35)' : '#141416'; g.fillRect(x - 44, y - 30, 88, 60);
      g.fillStyle = w.state === 'done' ? '#2e9e4f' : w.state === 'ready' ? '#e0a000' : w.state === 'swap' ? '#555' : '#c8102e';
      g.beginPath(); g.arc(x, y + (i % 2 ? 62 : -62), 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(w.state === 'done' ? '✓' : w.state === 'swap' ? '…' : w.key, x, y + (i % 2 ? 62 : -62));
      g.font = '13px "Segoe UI", Verdana, sans-serif'; g.fillText(WHEELS[i][1], x, y + (i % 2 ? 104 : -104));
    });
    g.restore();
    // the release light
    g.fillStyle = '#111'; g.fillRect(430, 24, 100, 92); g.fillStyle = st.phase === 'release' ? '#2bd46a' : st.phase === 'done' ? '#2bd46a' : '#e8322b';
    g.beginPath(); g.arc(480, 70, 32, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 13px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.fillText(st.phase === 'release' ? 'GO! SPACE' : st.phase === 'done' ? 'GO' : 'HOLD', 480, 130);
    // the clock
    g.textAlign = 'left'; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(14, 14, 250, 84); g.fillStyle = '#fff'; g.font = 'bold 34px "Segoe UI", Verdana, sans-serif';
    g.fillText(`${(st.clock + st.pen).toFixed(2)} s`, 28, 54); g.font = '15px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#cfd6e0'; g.fillText(`Best ${best ? best.toFixed(2) + ' s' : '—'}  ·  crews: about 2.0 s`, 28, 84);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '16px "Segoe UI", Verdana, sans-serif';
    g.fillText('Press each wheel\'s letter: nut off → new tyre goes on (yellow) → its new letter: nut on. Then Space on green.', W / 2, H - 30);
    if (st.msgT > 0) { g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.strokeStyle = '#000'; g.lineWidth = 6; g.strokeText(st.msg, W / 2, H - 80); g.fillText(st.msg, W / 2, H - 80); }
    if (st.phase === 'done' && st.result) { const r = st.result; g.fillStyle = 'rgba(0,0,0,.82)'; g.fillRect(250, 160, 460, 190); g.fillStyle = r.win ? '#2bd46a' : '#f2c12e'; g.font = 'bold 44px "Segoe UI", Verdana, sans-serif'; g.fillText(`${r.t.toFixed(2)} s`, W / 2, 222);
      g.fillStyle = '#fff'; g.font = '17px "Segoe UI", Verdana, sans-serif'; g.fillText(r.win ? `Under 3.5 s: +15 🪙${r.first ? ' and the Golden Wheel Gun' : ''}` : 'Get under 3.5 s for the prize.', W / 2, 266); g.fillText('Enter: again  ·  Esc: leave', W / 2, 312); }
  }
  function loop(now) { if (!ov.open) return; let dt = Math.min(0.25, (now - last) / 1000); last = now; if (st.msgT > 0) st.msgT -= dt; while (dt > 0) { const h = Math.min(0.02, dt); step(h); dt -= h; } draw(); raf = requestAnimationFrame(loop); }
  raf = requestAnimationFrame(loop);
  return ov;
}
