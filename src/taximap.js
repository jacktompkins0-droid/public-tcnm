// taximap.js — the taxi's pin map. A picture of downtown Austin's streets; click (or tap) to drop a pin.
// Used twice: once to say where the taxi should pick you up, and once, when you get in, to say where to go.
// The pin snaps to the nearest street. Enter uses the pin as it stands; Esc or Z closes the map.
import { AUSTIN_GRID, COTA_ROAD } from './route.js';
const COTA_END = COTA_ROAD[COTA_ROAD.length - 1];

const { avenues: AV, streets: ST, cross: CROSS, rail: RAIL } = AUSTIN_GRID;
const X0 = AUSTIN_GRID.west - 20, X1 = AUSTIN_GRID.east + 20, Z0 = ST[0] - 50, Z1 = AUSTIN_GRID.lake + 30;

export function createTaxiMap({ snap, getPlayer, getTaxi, getCabs = () => [] }) {
  const W = 760, H = Math.round(W * (Z1 - Z0) / (X1 - X0));
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9000;display:none;align-items:center;justify-content:center;background:rgba(8,12,18,.62);font-family:"Segoe UI",Verdana,sans-serif';
  const card = document.createElement('div');
  card.style.cssText = 'background:#12171f;border:1px solid #2b3545;border-radius:14px;padding:14px 16px 12px;box-shadow:0 18px 60px rgba(0,0,0,.5);color:#e8edf3;max-width:96vw';
  const title = document.createElement('div'); title.style.cssText = 'font-weight:700;font-size:18px;margin:0 0 2px';
  const sub = document.createElement('div'); sub.style.cssText = 'font-size:13px;color:#9fb0c3;margin:0 0 10px';
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.style.cssText = 'display:block;border-radius:10px;cursor:crosshair;max-width:92vw;height:auto;touch-action:none';
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;margin-top:10px';
  const mk = (t, primary) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = `font:600 14px "Segoe UI",Verdana,sans-serif;padding:8px 16px;border-radius:9px;border:1px solid ${primary ? '#2fd0c4' : '#3a4658'};background:${primary ? '#2fd0c4' : '#1b2330'};color:${primary ? '#06201e' : '#e8edf3'};cursor:pointer`; return b; };
  const cancel = mk('Cancel (Esc)'), ok = mk('Send the taxi (Enter)', true), air = mk('✈ Pin the airport'), cota = mk('🏁 Pin TX Speedway');
  cota.style.marginRight = 'auto';
  row.append(air, cota, cancel, ok); card.append(title, sub, cv, row); wrap.append(card); document.body.append(wrap);
  const g = cv.getContext('2d');
  const sx = (x) => (x - X0) / (X1 - X0) * W, sz = (z) => (z - Z0) / (Z1 - Z0) * H;
  let open = false, mode = 'pickup', pin = null, onPick = null;

  function draw() {
    g.fillStyle = '#1d2530'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#24476a'; g.fillRect(0, sz(AUSTIN_GRID.lake - 4), W, H);                         // the lake along the south edge
    g.fillStyle = '#2a3a2e'; g.fillRect(sx(1747), sz(347), sx(1909) - sx(1747), sz(433) - sz(347));  // the Capitol grounds
    g.fillStyle = '#263241';                                                                          // city blocks
    for (let i = 0; i < AV.length - 1; i++) for (let j = 0; j < ST.length - 1; j++) g.fillRect(sx(AV[i]) + 7, sz(ST[j]) + 7, sx(AV[i + 1]) - sx(AV[i]) - 14, sz(ST[j + 1]) - sz(ST[j]) - 14);
    g.fillStyle = '#3b3430'; for (const [a, b] of RAIL) g.fillRect(sx(a), 0, sx(b) - sx(a), sz(AUSTIN_GRID.lake - 4));   // the railroad
    g.strokeStyle = '#8b96a5'; g.lineCap = 'round'; g.lineWidth = 7;
    for (const x of AV) { g.beginPath(); g.moveTo(sx(x), sz(ST[0])); g.lineTo(sx(x), sz(ST[ST.length - 1])); g.stroke(); }
    for (const z of ST) {
      const through = CROSS.includes(z);
      for (let i = 0; i < AV.length - 1; i++) {
        if (!through && RAIL.some(([a, b]) => AV[i] < a && AV[i + 1] > b)) continue;                 // this street stops at the tracks
        g.beginPath(); g.moveTo(sx(AV[i]), sz(z)); g.lineTo(sx(AV[i + 1]), sz(z)); g.stroke();
      }
    }
    g.fillStyle = '#c9d3df'; g.font = '600 12px "Segoe UI",Verdana,sans-serif'; g.textAlign = 'center';
    g.fillText('CAPITOL', sx(AUSTIN_GRID.capitol.x), sz(AUSTIN_GRID.capitol.z) + 4);
    g.fillText('LAKE', W / 2, sz(AUSTIN_GRID.lake) + 22);
    g.save(); g.translate(sx(AUSTIN_GRID.congress) + 13, sz(600)); g.rotate(-Math.PI / 2); g.fillText('CONGRESS AVE', 0, 0); g.restore();
    const dot = (p, col, label, r = 7) => { if (!p) return; g.fillStyle = col; g.strokeStyle = '#0b0f14'; g.lineWidth = 2.5; g.beginPath(); g.arc(sx(p.x), sz(p.z), r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#e8edf3'; g.textAlign = 'left'; g.fillText(label, sx(p.x) + r + 5, sz(p.z) + 4); };
    // the ten Cybercabs: a small dot each (red for the red one), yours bigger and named
    for (const c of getCabs()) if (!c.mine && c.x > X0 && c.x < X1 && c.z > Z0 && c.z < Z1) { g.fillStyle = c.red ? '#d8272f' : '#d9c9a4'; g.globalAlpha = c.busy ? 0.55 : 1; g.beginPath(); g.arc(sx(c.x), sz(c.z), 4, 0, 7); g.fill(); g.globalAlpha = 1; }
    dot(getPlayer(), '#4aa3ff', 'You');
    const t = getTaxi(); if (t) dot(t, '#f4f5f6', 'Your Cybercab', 6);
    g.fillStyle = '#c9d3df'; g.textAlign = 'right'; g.fillText('AIRPORT BLVD  →  ✈', W - 8, sz(724) + 16);
    g.fillStyle = '#c9d3df'; g.textAlign = 'right'; g.fillText('🏁 TX Speedway ROAD  ↑', sx(2120) - 6, 14);
    if (pin && pin.z < Z0) { g.fillStyle = '#ff5a4d'; g.textAlign = 'left'; g.font = '700 14px "Segoe UI",Verdana,sans-serif'; g.fillText('📍 Pin: ' + (Math.hypot(pin.x - COTA_END[0], pin.z - COTA_END[1]) < 80 ? 'at TX Speedway' : 'on the TX Speedway road'), 8, 20); g.font = '600 12px "Segoe UI",Verdana,sans-serif'; }
    if (pin && pin.x > X1) { g.fillStyle = '#ff5a4d'; g.textAlign = 'right'; g.font = '700 14px "Segoe UI",Verdana,sans-serif'; g.fillText('📍 Pin: at the airport', W - 8, 20); g.font = '600 12px "Segoe UI",Verdana,sans-serif'; }
    if (pin) {                                                                                        // the pin
      const px = sx(pin.x), pz = sz(pin.z);
      g.fillStyle = mode === 'pickup' ? '#2fd0c4' : '#ff5a4d'; g.strokeStyle = '#0b0f14'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(px, pz); g.bezierCurveTo(px - 15, pz - 20, px - 12, pz - 36, px, pz - 36); g.bezierCurveTo(px + 12, pz - 36, px + 15, pz - 20, px, pz); g.fill(); g.stroke();
      g.fillStyle = '#0b0f14'; g.beginPath(); g.arc(px, pz - 24, 4.5, 0, 7); g.fill();
    }
  }
  function place(ev) {
    const r = cv.getBoundingClientRect(), cx = (ev.clientX - r.left) / r.width * W, cz = (ev.clientY - r.top) / r.height * H;
    const p = snap(X0 + cx / W * (X1 - X0), Z0 + cz / H * (Z1 - Z0));
    if (p) { pin = { x: p.x, z: p.z }; draw(); }
  }
  let dragging = false;
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); dragging = true; place(e); });
  cv.addEventListener('pointermove', (e) => { if (dragging) place(e); });
  window.addEventListener('pointerup', () => { dragging = false; });
  for (const ev of ['mousedown', 'mouseup', 'click', 'wheel', 'contextmenu']) wrap.addEventListener(ev, (e) => e.stopPropagation());
  function close() { open = false; wrap.style.display = 'none'; }
  function confirm() { if (!open || !pin) return; const p = pin, f = onPick; close(); if (f) f(p); }
  ok.addEventListener('click', confirm); cancel.addEventListener('click', close);
  air.addEventListener('click', () => { const p = snap(3440, 1082); if (p) { pin = { x: p.x, z: p.z }; draw(); } });
  cota.addEventListener('click', () => { const p = snap(COTA_END[0], COTA_END[1]); if (p) { pin = { x: p.x, z: p.z }; draw(); } });
  return {
    isOpen: () => open, close, confirm,
    // mode: 'pickup' (where the taxi should come) or 'dropoff' (where it should take you)
    show(m, start, cb) {
      mode = m; onPick = cb; open = true;
      const p = start && snap(start.x, start.z); pin = p ? { x: p.x, z: p.z } : null;
      title.textContent = m === 'pickup' ? '🚕 Where should the Cybercab pick you up?' : '🚕 Where to?';
      sub.textContent = m === 'pickup' ? 'Click the map to drop the pin on a street downtown. The pin starts where you are standing. The nearest free Cybercab comes.' : 'Click the map to drop the pin where you want to get out.';
      ok.textContent = m === 'pickup' ? 'Send a Cybercab (Enter)' : 'Go there (Enter)';
      wrap.style.display = 'flex';
      if (document.exitPointerLock) { try { document.exitPointerLock(); } catch (e) { /* not locked */ } }
      draw();
    },
    get pin() { return pin; },
  };
}
