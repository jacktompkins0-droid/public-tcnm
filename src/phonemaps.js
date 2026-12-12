// phonemaps.js — 🗺️ Maps, an app on the player's phone (phone.js): a map of the world with every railway, a pin for
// each place on the G teleport list, and you. Search for a place (or tap a pin, or a result), then "Teleport here".
//
// Where the places come from: window.TCNM.places (main.js): items() is the G list itself, go(name) is exactly what
// picking that card in the G menu does, coords() is where main.js knows each one is. A place with no spot there
// (Alaska, friends in the room, a few specials) is still found by the search; it just has no pin.
// The railways are the ones the corner map draws (hud.js mapLinesForApps).
// Typing in the search box never drives the game (data-nogamekeys, see hud.js).
import { mapLinesForApps } from './hud.js';
import { startDirections, directionsTarget } from './phonedirections.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function buildMapsApp(env) {
  let shell = null, cv = null, ctx = null, q = null, listEl = null, cardEl = null;
  let items = [], coords = new Map(), picked = null;
  let view = null;                   // { cx, cz, mpp } centre and metres per pixel
  let drag = null;

  const T = () => window.TCNM;
  const me = () => { const t = T(); const g = t && t.player && t.player.group; return g ? { x: g.position.x, z: g.position.z, yaw: g.rotation ? g.rotation.y : 0 } : null; };

  function load() {
    const P = T() && T().places;
    if (!P) { items = []; coords = new Map(); return; }
    try { items = P.items(); } catch (e) { items = []; }
    try { coords = P.coords(); } catch (e) { coords = new Map(); }
    for (const it of items) { it._n = norm(it.name); it._all = ' ' + it._n + ' ' + norm(it.state); }
  }

  // the same rule as the G menu's search: each word typed starts a word of the name or the small line
  function search(text) {
    const phrase = norm(text), words = phrase.split(' ').filter(Boolean);
    if (!words.length) return [];
    const hits = items.filter((it) => words.every((w) => it._all.includes(' ' + w)));
    const rank = (it) => {
      const named = words.every((w) => (' ' + it._n).includes(' ' + w));
      if (!named) return 5;
      return it._n === phrase ? 0 : it._n.startsWith(phrase) ? 1 : (' ' + it._n).includes(' ' + phrase) ? 2 : 3;
    };
    return hits.map((it, i) => ({ it, r: rank(it), i })).sort((a, b) => a.r - b.r || a.i - b.i).map((h) => h.it);
  }

  // ---- drawing ----
  const W = () => cv.width, H = () => cv.height;
  const toPx = (x, z) => [W() / 2 + (x - view.cx) / view.mpp, H() / 2 + (z - view.cz) / view.mpp];
  const toWorld = (px, py) => ({ x: view.cx + (px - W() / 2) * view.mpp, z: view.cz + (py - H() / 2) * view.mpp });

  function draw() {
    if (!ctx || !view) return;
    const w = W(), h = H();
    ctx.fillStyle = '#20301f'; ctx.fillRect(0, 0, w, h);
    // a faint 1 km grid, so zooming reads
    const step = view.mpp < 4 ? 1000 : view.mpp < 20 ? 5000 : 20000;
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1; ctx.beginPath();
    const a = toWorld(0, 0), b = toWorld(w, h);
    for (let x = Math.ceil(a.x / step) * step; x < b.x; x += step) { const [px] = toPx(x, 0); ctx.moveTo(px, 0); ctx.lineTo(px, h); }
    for (let z = Math.ceil(a.z / step) * step; z < b.z; z += step) { const [, py] = toPx(0, z); ctx.moveTo(0, py); ctx.lineTo(w, py); }
    ctx.stroke();
    // the railways
    for (const l of mapLinesForApps()) {
      if (!l || !l.pts || l.pts.length < 2) continue;
      ctx.strokeStyle = l.color || 'rgba(255,255,255,0.6)';
      ctx.lineWidth = Math.max(1, (l.width || 1.5) * 0.9);
      ctx.setLineDash(l.dash || []);
      ctx.beginPath();
      l.pts.forEach((p, i) => { const [px, py] = toPx(p[0], p[1]); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // the pins (labels once you are zoomed in enough that they do not pile up)
    const showLabels = view.mpp < 6;
    ctx.font = '600 11px -apple-system, "Segoe UI", sans-serif';
    for (const it of items) {
      const c = coords.get(it.name); if (!c) continue;
      const [px, py] = toPx(c.x, c.z);
      if (px < -20 || py < -20 || px > w + 20 || py > h + 20) continue;
      const on = picked && picked.name === it.name;
      ctx.fillStyle = on ? '#ff3b30' : 'rgba(234,67,53,0.85)';
      ctx.beginPath(); ctx.arc(px, py, on ? 6 : 3.5, 0, Math.PI * 2); ctx.fill();
      if (on || showLabels) {
        ctx.fillStyle = on ? '#fff' : 'rgba(255,255,255,0.8)';
        ctx.fillText(it.name, px + 7, py + 4);
      }
    }
    // the River Shop vans out on the roads (amazonvans.js): yours blue, the townspeople's grey; a little van pointing its way
    const AV = T() && T().amazonFx && T().amazonFx.vans;
    if (AV) {
      ctx.font = '13px sans-serif';
      for (const v of AV.dots()) {
        const [px, py] = toPx(v.x, v.z);
        if (px < -20 || py < -20 || px > w + 20 || py > h + 20) continue;
        ctx.save(); ctx.translate(px, py); ctx.rotate(-v.yaw + Math.PI / 2);    // (yaw 0 faces +z, which is down the map)
        ctx.fillStyle = v.mine ? '#1399ff' : '#e9ecef'; ctx.strokeStyle = '#232f3e'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-7, -4, 14, 8, 2) : ctx.rect(-7, -4, 14, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#232f3e'; ctx.fillRect(3, -3, 3, 6);                    // (the windscreen, at the front)
        ctx.restore();
        if (v.mine && view.mpp < 12) { ctx.fillStyle = '#fff'; ctx.fillText('📦 your parcel', px + 9, py + 4); }
      }
      ctx.font = '600 11px -apple-system, "Segoe UI", sans-serif';
    }
    const m = me();
    // the way you are being guided: a dashed blue line from you to the place
    const g = directionsTarget();
    if (g && m) {
      const [ax, ay] = toPx(m.x, m.z), [bx, by] = toPx(g.x, g.z);
      ctx.strokeStyle = '#4f9bff'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
    }
    // you: a blue dot with a little white ring, like the real thing
    if (m) {
      const [px, py] = toPx(m.x, m.z);
      ctx.fillStyle = 'rgba(10,132,255,0.25)'; ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a84ff'; ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
    }
    // scale bar
    const bar = view.mpp < 4 ? 500 : view.mpp < 20 ? 2000 : 10000;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(8, h - 24, bar / view.mpp + 12, 18);
    ctx.fillStyle = '#fff'; ctx.fillRect(14, h - 12, bar / view.mpp, 2);
    ctx.fillText(bar >= 1000 ? bar / 1000 + ' km' : bar + ' m', 14, h - 14);
  }

  // while the map is open and River Shop vans are out, draw it twice a second so they move (the phone repaints only every 5 s)
  setInterval(() => { const AV = T() && T().amazonFx && T().amazonFx.vans; if (shell && shell.isConnected && !drag && AV && AV.count) draw(); }, 500);

  function centreOn(x, z, mpp) { view = { cx: x, cz: z, mpp: mpp || (view ? view.mpp : 8) }; draw(); }
  function zoom(f, px, py) {
    if (!view) return;
    const before = px == null ? null : toWorld(px, py);
    view.mpp = Math.max(0.6, Math.min(120, view.mpp * f));
    if (before) { const after = toWorld(px, py); view.cx += before.x - after.x; view.cz += before.z - after.z; }
    draw();
  }

  function pick(it) {
    picked = it || null;
    const c = picked && coords.get(picked.name);
    if (c) centreOn(c.x, c.z, Math.min(view ? view.mpp : 3, 3));
    else draw();
    paintCard();
  }

  function paintCard() {
    if (!cardEl) return;
    if (!picked) { cardEl.innerHTML = ''; return; }
    const c = coords.get(picked.name), m = me();
    const far = c && m ? Math.hypot(c.x - m.x, c.z - m.z) : null;
    const dist = far == null ? 'not on this map' : far > 1000 ? (far / 1000).toFixed(1) + ' km away' : Math.round(far) + ' m away';
    cardEl.innerHTML = `<div style="margin:10px 12px;padding:12px;border-radius:14px;background:#2c2c2e;">
      <div style="font:700 17px -apple-system,'Segoe UI',sans-serif;">${esc(picked.name)}</div>
      <div style="color:#c7c7cc;font:500 13px sans-serif;margin-top:3px;">${esc(picked.state || '')}${picked.state ? ' · ' : ''}${dist}</div>
      <div style="display:flex;gap:8px;margin-top:10px;">
        ${c ? `<button type="button" id="mp-dir" style="flex:1;padding:12px 6px;border:none;border-radius:12px;background:#1a73e8;color:#fff;font:700 15px sans-serif;cursor:pointer;">🧭 Directions</button>` : ''}
        <button type="button" id="mp-go" style="flex:1;padding:12px 6px;border:${c ? '2px solid #1a73e8' : 'none'};border-radius:12px;background:${c ? 'transparent' : '#1a73e8'};color:${c ? '#8ab4f8' : '#fff'};font:700 15px sans-serif;cursor:pointer;">🌀 Teleport here</button>
      </div></div>`;
    cardEl.querySelector('#mp-go').addEventListener('click', () => go(picked));
    const dirBtn = cardEl.querySelector('#mp-dir');
    if (dirBtn) dirBtn.addEventListener('click', () => directions(picked));
  }

  function directions(it) {
    const c = it && coords.get(it.name);
    if (!c) return;
    env.close();
    startDirections({ name: it.name, x: c.x, z: c.z });
  }

  function go(it) {
    const P = T() && T().places;
    if (!it || !P) return;
    env.close();
    P.go(it.name);
  }

  function paintList() {
    if (!listEl) return;
    const hits = search(q.value);
    if (!q.value.trim()) { listEl.innerHTML = ''; return; }
    listEl.innerHTML = hits.length
      ? hits.slice(0, 40).map((it, i) => `<button type="button" class="ph-row" data-i="${i}" style="margin:0 12px 6px;width:calc(100% - 24px);padding:9px 12px;">
          ${coords.has(it.name) ? '📍' : '🌀'} ${esc(it.name)}<br><span>${esc(it.state || '')}</span></button>`).join('')
      : '<p class="ph-empty" style="margin:0 12px;">No places match that.</p>';
    listEl.querySelectorAll('.ph-row').forEach((b) => b.addEventListener('click', () => { pick(hits[+b.dataset.i]); q.value = ''; paintList(); }));
  }

  function makeShell() {
    shell = document.createElement('div');
    shell.innerHTML = `
      <div style="position:relative;padding:10px 12px 8px;">
        <input id="mp-q" type="search" data-nogamekeys autocomplete="off" spellcheck="false" maxlength="40" placeholder="🔎 Search here"
          style="width:100%;box-sizing:border-box;padding:11px 14px;border-radius:22px;border:none;background:#fff;color:#202124;font:500 15px -apple-system,'Segoe UI',sans-serif;box-shadow:0 2px 6px #0006;outline:none;">
      </div>
      <div id="mp-list"></div>
      <div style="position:relative;margin:0 12px;border-radius:14px;overflow:hidden;">
        <canvas id="mp-map" width="416" height="300" style="display:block;width:100%;height:300px;touch-action:none;cursor:grab;"></canvas>
        <div style="position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px;">
          <button type="button" data-z="in" class="mp-btn">+</button><button type="button" data-z="out" class="mp-btn">−</button><button type="button" data-z="me" class="mp-btn" title="Where am I">◎</button>
        </div>
      </div>
      <div id="mp-card"></div>
      <p style="color:#8e8e93;font-size:12px;margin:8px 14px 12px;line-height:1.4;">Drag to move the map, scroll or + − to zoom. Tap a red pin, or search, then Directions (walk there) or Teleport. Places you have not found yet are not on the map.</p>`;
    const st = document.createElement('style');
    st.textContent = '.mp-btn{width:34px;height:34px;border-radius:10px;border:none;background:#fff;color:#202124;font:700 18px sans-serif;cursor:pointer;box-shadow:0 2px 6px #0006;}';
    shell.appendChild(st);
    q = shell.querySelector('#mp-q'); listEl = shell.querySelector('#mp-list'); cardEl = shell.querySelector('#mp-card');
    cv = shell.querySelector('#mp-map'); ctx = cv.getContext('2d');
    q.addEventListener('input', paintList);
    q.addEventListener('search', paintList);
    q.__onEnter = () => { const h = search(q.value)[0]; if (h) { pick(h); q.value = ''; paintList(); q.blur(); } };
    shell.querySelectorAll('.mp-btn').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.z === 'in') zoom(1 / 1.6); else if (b.dataset.z === 'out') zoom(1.6);
      else { const m = me(); if (m) centreOn(m.x, m.z, 3); }
    }));
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.addEventListener('pointerdown', (e) => { const [px, py] = pos(e); drag = { px, py, cx: view.cx, cz: view.cz, moved: 0 }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const [px, py] = pos(e);
      drag.moved = Math.max(drag.moved, Math.hypot(px - drag.px, py - drag.py));
      view.cx = drag.cx - (px - drag.px) * view.mpp; view.cz = drag.cz - (py - drag.py) * view.mpp; draw();
    });
    cv.addEventListener('pointerup', (e) => {
      const d = drag; drag = null;
      if (!d || d.moved > 5) return;
      // a tap: the nearest pin within 16 px
      const [px, py] = pos(e);
      let best = null, bd = 16;
      for (const it of items) { const c = coords.get(it.name); if (!c) continue; const [x, y] = toPx(c.x, c.z); const dd = Math.hypot(x - px, y - py); if (dd < bd) { bd = dd; best = it; } }
      if (best) pick(best);
    });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const [px, py] = pos(e); zoom(e.deltaY > 0 ? 1.25 : 0.8, px, py); }, { passive: false });
  }

  return {
    id: 'maps', name: 'Maps', icon: '🗺️', title: '🗺️ Maps', live: true,
    bg: 'linear-gradient(160deg,#ffffff 0%,#e8f0fe 40%,#34a853 41%,#34a853 55%,#fbbc04 56%,#fbbc04 70%,#ea4335 71%)',
    paint(content) {
      const fresh = !shell || !content.contains(shell);
      if (!shell) makeShell();
      if (fresh) {
        content.innerHTML = ''; content.appendChild(shell);
        load();
        const m = me();
        if (!view && m) centreOn(m.x, m.z, 8);
        else if (!view) centreOn(0, 0, 20);
      } else if (!drag) {
        try { coords = T().places.coords(); } catch (e) { /* keep the old ones */ }
      }
      draw(); paintCard();
    },
    close() { picked = null; if (q) { q.value = ''; paintList(); } if (shell && shell.parentNode) shell.parentNode.removeChild(shell); view = null; },
    // for tests: search and teleport without the screen
    _test: { search: (t) => search(t).map((it) => it.name), coords: () => coords, pick: (name) => pick(items.find((it) => it.name === name)) },
  };
}
