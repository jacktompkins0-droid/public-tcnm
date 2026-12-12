// hud.js — DOM overlay: speed, throttle, prompts, toasts, help, minimap, spawn menu
let speedEl, throttleEl, promptEl, toastEl, trainEl, helpEl, locEl, nextEl;
let clockEl = null, schedEl = null, schedBody = null, schedOpen = false, schedFull = false;
let mapCanvas, mapCtx, mapWrap, mapLine = null, mapStations = [], mapBounds = null;
let mapExpandBtn = null, mapEnlargedFlag = false, mapSwitches = [], mapOnSwitch = null;
const MAP_W = 340, MAP_H = 200;          // the corner minimap's base buffer size
let airCanvas, airCtx, airWrap, airAirports = null, airDepot = null, airHubs = null;
const AIR_W = 300, AIR_H = 130;          // plane-map base size (×1)
const AIR_SCALES = [1, 1.5, 2];          // Normal / Big / Huge — cycled by the ⤢ button
let airScale = 1;
let menuEl = null, menuDir = 1, menuCallbacks = null, menuStationEl = null, menuDirBtn = null;
let toastTimer = null;
let coinNEl = null, keyNEl = null, jobEl = null, storeOnBuy = null, storeOnPreview = null, storeUnit = '🪙';
let storeItems = [];
let storeFocus = null;

// The left-side tool buttons (Reset, Sky, Hangar, Store, Photo, Character) drop
// themselves into this flex column instead of each hardcoding a top: offset — so
// they never overlap and can grow into big, easy taps on touch screens.
function mountTool(btn) { (document.getElementById('hud-tools') || document.body).appendChild(btn); }

export function initHud() {
  const root = document.getElementById('hud');
  root.innerHTML = `
    <div id="hud-logo" class="panel">
      <div class="herald">TCNM</div>
      <div class="herald-sub">Texas, Colorado &amp; New Mexico Ry.</div>
      <div id="hud-loc" class="loc"></div>
      <div id="hud-clock" class="loc" title="Tap for arrivals">12:00 PM</div>
    </div>
    <div id="hud-sched" class="panel" style="display:none">
      <div class="sched-head">Arrivals</div>
      <input id="hud-sched-find" type="text" placeholder="Look up a station" autocomplete="off" spellcheck="false">
      <div id="hud-sched-body"></div>
    </div>
    <div id="hud-map" class="panel">
      <div id="map-modes">
        <button type="button" data-mode="main">Main line</button>
        <button type="button" data-mode="mini" class="on">Mini</button>
        <button type="button" data-mode="all">All lines</button>
        <button type="button" data-mode="trains">Trains</button>
      </div>
      <canvas id="hud-map-canvas" width="340" height="200"></canvas>
      <button id="map-expand" type="button" title="Make the map big">Big</button>
    </div>
    <div id="hud-airmap" class="panel"><div class="airmap-title"><span>✈ AIR TRAFFIC</span><button id="airmap-size" type="button" title="Make the plane map bigger">⤢ Size</button></div><canvas id="hud-airmap-canvas" width="300" height="130"></canvas></div>
    <div id="hud-train" class="panel" style="display:none">
      <div id="hud-train-name"></div>
      <div class="bigspeed"><span id="hud-speed">0</span><span class="unit"> mph</span></div>
      <div id="hud-next" style="margin-top:2px;font:600 13px 'Segoe UI',Verdana,sans-serif;color:#f2c12e"></div>
      <div id="hud-throttle"></div>
    </div>
    <div id="hud-toast"></div>
    <div id="hud-prompt"></div>
    <div id="hud-help" class="panel small"></div>
    <div id="spawn-menu" style="display:none">
      <div class="menu-card">
        <div class="menu-head">
          <span id="menu-station">Spawn a train</span>
          <button id="menu-dir" class="menu-btn dir"></button>
        </div>
        <div id="menu-tabs">
          <button class="tab-btn active" data-tab="trains">🚂 Trains</button>
          <button class="tab-btn" data-tab="engines">🚃 Engines</button>
          <button class="tab-btn" data-tab="cars">🛤 Cars</button>
        </div>
        <div id="menu-list"></div>
        <div class="menu-foot">
          <button id="menu-uncouple" class="menu-btn">✂ Uncouple last car</button>
          <button id="menu-remove" class="menu-btn">🗑 Remove nearest train</button>
          <button id="menu-close" class="menu-btn">✕ Close</button>
        </div>
      </div>
    </div>
    <div id="tp-menu" style="display:none">
      <div class="menu-card">
        <div class="menu-head"><span>🌀 Teleport to a station</span></div>
        <div id="tp-search-row" style="display:flex;gap:8px;align-items:center;margin:-2px 0 10px;">
          <input id="tp-search" type="search" maxlength="40" autocomplete="off" spellcheck="false" placeholder="🔎 Search places… (type, then Enter)" aria-label="Search places" style="flex:1;min-width:0;padding:9px 12px;border-radius:10px;border:1px solid #3a5280;background:#0e1828;color:#fff;font:600 15px 'Segoe UI',Verdana,sans-serif;outline:none;">
          <span id="tp-count" style="font:700 12px 'Segoe UI',Verdana,sans-serif;opacity:.7;white-space:nowrap;"></span>
        </div>
        <div id="tp-list"></div>
        <div id="tp-none" style="display:none;padding:14px 4px;text-align:center;opacity:.8;font-size:14px;">No places match that. Try fewer letters.</div>
        <div class="menu-foot"><button id="tp-close" class="menu-btn">✕ Close</button></div>
      </div>
    </div>
    <div id="hud-coins" style="position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:32;
      background:rgba(14,24,44,0.78);color:#f2c12e;border:2px solid rgba(242,193,46,0.6);border-radius:14px;
      padding:5px 18px;font:800 19px 'Segoe UI',Verdana,sans-serif;pointer-events:none;
      box-shadow:0 2px 8px rgba(0,0,0,0.4);">🪙 <span id="hud-coin-n">0</span> · 🔑 <span id="hud-key-n">0</span></div>
    <div id="hud-job" style="position:fixed;top:52px;left:50%;transform:translateX(-50%);z-index:32;
      background:rgba(20,40,28,0.82);color:#e7f6ec;border:1px solid rgba(120,220,150,0.45);border-radius:12px;
      padding:4px 15px;font:600 13px 'Segoe UI',Verdana,sans-serif;pointer-events:none;display:none;
      max-width:82vw;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>
    <div id="store-menu" style="position:fixed;inset:0;display:none;align-items:center;justify-content:center;
      z-index:60;background:rgba(8,14,26,0.5);pointer-events:auto;">
      <div class="menu-card">
        <div class="menu-head"><span id="store-title">🛒 Train & Plane Store</span><span id="store-coins" class="menu-btn dir" style="pointer-events:none">🪙 0</span></div>
        <div id="store-list"></div>
        <div id="store-promo" style="display:flex;gap:8px;align-items:center;padding:10px 4px 0;">
          <input id="store-promo-in" type="text" maxlength="24" autocomplete="off" placeholder="Promo code" style="flex:1;padding:8px 10px;border-radius:10px;border:1px solid #3a5280;background:#0e1828;color:#fff;font:600 15px 'Segoe UI',Verdana,sans-serif;">
          <button id="store-promo-go" class="menu-btn" type="button">Apply</button>
          <span id="store-promo-see" style="font:500 9px sans-serif;color:#2a3a50;cursor:pointer;opacity:0.35;user-select:none;padding:2px 4px;" title="">see</span>
        </div>
        <div id="store-promo-note" style="display:none;padding:6px 2px 0;font:700 13px 'Segoe UI',Verdana,sans-serif;color:#8fd18a;">Promo is on. Every coin price is free.</div>
        <div id="store-promo-reveal" style="display:none;padding:6px 2px 0;font:600 12px 'Segoe UI',Verdana,sans-serif;color:#8fd18a;"></div>
        <div class="menu-foot">
          <button id="store-unlock" class="menu-btn dir" style="display:none">Unlock</button>
          <button id="store-close" class="menu-btn">✕ Close</button>
        </div>
      </div>
    </div>
  `;
  speedEl = document.getElementById('hud-speed');
  nextEl = document.getElementById('hud-next');
  throttleEl = document.getElementById('hud-throttle');
  promptEl = document.getElementById('hud-prompt');
  toastEl = document.getElementById('hud-toast');
  trainEl = document.getElementById('hud-train');
  helpEl = document.getElementById('hud-help');
  locEl = document.getElementById('hud-loc');
  clockEl = document.getElementById('hud-clock');
  schedEl = document.getElementById('hud-sched');
  schedBody = document.getElementById('hud-sched-body');
  clockEl.addEventListener('click', (e) => { e.stopPropagation(); toggleSchedule(); });
  mapWrap = document.getElementById('hud-map');
  mapCanvas = document.getElementById('hud-map-canvas');
  mapCtx = mapCanvas.getContext('2d');
  // the ⤢ Big Map button: blow the map up to ~90% of the screen so you can read
  // train names and tap switches to throw them from anywhere
  mapExpandBtn = document.getElementById('map-expand');
  const toggleBig = (e) => { e.preventDefault(); e.stopPropagation(); setMapEnlarged(!mapEnlargedFlag); };
  mapExpandBtn.addEventListener('click', toggleBig);
  mapExpandBtn.addEventListener('touchstart', toggleBig, { passive: false });
  document.querySelectorAll('#map-modes button').forEach(btn => {
    const pick = (e) => { e.preventDefault(); e.stopPropagation(); setMapMode(btn.dataset.mode); };
    btn.addEventListener('click', pick);
    btn.addEventListener('touchstart', pick, { passive: false });
  });
  mapCanvas.addEventListener('click', onMapClick);
  mapCanvas.addEventListener('touchstart', onMapClick, { passive: false });
  window.addEventListener('resize', () => { if (mapEnlargedFlag) sizeEnlargedMap(); });
  airWrap = document.getElementById('hud-airmap');
  airCanvas = document.getElementById('hud-airmap-canvas');
  airCtx = airCanvas.getContext('2d');
  airWrap.style.display = 'none';
  // restore the saved plane-map size, then wire the ⤢ button to cycle Normal → Big → Huge
  const savedScale = parseFloat(localStorage.getItem('tcnm_airmap_scale'));
  setAirMapScale(AIR_SCALES.includes(savedScale) ? savedScale : 1);
  const cycleAirSize = (e) => {
    e.preventDefault(); e.stopPropagation();
    const next = AIR_SCALES[(AIR_SCALES.indexOf(airScale) + 1) % AIR_SCALES.length];
    setAirMapScale(next);
    toast(next === 1 ? '🛩 Plane map: Normal' : next < 2 ? '🛩 Plane map: Big' : '🛩 Plane map: HUGE!', 1300);
  };
  const airSizeBtn = document.getElementById('airmap-size');
  airSizeBtn.addEventListener('click', cycleAirSize);
  airSizeBtn.addEventListener('touchstart', cycleAirSize, { passive: false });
  menuEl = document.getElementById('spawn-menu');
  menuStationEl = document.getElementById('menu-station');
  coinNEl = document.getElementById('hud-coin-n');
  keyNEl = document.getElementById('hud-key-n');
  jobEl = document.getElementById('hud-job');
  initKeypad();
  document.getElementById('store-close').addEventListener('click', () => hideStoreMenu());
  document.getElementById('store-unlock').addEventListener('click', () => {
    if (storeFocus && storeOnBuy) storeOnBuy(storeFocus);
  });
  document.getElementById('store-list').addEventListener('click', (e) => {
    const btn = e.target.closest('.store-item');
    if (!btn) return;
    if (storeOnPreview) {
      storeFocus = btn.dataset.id;
      storeOnPreview(btn.dataset.id);
      for (const el of document.querySelectorAll('#store-list .store-item')) {
        el.style.borderColor = el === btn ? 'var(--c)' : 'transparent';
      }
      paintStoreUnlock();
      return;
    }
    if (!btn.classList.contains('owned') && storeOnBuy) storeOnBuy(btn.dataset.id);
  });

  // the auto-spacing column the left-side tool buttons live in, plus the touch
  // overrides that make everything finger-sized on an iPad / phone
  const tools = document.createElement('div');
  tools.id = 'hud-tools';
  document.body.appendChild(tools);
  const toolStyle = document.createElement('style');
  toolStyle.textContent = `
    #hud-tools { position: fixed; top: 118px; left: 14px; z-index: 30;
      display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
      pointer-events: none; }
    .hud-tool { pointer-events: auto; cursor: pointer; user-select: none;
      -webkit-tap-highlight-color: transparent; white-space: nowrap;
      background: rgba(14,24,44,0.6); color: #c9d4dd; border: 1px solid rgba(255,255,255,0.25);
      border-radius: 10px; padding: 4px 12px; font: 600 12px "Segoe UI", Verdana, sans-serif; }
    /* on touch devices: bigger taps, more breathing room, and drop the
       keyboard-only help line (it's meaningless and overlaps the joystick) */
    body.tcnm-touch #hud-tools { top: 122px; gap: 11px; }
    body.tcnm-touch .hud-tool { font-size: 15px; padding: 9px 16px; border-radius: 12px; }
    body.tcnm-touch #hud-help { display: none; }
  `;
  document.head.appendChild(toolStyle);
}

// --- minimap -----------------------------------------------------------------
// lines: array of { pts: [[x,z],...], color, width, dash } — main, branches, spurs, subway
// onSwitch(index) is called when a switch square is tapped on the Big Map — it
// flips that junction (index matches the `switches` array passed to updateMap).
export function initMap(lines, stations, bounds, onSwitch) {
  mapBounds = bounds;
  mapLine = lines.map(l => Array.isArray(l) ? { pts: l } : l);
  mapStations = stations;
  mapOnSwitch = onSwitch || null;
  const main = mapLine.filter(l => l.role === 'main');
  mainBounds = boundsFromPts(main.map(l => l.pts.map(p => [p[0], p[1]])));
  if (mapCanvas && !mapEnlargedFlag) {
    mapCanvas.width = MAP_W;
    mapCanvas.height = MAP_H;
  }
}

function mapXY(x, z) {
  const b = mapView || mapBounds;
  const pad = 10;
  const w = mapCanvas.width - pad * 2, h = mapCanvas.height - pad * 2;
  return [
    pad + ((x - b.minX) / b.sizeX) * w,
    pad + ((z - b.minZ) / b.sizeZ) * h,
  ];
}

// Mini stays on you. Main line frames just the main railroad. Trains frames every train.
function mapViewFor(playerXZ, trains) {
  if (mapMode === 'main' && mainBounds) return mainBounds;
  if (mapMode === 'all') return mapBounds;
  if (mapMode === 'trains') {
    const pts = [];
    if (playerXZ) pts.push([playerXZ.x, playerXZ.z]);
    for (const t of trains || []) pts.push([t.x, t.z]);
    if (pts.length) return boundsFromPts([pts]);
  }
  if (!playerXZ || !mapBounds) return mapBounds;
  const aspect = mapCanvas.width / Math.max(1, mapCanvas.height);
  const halfZ = 520;
  const halfX = halfZ * aspect;
  return {
    minX: playerXZ.x - halfX,
    minZ: playerXZ.z - halfZ,
    sizeX: halfX * 2,
    sizeZ: halfZ * 2,
  };
}

// a tiny label, flipped to the left of its anchor if it would run off the right edge
function mapLabel(ctx, text, x, y, color) {
  if (!text) return;
  const w = ctx.measureText(text).width;
  let lx = x;
  if (x + w > mapCanvas.width - 2) lx = Math.max(2, x - w - 12);
  ctx.fillStyle = color;
  ctx.fillText(text, lx, y);
}

export function setMapVisible(v) { mapWrap.style.display = v ? 'block' : 'none'; }
export function mapVisible() { return mapWrap.style.display !== 'none'; }

// fit the Big Map canvas into ~90% of the screen while keeping the world's
// proportions, so the route isn't stretched and labels have room
function sizeEnlargedMap() {
  const b = (mapMode === 'main' && mainBounds) ? mainBounds : mapBounds;
  const aspect = b ? b.sizeX / b.sizeZ : MAP_W / MAP_H;
  const availW = window.innerWidth * 0.9, availH = window.innerHeight * 0.82;
  let w, h;
  if (availW / availH > aspect) { h = availH; w = h * aspect; }
  else { w = availW; h = w / aspect; }
  mapCanvas.width = Math.round(w);
  mapCanvas.height = Math.round(h);
}

export function setMapEnlarged(v) {
  mapEnlargedFlag = v;
  if (v) mapWrap.style.display = 'block';   // can't enlarge a hidden map
  mapWrap.classList.toggle('enlarged', v);
  if (mapExpandBtn) mapExpandBtn.textContent = v ? '✕ Close' : '⤢ Big';
  if (!v) mapMode = 'mini';
  else if (mapMode === 'mini') mapMode = 'main';
  paintModeButtons();
  if (v) sizeEnlargedMap();
  else { mapCanvas.width = MAP_W; mapCanvas.height = MAP_H; }
}
export function mapEnlarged() { return mapEnlargedFlag; }

// tap/click a switch square on the Big Map to flip that junction
function onMapClick(e) {
  if (!mapEnlargedFlag || !mapOnSwitch || !mapSwitches.length) return;
  e.preventDefault();
  const rect = mapCanvas.getBoundingClientRect();
  const pt = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
  const cx = (pt.clientX - rect.left) * (mapCanvas.width / rect.width);
  const cy = (pt.clientY - rect.top) * (mapCanvas.height / rect.height);
  let best = -1, bd = 24;                  // hit radius, in canvas pixels (~screen px)
  for (let i = 0; i < mapSwitches.length; i++) {
    const [sx, sy] = mapXY(mapSwitches[i].x, mapSwitches[i].z);
    const d = Math.hypot(sx - cx, sy - cy);
    if (d < bd) { bd = d; best = i; }
  }
  if (best >= 0) mapOnSwitch(best);
}

let mapMode = 'mini';
let mapView = null;
let mainBounds = null;

function paintModeButtons() {
  document.querySelectorAll('#map-modes button').forEach(b => {
    b.classList.toggle('on', b.dataset.mode === mapMode);
  });
}

function boundsFromPts(ptLists) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const pts of ptLists) {
    for (const p of pts) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minZ) minZ = p[1];
      if (p[1] > maxZ) maxZ = p[1];
    }
  }
  if (!isFinite(minX)) return mapBounds;
  const padX = Math.max(80, (maxX - minX) * 0.08);
  const padZ = Math.max(80, (maxZ - minZ) * 0.08);
  return {
    minX: minX - padX, maxX: maxX + padX,
    minZ: minZ - padZ, maxZ: maxZ + padZ,
    sizeX: (maxX - minX) + padX * 2,
    sizeZ: (maxZ - minZ) + padZ * 2,
  };
}

function setMapMode(mode) {
  mapMode = mode;
  paintModeButtons();
  if (mode === 'mini') setMapEnlarged(false);
  else if (!mapEnlargedFlag) setMapEnlarged(true);
  else sizeEnlargedMap();
}

export function updateMap(trainDots, playerXZ, switches, facing) {
  if (!mapLine || mapWrap.style.display === 'none') return;
  mapSwitches = switches || [];            // keep for tap hit-testing on the Big Map
  const big = mapEnlargedFlag;
  mapView = mapViewFor(playerXZ, trainDots);
  const ctx = mapCtx;
  ctx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
  ctx.fillStyle = 'rgba(14, 28, 24, 0.45)';
  ctx.fillRect(0, 0, mapCanvas.width, mapCanvas.height);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const showLine = (line) => mapMode !== 'main' || line.role === 'main';
  for (let li = 0; li < mapLine.length; li++) {
    const line = mapLine[li];
    if (!showLine(line)) continue;
    ctx.strokeStyle = mapMode === 'trains'
      ? 'rgba(255,255,255,0.22)'
      : (line.role === 'main' ? 'rgba(255,255,255,0.9)' : (line.color || 'rgba(255,255,255,0.4)'));
    ctx.lineWidth = (line.role === 'main' ? 3 : (line.width || 2)) * (big ? 1.4 : 1.2);
    ctx.setLineDash(mapMode === 'main' ? [] : (line.dash || []));
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i < line.pts.length; i++) {
      const [x, y] = mapXY(line.pts[i][0], line.pts[i][1]);
      // skip the long empty jumps (Texas to New York) so they don't slash the map
      if (i > 0) {
        const prev = line.pts[i - 1];
        const jump = Math.hypot(line.pts[i][0] - prev[0], line.pts[i][1] - prev[1]);
        if (jump > 2500) { pen = false; continue; }
      }
      if (!pen) { ctx.moveTo(x, y); pen = true; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // switches only on the main-line map
  if (mapMode === 'main' && switches) {
    const sz = big ? 8 : 5;
    for (const sw of switches) {
      const [x, y] = mapXY(sw.x, sw.z);
      if (x < 0 || y < 0 || x > mapCanvas.width || y > mapCanvas.height) continue;
      ctx.fillStyle = sw.branch ? '#f2a31a' : '#37c46a';
      ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    }
  }
  const labels = [];
  const canLabel = (x, y) => {
    for (const q of labels) if (Math.hypot(q[0] - x, q[1] - y) < 36) return false;
    labels.push([x, y]);
    return true;
  };
  let nameStations = mapStations;
  if (mapMode === 'mini' && playerXZ) {
    nameStations = mapStations
      .map(st => ({ st, d: Math.hypot(st.x - playerXZ.x, st.z - playerXZ.z) }))
      .filter(s => s.d < 900)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .map(s => s.st);
  }
  const named = new Set(mapMode === 'trains' ? [] : nameStations);
  ctx.font = 'bold 12px Verdana, sans-serif';
  for (const st of mapStations) {
    const [x, y] = mapXY(st.x, st.z);
    if (x < -12 || y < -12 || x > mapCanvas.width + 12 || y > mapCanvas.height + 12) continue;
    ctx.fillStyle = '#f2c12e';
    ctx.beginPath(); ctx.arc(x, y, mapMode === 'trains' ? 2.5 : 4, 0, Math.PI * 2); ctx.fill();
    if (st.name && named.has(st) && canLabel(x, y)) mapLabel(ctx, st.name, x + 6, y, '#ffe9a8');
  }
  for (const t of trainDots) {
    const [x, y] = mapXY(t.x, t.z);
    if (x < -16 || y < -16 || x > mapCanvas.width + 16 || y > mapCanvas.height + 16) continue;
    const len = t.active ? (big ? 16 : 12) : (big ? 12 : 9);
    const w = len * 0.42;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t.yaw || 0);
    if (t.active) {
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(-w * 0.7, -len * 0.7, w * 1.4, len * 1.4);
    }
    ctx.fillStyle = t.color || '#ffffff';
    ctx.strokeStyle = '#11203a';
    ctx.lineWidth = 1;
    // nose points down the map the same way the player arrow does
    ctx.beginPath();
    ctx.moveTo(0, len * 0.55);
    ctx.lineTo(w * 0.55, len * 0.15);
    ctx.lineTo(w * 0.45, -len * 0.35);
    ctx.lineTo(-w * 0.45, -len * 0.35);
    ctx.lineTo(-w * 0.55, len * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a242e';
    ctx.fillRect(-w * 0.28, -len * 0.12, w * 0.56, len * 0.18);
    ctx.restore();
    if (mapMode === 'trains' && t.name && canLabel(x, y)) {
      mapLabel(ctx, t.active ? 'YOU · ' + t.name : t.name, x + len * 0.6, y, t.active ? '#dff6ff' : '#ffffff');
    } else if (t.active && mapMode !== 'trains') {
      mapLabel(ctx, 'YOU', x + len * 0.6, y, '#dff6ff');
    }
  }
  if (playerXZ) {
    const [x, y] = mapXY(playerXZ.x, playerXZ.z);
    const yaw = facing || 0;
    const tip = big ? 14 : 10;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(yaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#11203a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, tip);
    ctx.lineTo(tip * 0.55, -tip * 0.75);
    ctx.lineTo(0, -tip * 0.35);
    ctx.lineTo(-tip * 0.55, -tip * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(210,230,255,0.95)';
  const title = mapMode === 'main' ? 'Main line + heart'
    : (mapMode === 'all' ? 'All lines' : (mapMode === 'trains' ? 'Find a train' : 'Near you'));
  ctx.fillText(title, 10, 16);
  if (mapMode === 'main' && big) {
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(180,225,255,0.85)';
    ctx.fillText('Green square = straight   ·   orange = turned   ·   tap one to switch', 10, mapCanvas.height - 12);
  } else if (mapMode === 'all' && big) {
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(180,225,255,0.85)';
    ctx.fillText('White = main   ·   gold = heart   ·   dashed = spurs and underground', 10, mapCanvas.height - 12);
  }
}

// --- spawn menu (tabs: full trains / engines / single cars) --------------------
let menuTab = 'trains';
let menuLists = { trains: [], engines: [], cars: [] };

function renderMenuList() {
  const list = document.getElementById('menu-list');
  const items = menuLists[menuTab] || [];
  list.innerHTML = items.map(def => `
    <button class="train-card" data-id="${def.id}" style="--c:${def.color}">
      <span class="swatch"></span>
      <span class="card-text"><b>${def.name}</b><small>${def.desc || ''}</small></span>
    </button>`).join('');
  list.querySelectorAll('.train-card').forEach(btn => {
    btn.addEventListener('click', () => menuCallbacks.onSpawn(menuTab, btn.dataset.id, menuDir));
  });
}

// call again any time the lists change (e.g. a special train gets unlocked)
export function setMenuLists(trains, engines, cars) {
  menuLists = { trains, engines, cars };
  if (menuEl && menuEl.style.display !== 'none') renderMenuList();
}

export function initSpawnMenu(callbacks) {
  menuCallbacks = callbacks;
  document.querySelectorAll('#menu-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      menuTab = btn.dataset.tab;
      document.querySelectorAll('#menu-tabs .tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderMenuList();
    });
  });
  menuDirBtn = document.getElementById('menu-dir');
  const setDirLabel = () => {
    menuDirBtn.textContent = menuDir === 1 ? 'Spawn in the yard (Track ①)' : 'Track ② — Eastbound ➡';
  };
  menuDirBtn.addEventListener('click', () => { menuDir = -menuDir; setDirLabel(); });
  setDirLabel();
  document.getElementById('menu-uncouple').addEventListener('click', () => callbacks.onUncouple());
  document.getElementById('menu-remove').addEventListener('click', () => callbacks.onRemove());
  document.getElementById('menu-close').addEventListener('click', () => callbacks.onClose());
}

// the lines drawn on the map (main.js initMap): the phone's Maps app draws the same railways
export function mapLinesForApps() { return mapLine || []; }

// --- teleport menu ---------------------------------------------------------------
// 🔎 The search box at the top filters the cards live. It works on the cards in the list (not on the
// list main.js passed in), so cards other files add themselves (luggage.js's "Your suitcase") are found
// too. A card matches when every word typed starts a word of its name or its small line, ignoring case, accents and
// emoji ("lego", "galveston air", "silverton", "cota"). Enter (or a click) picks the highlighted card;
// ↑ ↓ move the highlight; Esc clears the box, a second Esc closes the menu.
const TP_SEARCH_MIN = 7;   // smaller lists (the pilot's three questions) need no search box
let tpHi = -1;
const tpNorm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function tpCards() { return [...document.querySelectorAll('#tp-list .tp-item')]; }
function tpVisible() { return tpCards().filter((c) => c.style.display !== 'none'); }
function tpHighlight(i) {
  const vis = tpVisible();
  for (const c of tpCards()) c.style.borderColor = '';
  tpHi = vis.length ? Math.max(0, Math.min(vis.length - 1, i)) : -1;
  const q = document.getElementById('tp-search');
  if (tpHi >= 0 && q && q.value.trim()) {
    vis[tpHi].style.borderColor = 'var(--c)';
    vis[tpHi].scrollIntoView({ block: 'nearest' });
  }
}
function tpFilter() {
  const q = document.getElementById('tp-search');
  const phrase = tpNorm(q ? q.value : '');
  const words = phrase.split(' ').filter(Boolean);
  const cards = tpCards();
  const nameHits = [], otherHits = [];
  cards.forEach((c, i) => {
    if (!c._tpName) {   // cache the plain text (and the menu's own order) once per card
      c._tpOrder = c.dataset.luggage ? -1 : i;
      const b = c.querySelector('b'), sm = c.querySelector('small');
      c._tpName = tpNorm(b ? b.textContent : c.textContent);
      c._tpAll = ' ' + c._tpName + ' ' + tpNorm(sm ? sm.textContent : '');
      c._tpWords = ' ' + c._tpName;
    }
    const ok = words.every((w) => c._tpAll.includes(' ' + w));   // each word starts a word ("air" is not in Fairbanks)
    c.style.display = ok ? '' : 'none';
    if (ok && words.length) (words.every((w) => c._tpWords.includes(' ' + w)) ? nameHits : otherHits).push(c);
  });
  // best first: the name is what you typed, then starts with it, then has it as one run of words, then has
  // every word somewhere; cards that only match on the small line come last. Ties keep the menu's own order.
  const list = document.getElementById('tp-list');
  const rank = (c) => {
    const n = c._tpName;
    if (n === phrase) return 0;
    if (n.startsWith(phrase)) return 1;
    return (' ' + n).includes(' ' + phrase) ? 2 : 3;
  };
  if (list && words.length) {
    const order = new Map(cards.map((c) => [c, c._tpOrder]));
    nameHits.sort((a, b) => rank(a) - rank(b) || order.get(a) - order.get(b));
    otherHits.sort((a, b) => order.get(a) - order.get(b));
    const want = [...nameHits, ...otherHits];
    const now = [...list.children].filter((c) => c.style.display !== 'none');
    if (want.some((c, i) => now[i] !== c)) for (const c of want) list.appendChild(c);
  } else if (list) {   // box emptied: put the cards back in the menu's own order
    const back = [...cards].sort((a, b) => a._tpOrder - b._tpOrder);
    if (back.some((c, i) => cards[i] !== c)) for (const c of back) list.appendChild(c);
  }
  const shown = words.length ? nameHits.length + otherHits.length : cards.length;
  const none = document.getElementById('tp-none');
  if (none) none.style.display = shown ? 'none' : 'block';
  const cnt = document.getElementById('tp-count');
  if (cnt) cnt.textContent = words.length ? `${shown} of ${cards.length}` : `${cards.length} places`;
  if (list && words.length) list.scrollTop = 0;
  tpHighlight(0);
}
function tpSearchReset(count) {
  const row = document.getElementById('tp-search-row');
  const q = document.getElementById('tp-search');
  if (!row || !q) return;
  q.value = '';
  const want = count >= TP_SEARCH_MIN;
  row.style.display = want ? 'flex' : 'none';
  if (want) {
    tpFilter();
    // focus straight away on a computer so you can just start typing; on a touch screen wait for a tap
    // (focusing there pops the keyboard up over the list)
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (!touch) setTimeout(() => { if (teleportMenuOpen()) q.focus({ preventScroll: true }); }, 0);
  } else if (document.activeElement === q) q.blur();
}
// While the search box has the keyboard, no game key may fire: walking, E, G, M, number keys, the
// capture-phase listeners in legoland.js, storeplay.js and the rest. This listener is added when hud.js is
// first loaded, before any other file adds one, so it runs first and stops the key going any further. Key-ups
// still go through so a key held down when the menu opened is let go of properly.
// Any other text box can ask for the same by having a data-nogamekeys attribute (the phone's Maps and Train times
// search boxes do); there Esc just lets go of the box.
window.addEventListener('keydown', (e) => {
  const q = document.getElementById('tp-search');
  const t = e.target;
  if (t && t !== q && t.dataset && 'nogamekeys' in t.dataset) {
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); t.blur(); }
    else if (e.key === 'Enter' && typeof t.__onEnter === 'function') { e.preventDefault(); t.__onEnter(); }
    return;
  }
  if (!q || t !== q) return;
  e.stopImmediatePropagation();
  if (e.key === 'Escape') {
    e.preventDefault();
    if (q.value) { q.value = ''; tpFilter(); } else { q.blur(); hideTeleportMenu(); }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const vis = tpVisible();
    const pick = vis[tpHi >= 0 ? tpHi : 0];
    if (pick) { q.blur(); pick.click(); }
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    tpHighlight(tpHi + (e.key === 'ArrowDown' ? 1 : -1));
  }
}, true);

export function initTeleportMenu(onPick) {
  document.getElementById('tp-close').addEventListener('click', () => hideTeleportMenu());
  document.getElementById('tp-menu').addEventListener('click', (e) => {
    const btn = e.target.closest('.tp-item');
    if (btn) onPick(btn.dataset.name);
  });
  const q = document.getElementById('tp-search');
  if (q) {
    q.addEventListener('input', tpFilter);
    q.addEventListener('search', tpFilter);   // the little ✕ inside a search box
  }
  // a card added a moment after the menu opened (the suitcase) joins the filter
  const list = document.getElementById('tp-list');
  if (list && window.MutationObserver) {
    new MutationObserver(() => {
      // only a new card counts (the filter's own re-ordering moves cards that already have _tpName)
      if (!tpCards().some((c) => !c._tpName)) return;
      if (teleportMenuOpen() && q && q.value.trim()) tpFilter();
      else {
        const cnt = document.getElementById('tp-count');
        if (cnt && q && !q.value.trim()) cnt.textContent = `${tpCards().length} places`;
      }
    }).observe(list, { childList: true });
  }
}

export function showTeleportMenu(stations, { title } = {}) {
  const list = document.getElementById('tp-list');
  list.innerHTML = stations.map(st => {
    const isFriend = !!(st.name && String(st.name).startsWith('👥'));
    const isBullet = !!(st.name && String(st.name).startsWith('🚄'));
    const c = isFriend ? '#5b9cff' : (isBullet ? '#3de0ff' : '#f2c12e');
    // Escape quotes in names for the data attribute
    const safe = String(st.name).replace(/"/g, '&quot;');
    return `
    <button class="train-card tp-item" data-name="${safe}" style="--c:${c}">
      <span class="swatch"></span>
      <span class="card-text"><b>${st.name}</b><small>${st.state || ''}</small></span>
    </button>`;
  }).join('');
  const head = document.querySelector('#tp-menu .menu-head span');
  if (head) head.textContent = title || '🌀 Teleport to a station';
  document.getElementById('tp-menu').style.display = 'flex';
  if (document.exitPointerLock) document.exitPointerLock();
  tpSearchReset(stations.length);
}

export function hideTeleportMenu() {
  document.getElementById('tp-menu').style.display = 'none';
  const q = document.getElementById('tp-search');
  if (q && document.activeElement === q) q.blur();
  const head = document.querySelector('#tp-menu .menu-head span');
  if (head) head.textContent = '🌀 Teleport to a station';
}
export function teleportMenuOpen() {
  const el = document.getElementById('tp-menu');
  return el && el.style.display !== 'none';
}

// --- coins & the active-job banner --------------------------------------------
export function setCoins(n) {
  if (coinNEl) coinNEl.textContent = n;
  if (storeUnit === '🪙') {
    const sc = document.getElementById('store-coins');
    if (sc) sc.textContent = '🪙 ' + n;
  }
}
export function setKeys(n) {
  if (keyNEl) keyNEl.textContent = n;
}

const clamp01 = (v) => (v > 1 ? 1 : (v > 0 ? v : 0));

export function setJob(job) {
  if (!jobEl) return;
  if (job) {
    if (job.html) {
      // a banner that brings its own markup (the Secret Agent job, agentjob.js)
      jobEl.innerHTML = job.html;
      jobEl.style.display = 'block';
      jobEl.style.background = job.danger ? 'rgba(48,12,16,0.9)' : 'rgba(12,20,40,0.88)';
      jobEl.style.borderColor = job.danger ? 'rgba(255,107,94,0.75)' : 'rgba(61,224,255,0.55)';
    } else if (job.spy) {
      // multi-part spy dossier: which part you're on, the tracker, the clock,
      // the alarm strikes you have left, plus live detection / upload meters
      const arrow = job.arrow || '↑';
      const dots = [];
      for (let i = 0; i < (job.parts || 1); i++) {
        dots.push(i < (job.part || 1) - 1 ? '●' : (i === (job.part || 1) - 1 ? '◉' : '○'));
      }
      const strikes = job.maxAlarms
        ? ` &nbsp;<span style="color:${job.alarms >= job.maxAlarms - 1 ? '#ff6b5e' : '#f2c12e'}">` +
          `${'✖'.repeat(job.alarms || 0)}${'○'.repeat(Math.max(0, job.maxAlarms - (job.alarms || 0)))} alarms</span>`
        : '';
      const clock = job.timeText
        ? ` &nbsp;<span style="color:${job.timeLow ? '#ff6b5e' : '#ffd98a'};font-weight:800">⏱ ${job.timeText}</span>`
        : '';
      const bar = (label, v, color) =>
        `<div style="display:flex;align-items:center;gap:6px;margin-top:3px;justify-content:center">` +
        `<span style="font-size:11px;opacity:.85">${label}</span>` +
        `<span style="display:inline-block;width:120px;height:7px;border-radius:4px;background:rgba(255,255,255,0.16);overflow:hidden">` +
        `<span style="display:block;height:100%;width:${Math.round(clamp01(v) * 100)}%;background:${color}"></span></span></div>`;

      let html =
        `<div style="font-size:11px;letter-spacing:1px;color:#8fd8ff">${job.partLabel || ''} ` +
        `<span style="opacity:.75">${dots.join(' ')}</span></div>` +
        `🕵 <b>${job.code || 'Mission'}</b> · ${job.title || ''}` +
        (job.toName ? ` <span style="opacity:.85">— ${job.toName}</span>` : '') +
        ` &nbsp;<span style="color:#3de0ff;font-size:18px;">${arrow}</span> ${job.distText || ''}` +
        clock + strikes + ` &nbsp;+${job.reward || 0}🪙`;
      if (job.hint) html += `<div style="font-size:11.5px;opacity:.8;margin-top:2px">${job.hint}</div>`;
      if (job.showAlert) html += bar('👁 SEEN', job.alert || 0, '#ff6b5e');
      if (job.showHack) html += bar('📡 UPLOAD', job.hack || 0, '#54e08a');
      jobEl.innerHTML = html;
      jobEl.style.display = 'block';
      jobEl.style.background = job.danger ? 'rgba(48,12,16,0.9)' : 'rgba(12,20,40,0.88)';
      jobEl.style.borderColor = job.danger ? 'rgba(255,107,94,0.75)' : 'rgba(61,224,255,0.55)';
    } else {
      jobEl.innerHTML = `📦 Deliver ${job.cargo} → <b>${job.toName}</b> &nbsp;+${job.reward}🪙`;
      jobEl.style.display = 'block';
      jobEl.style.background = 'rgba(20,40,28,0.82)';
      jobEl.style.borderColor = 'rgba(120,220,150,0.45)';
    }
  } else {
    jobEl.style.display = 'none';
  }
}

/**
 * Compass-style direction from camera/player yaw to a world target.
 * Yaw convention matches CameraRig: 0 faces world −Z (forward = (-sin y, -cos y)).
 */
export function trackerArrow(playerX, playerZ, yaw, tx, tz) {
  const dx = tx - playerX, dz = tz - playerZ;
  // forward (xz) and vector to target
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const len = Math.hypot(dx, dz) || 1;
  const txn = dx / len, tzn = dz / len;
  // signed angle from forward to target
  const cross = fx * tzn - fz * txn;
  const dot = fx * txn + fz * tzn;
  let d = Math.atan2(cross, dot);
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const step = Math.round(d / (Math.PI / 4));
  const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  return arrows[((step % 8) + 8) % 8];
}

// --- the cipher keypad (spy missions, PART 3) ---------------------------------
// A phone-style pad you punch the recovered code into. Wrong codes cost an
// alarm, so the buttons are big and the recovered digits stay on screen.
let padEl = null, padEntry = '', padLen = 4, padOnSubmit = null, padOnClose = null;

function renderKeypad() {
  const disp = document.getElementById('pad-display');
  if (!disp) return;
  const cells = [];
  for (let i = 0; i < padLen; i++) cells.push(padEntry[i] || '_');
  disp.textContent = cells.join(' ');
}

export function showKeypad({ title, hint, fragments, rule, tries, len = 4 }, onSubmit, onClose) {
  if (!padEl) return;
  padEntry = '';
  padLen = len;
  padOnSubmit = onSubmit;
  padOnClose = onClose;
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];
  padEl.querySelector('#pad-title').textContent = title || '🔐 Cipher keypad';
  padEl.querySelector('#pad-hint').innerHTML =
    (hint ? `${hint}<br>` : '') +
    (fragments ? `<b style="color:#3de0ff;letter-spacing:4px;font-size:17px">${fragments}</b><br>` : '') +
    (rule ? `<span style="color:#f2c12e">${rule}</span><br>` : '') +
    (tries != null ? `<span style="opacity:.8">${tries} attempt${tries === 1 ? '' : 's'} left — a wrong code trips an alarm.</span>` : '');
  padEl.querySelector('#pad-keys').innerHTML = keys.map(k =>
    `<button class="pad-key" data-k="${k}">${k}</button>`).join('');
  padEl.style.display = 'flex';
  renderKeypad();
}

export function hideKeypad() {
  if (padEl) padEl.style.display = 'none';
  padOnSubmit = null;
}

export function keypadOpen() { return !!padEl && padEl.style.display !== 'none'; }

/** Feed a physical key press into the pad. Returns true if it was consumed. */
export function keypadKey(code) {
  if (!keypadOpen()) return false;
  if (code === 'Escape') { const c = padOnClose; hideKeypad(); if (c) c(); return true; }
  if (code === 'Backspace') { padEntry = padEntry.slice(0, -1); renderKeypad(); return true; }
  if (code === 'Enter' || code === 'NumpadEnter') { padSubmit(); return true; }
  const m = /^(?:Digit|Numpad)(\d)$/.exec(code);
  if (m) { padPush(m[1]); return true; }
  return true;   // swallow everything else so the game doesn't act on it
}

function padPush(d) {
  if (padEntry.length >= padLen) return;
  padEntry += d;
  renderKeypad();
  if (padEntry.length === padLen) setTimeout(padSubmit, 180);
}

function padSubmit() {
  if (!padOnSubmit || padEntry.length < padLen) return;
  const fn = padOnSubmit, val = padEntry;
  padEntry = '';
  renderKeypad();
  fn(val);
}

function initKeypad() {
  padEl = document.createElement('div');
  padEl.id = 'pad-menu';
  padEl.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;' +
    'z-index:70;background:rgba(6,10,20,0.6);pointer-events:auto;';
  padEl.innerHTML = `
    <div class="menu-card" style="max-width:340px">
      <div class="menu-head"><span id="pad-title">🔐 Cipher keypad</span></div>
      <div id="pad-hint" style="padding:8px 12px;font:600 12.5px 'Segoe UI',Verdana,sans-serif;
        color:#cfe3ff;text-align:center;line-height:1.5"></div>
      <div id="pad-display" style="margin:2px 12px 10px;padding:10px;border-radius:10px;
        background:rgba(8,14,26,0.85);border:2px solid rgba(61,224,255,0.5);color:#3de0ff;
        font:800 30px 'Consolas',monospace;text-align:center;letter-spacing:10px"></div>
      <div id="pad-keys" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:0 12px 12px"></div>
      <div class="menu-foot"><button id="pad-close" class="menu-btn">✕ Abort</button></div>
    </div>`;
  document.body.appendChild(padEl);
  const st = document.createElement('style');
  st.textContent = `
    .pad-key { font:800 22px 'Segoe UI',Verdana,sans-serif; padding:14px 0; border-radius:10px;
      border:2px solid rgba(120,170,220,0.35); background:rgba(18,30,54,0.95); color:#e7f1ff;
      cursor:pointer; touch-action:manipulation; }
    .pad-key:active { background:rgba(61,224,255,0.35); }`;
  document.head.appendChild(st);
  const hit = (e) => {
    const b = e.target.closest('.pad-key');
    if (!b) return;
    e.preventDefault();
    const k = b.dataset.k;
    if (k === '⌫') { padEntry = padEntry.slice(0, -1); renderKeypad(); }
    else if (k === '✓') padSubmit();
    else padPush(k);
  };
  padEl.querySelector('#pad-keys').addEventListener('click', hit);
  padEl.querySelector('#pad-keys').addEventListener('touchstart', hit, { passive: false });
  padEl.querySelector('#pad-close').addEventListener('click', () => {
    const c = padOnClose; hideKeypad(); if (c) c();
  });
}

// --- the Store: spend coins on trains & planes --------------------------------
// items: [{ id, name, desc, color, cost, owned }]
// opts.unit '🔑' keeps the coin HUD alone and shows a key balance instead.
export function showStoreMenu(items, balance, onBuy, opts = {}) {
  storeOnBuy = onBuy;
  storeOnPreview = opts.onPreview || null;
  storeUnit = opts.unit || '🪙';
  storeItems = items;
  if (opts.focus) storeFocus = opts.focus;
  else if (!storeFocus || !items.some((it) => it.id === storeFocus)) storeFocus = items[0] && items[0].id;
  const titleEl = document.getElementById('store-title');
  if (titleEl) titleEl.textContent = opts.title || '🛒 Train & Plane Store';
  const sc = document.getElementById('store-coins');
  if (sc) sc.textContent = storeUnit + ' ' + balance;
  if (storeUnit === '🪙') setCoins(balance);
  const list = document.getElementById('store-list');
  list.innerHTML = items.map(it => {
    const afford = balance >= it.cost;
    const tag = it.owned
      ? '<span style="margin-left:auto;color:#67bb4d;font-weight:800;white-space:nowrap">✓ Owned</span>'
      : it.tag
        ? `<span style="margin-left:auto;color:#f2c12e;font-weight:800;white-space:nowrap">${it.tag}</span>`
        : `<span style="margin-left:auto;color:${afford ? '#f2c12e' : '#d89a9a'};font-weight:800;white-space:nowrap">${afford ? '' : '🔒 '}${storeUnit} ${it.cost}</span>`;
    const on = storeOnPreview && it.id === storeFocus;
    return `<button class="train-card store-item${it.owned ? ' owned' : ''}" data-id="${it.id}"
        style="--c:${it.color};${it.owned ? 'opacity:0.55;' : ''}${on ? 'border-color:var(--c);' : ''}">
      <span class="swatch"></span>
      <span class="card-text"><b>${it.name}</b><small>${it.desc || ''}</small></span>
      ${tag}
    </button>`;
  }).join('');
  paintStoreUnlock();
  const note = document.getElementById('store-promo-note');
  if (note) note.style.display = opts.promoOn ? 'block' : 'none';
  document.getElementById('store-menu').style.display = 'flex';
  if (document.exitPointerLock) document.exitPointerLock();
}

function paintStoreUnlock() {
  const b = document.getElementById('store-unlock');
  if (!b) return;
  if (!storeOnPreview) { b.style.display = 'none'; return; }
  b.style.display = '';
  const it = storeItems.find((row) => row.id === storeFocus);
  if (!it) { b.textContent = 'Pick a train'; return; }
  b.textContent = it.owned ? `${it.name} is yours` : (it.tag || `Unlock ${it.name} · ${storeUnit} ${it.cost}`);
}

export function initPromoBox(onApply) {
  const go = document.getElementById('store-promo-go');
  const input = document.getElementById('store-promo-in');
  const see = document.getElementById('store-promo-see');
  const reveal = document.getElementById('store-promo-reveal');
  const showUsed = () => {
    let list = [];
    try { const a = JSON.parse(localStorage.getItem('tcnm_used_promos') || '[]'); if (Array.isArray(a)) list = a; } catch (e) {}
    if (reveal) {
      reveal.style.display = list.length ? 'block' : 'none';
      reveal.textContent = list.length ? ('Used: ' + list.join(', ')) : '';
    }
  };
  if (see) see.addEventListener('click', (e) => { e.stopPropagation(); showUsed(); });
  if (!go || !input || !onApply) return;
  const run = (e) => {
    e.preventDefault(); e.stopPropagation();
    const v = (input.value || '').trim().toLowerCase();
    if (v === 'see' || v === 'seee') { showUsed(); input.value = ''; return; }
    onApply(input.value);
    input.value = '';
  };
  go.addEventListener('click', run);
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') run(e);
  });
}

export function hideStoreMenu() { document.getElementById('store-menu').style.display = 'none'; }
export function storeMenuOpen() {
  const el = document.getElementById('store-menu');
  return el && el.style.display !== 'none';
}

export function initStoreButton(open) {
  const btn = document.createElement('div');
  btn.id = 'hud-store';
  btn.className = 'hud-tool';
  btn.textContent = '🛒 Store';
  // gold accent so the spend-coins button stands out from the grey tools
  btn.style.color = '#f2c12e';
  btn.style.borderColor = 'rgba(242,193,46,0.45)';
  btn.style.fontWeight = '700';
  const go = (e) => { e.preventDefault(); open(); };
  btn.addEventListener('click', go);
  btn.addEventListener('touchstart', go, { passive: false });
  mountTool(btn);
}

export function showSpawnMenu(stationName, suggestedDir, dirLabel) {
  if (dirLabel) {
    if (suggestedDir) menuDir = suggestedDir;
    menuDirBtn.textContent = dirLabel;
    menuDirBtn.disabled = true;
    menuDirBtn.style.opacity = 0.7;
  } else {
    menuDirBtn.disabled = false;
    menuDirBtn.style.opacity = 1;
    if (suggestedDir) {
      menuDir = suggestedDir;
      menuDirBtn.textContent = menuDir === 1 ? 'Track ① — Westbound ⬅' : 'Track ② — Eastbound ➡';
    }
  }
  menuStationEl.textContent = `🚂 Spawn a train — ${stationName}`;
  renderMenuList();
  menuEl.style.display = 'flex';
  if (document.exitPointerLock) document.exitPointerLock();
}

export function hideSpawnMenu() { menuEl.style.display = 'none'; }
export function spawnMenuOpen() { return menuEl && menuEl.style.display !== 'none'; }

export function setLocation(text) { locEl.textContent = text; }

// t is the day cycle, 0 = 6:00 AM. A full cycle is one game day.
export function formatGameTime(t) {
  const mins = Math.floor((6 * 60 + ((t % 1) + 1) % 1 * 24 * 60) % (24 * 60));
  let h = Math.floor(mins / 60);
  const m = mins % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${String(m).padStart(2, '0')} ${ap}`;
}

export function setClock(text) { if (clockEl) clockEl.textContent = text; }

function applySchedule() {
  if (!schedEl) return;
  schedEl.style.display = schedOpen ? 'block' : 'none';
  schedEl.classList.toggle('sched-full', schedOpen && schedFull);
  const head = schedEl.querySelector('.sched-head');
  if (head) head.textContent = schedFull ? 'Arrivals — press S to close' : 'Arrivals';
  if (schedOpen && document.exitPointerLock) document.exitPointerLock();
}

export function scheduleQuery() {
  const el = document.getElementById('hud-sched-find');
  return el ? el.value.trim() : '';
}

export function toggleSchedule() {
  if (!schedOpen) {
    schedOpen = true;
    schedFull = false;
  } else if (!schedFull) {
    schedFull = true;
  } else {
    schedOpen = false;
    schedFull = false;
  }
  applySchedule();
  return schedOpen;
}
export function scheduleOpen() { return schedOpen; }
export function hideSchedule() {
  schedOpen = false;
  schedFull = false;
  applySchedule();
}

let dsEl = null;
let dsOpen = false;
export function toggleDsSchedule() {
  if (!dsEl) {
    dsEl = document.createElement('div');
    dsEl.className = 'panel';
    dsEl.style.cssText = 'position:fixed;top:64px;right:14px;width:440px;max-width:94vw;max-height:78vh;overflow:auto;z-index:40;display:none;padding:12px 14px;pointer-events:auto;';
    (document.getElementById('hud') || document.body).appendChild(dsEl);
  }
  dsOpen = !dsOpen;
  dsEl.style.display = dsOpen ? 'block' : 'none';
  if (dsOpen && document.exitPointerLock) document.exitPointerLock();
  return dsOpen;
}
export function dsScheduleOpen() { return dsOpen; }
export function hideDsSchedule() {
  dsOpen = false;
  if (dsEl) dsEl.style.display = 'none';
}
export function setDsSchedule(html) {
  if (dsEl) dsEl.innerHTML = html;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => {
    if (c === '&') return '&' + 'amp;';
    if (c === '<') return '&' + 'lt;';
    if (c === '>') return '&' + 'gt;';
    if (c === '"') return '&' + 'quot;';
    return '&' + '#39;';
  });
}

export function setStationLookup(groups) {
  if (!schedBody) return;
  if (!groups || !groups.length) {
    schedBody.innerHTML = '<div class="sched-empty">No station matches that. Try part of the name.</div>';
    return;
  }
  schedBody.innerHTML = groups.map(g => {
    const where = g.state ? `<div class="sched-empty">${esc(g.state)}</div>` : '';
    const trains = (g.trains && g.trains.length)
      ? g.trains.map(t =>
        `<div class="sched-stop"><span>${esc(t.name)}</span><b>${esc(t.when)}</b><em>${esc(t.eta)}</em></div>`
      ).join('')
      : '<div class="sched-empty">No train is heading there yet.</div>';
    return `<div class="sched-train"><div class="sched-name" style="border-color:#f2c12e">${esc(g.name)}</div>${where}${trains}</div>`;
  }).join('');
}

export function setSchedule(rows) {
  if (!schedBody) return;
  if (!rows || !rows.length) {
    schedBody.innerHTML = '<div class="sched-empty">No moving trains yet. Spawn one, drive it or press T, and it shows up here.</div>';
    return;
  }
  schedBody.innerHTML = rows.map(r => {
    const stops = (r.stops || []).map(s =>
      `<div class="sched-stop"><span>${esc(s.name)}</span><b>${esc(s.when)}</b><em>${esc(s.eta)}</em></div>`
    ).join('');
    return `<div class="sched-train"><div class="sched-name" style="border-color:${r.color || '#f2c12e'}">${esc(r.name)}</div>${stops}</div>`;
  }).join('');
}

export function setTrainPanel(name, mph, notch, reverse, braking, next) {
  if (!name) { trainEl.style.display = 'none'; return; }
  trainEl.style.display = 'block';
  document.getElementById('hud-train-name').textContent = name;
  speedEl.textContent = Math.round(mph);
  if (nextEl) nextEl.textContent = next || '';
  if (notch == null) { throttleEl.innerHTML = ''; return; }
  let bars = '';
  for (let i = 1; i <= 8; i++) bars += `<span class="bar ${i <= notch ? 'on' : ''}"></span>`;
  throttleEl.innerHTML =
    `<span class="rev ${reverse ? 'on' : ''}">${reverse ? 'REV' : 'FWD'}</span> ${bars}` +
    `${braking ? ' <span class="brake">BRAKE</span>' : ''}`;
}

export function setPrompt(text) {
  promptEl.textContent = text || '';
  promptEl.style.opacity = text ? 1 : 0;
}

export function toast(text, ms = 3200) {
  toastEl.textContent = text;
  toastEl.style.opacity = 1;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.opacity = 0; }, ms);
}

let coupleEl = null;
let coupleOnYes = null;
let coupleOnNo = null;

export function showCouplePrompt(nameA, nameB, onYes, onNo) {
  coupleOnYes = onYes;
  coupleOnNo = onNo;
  if (!coupleEl) {
    coupleEl = document.createElement('div');
    coupleEl.id = 'couple-card';
    coupleEl.style.cssText = `position:fixed; top:14px; right:14px; z-index:42;
      background:rgba(14,24,44,0.94); color:#e7f0f6; border:2px solid #f2c12e;
      border-radius:12px; padding:12px 14px; width:250px; max-width:80vw;
      font:600 14px "Segoe UI", Verdana, sans-serif; box-shadow:0 4px 14px rgba(0,0,0,0.45);`;
    document.body.appendChild(coupleEl);
  }
  coupleEl.innerHTML = `
    <div style="margin-bottom:10px;line-height:1.35">Should <b>${nameA}</b> and <b>${nameB}</b> couple?</div>
    <div style="display:flex; gap:8px">
      <button type="button" data-ans="yes" style="flex:1; padding:7px; border-radius:8px; border:0; background:#37c46a; color:#11203a; font:700 13px Verdana; cursor:pointer">Yes</button>
      <button type="button" data-ans="no" style="flex:1; padding:7px; border-radius:8px; border:0; background:#c8372e; color:#fff; font:700 13px Verdana; cursor:pointer">Cancel</button>
    </div>`;
  coupleEl.style.display = 'block';
  coupleEl.querySelector('[data-ans="yes"]').onclick = () => { hideCouplePrompt(); if (coupleOnYes) coupleOnYes(); };
  coupleEl.querySelector('[data-ans="no"]').onclick = () => { hideCouplePrompt(); if (coupleOnNo) coupleOnNo(); };
}
export function showUncoupleButton(onUncouple) {
  if (!coupleEl) return;
  coupleEl.innerHTML = `
    <div style="margin-bottom:10px;line-height:1.35">Trains are coupled.</div>
    <button type="button" data-ans="undo" style="width:100%; padding:7px; border-radius:8px; border:0; background:#c8372e; color:#fff; font:700 13px Verdana; cursor:pointer">Uncouple</button>`;
  coupleEl.style.display = 'block';
  coupleEl.querySelector('[data-ans="undo"]').onclick = () => { hideCouplePrompt(); if (onUncouple) onUncouple(); };
  if (coupleEl._hideTimer) clearTimeout(coupleEl._hideTimer);
  coupleEl._hideTimer = setTimeout(() => hideCouplePrompt(), 10000);
}
export function hideCouplePrompt() { if (coupleEl) coupleEl.style.display = 'none'; }
export function couplePromptOpen() { return !!(coupleEl && coupleEl.style.display !== 'none'); }

const HOWTO = [
  {
    title: 'How to play',
    body: 'This is a train world. You can walk, ride, drive, and fly. Click Next to see the keys.',
  },
  {
    title: 'Walk around',
    body: '<b>W A S D</b> walk<br><b>Shift</b> sprint<br><b>Space</b> jump<br><b>Mouse</b> look around<br><b>Scroll</b> zoom',
  },
  {
    title: 'Get a train',
    body: 'Step on a <b>yellow circle</b> to spawn a train.<br><b>E</b> board a train<br><b>T</b> take the controls<br><b>W / S</b> throttle and brake<br><b>E</b> hop off',
  },
  {
    title: 'Inside the engine',
    body: 'While driving, you can walk in the cab.<br><b>Arrow keys</b> run the throttle in the cab<br><b>C</b> switch the camera<br>Bump another train to couple it. Pick <b>Yes</b> or <b>Cancel</b>.',
  },
  {
    title: 'Map and stops',
    body: '<b>M</b> open the map<br>Use <b>Main line</b>, <b>All lines</b>, and <b>Trains</b><br><b>S</b> arrivals board<br>Type a station name to look it up<br><b>G</b> teleport to a station',
  },
  {
    title: 'More to do',
    body: '<b>F</b> flashlight<br><b>R</b> Volt Motors Roadster<br>Walk to a road car and press <b>E</b> to drive<br>Walk into a train to climb on top<br><b>P</b> plane map<br><b>[ ]</b> resize you',
  },
  {
    title: 'Ready',
    body: 'That is the main stuff. You can open this again with the <b>How to play</b> button.',
  },
];

let howtoEl = null;
let howtoStep = 0;

export function showHowTo(step = 0) {
  howtoStep = Math.max(0, Math.min(HOWTO.length - 1, step));
  if (!howtoEl) {
    howtoEl = document.createElement('div');
    howtoEl.id = 'howto';
    howtoEl.style.cssText = `position:fixed; inset:0; z-index:80; display:flex;
      align-items:center; justify-content:center; background:rgba(8,14,26,0.55);`;
    document.body.appendChild(howtoEl);
  }
  const page = HOWTO[howtoStep];
  const last = howtoStep === HOWTO.length - 1;
  howtoEl.innerHTML = `
    <div style="width:min(460px,90vw); background:#12203a; color:#e7f0f6;
      border:2px solid #f2c12e; border-radius:16px; padding:22px 22px 16px;
      font:600 16px 'Segoe UI', Verdana, sans-serif; box-shadow:0 8px 28px rgba(0,0,0,0.45);">
      <div style="font:800 22px Verdana; color:#f2c12e; margin-bottom:8px">${page.title}</div>
      <div style="line-height:1.55; min-height:120px">${page.body}</div>
      <div style="display:flex; gap:8px; margin-top:16px; align-items:center">
        <span style="flex:1; color:#9fb0c4; font-size:13px">${howtoStep + 1} / ${HOWTO.length}</span>
        ${howtoStep > 0 ? '<button type="button" data-go="back" style="padding:8px 14px; border:0; border-radius:8px; background:#2a3a55; color:#fff; font:700 14px Verdana; cursor:pointer">Back</button>' : ''}
        <button type="button" data-go="next" style="padding:8px 16px; border:0; border-radius:8px; background:#37c46a; color:#11203a; font:700 14px Verdana; cursor:pointer">${last ? 'Start' : 'Next'}</button>
      </div>
    </div>`;
  howtoEl.style.display = 'flex';
  const back = howtoEl.querySelector('[data-go="back"]');
  if (back) back.onclick = () => showHowTo(howtoStep - 1);
  howtoEl.querySelector('[data-go="next"]').onclick = () => {
    if (last) hideHowTo(true);
    else showHowTo(howtoStep + 1);
  };
}
export function hideHowTo(done) {
  if (howtoEl) howtoEl.style.display = 'none';
  if (done) localStorage.setItem('tcnm_howto', '1');
}
export function howToOpen() { return !!(howtoEl && howtoEl.style.display !== 'none'); }

export function setHelp(mode) {
  const common = `<b>M</b> map · <b>P</b> plane map · <b>B</b> 📷 photo · <b>U</b> hide UI · <b>V</b> 🎬 movie cameras · <b>G</b> teleport · <b>Mouse</b> look (click or drag) · <b>Scroll</b> zoom`;
  if (mode === 'walk') {
    helpEl.innerHTML = `<b>WASD</b> walk · <b>tap S</b> arrivals · <b>tap D</b> Durango schedule · <b>H</b> at night calls the repair train · <b>Shift</b> sprint · <b>Space</b> jump · <b>R</b> Volt Motors Roadster · <b>F</b> flashlight · <b>E</b> board / drive · <b>🚗 cars on roads</b> (or E near a street to grab one) · walk into a train to <b>climb on top</b> · <b>[ / ]</b> resize you · step on a <b>yellow circle</b> to spawn trains · <b>N</b> 🚦 train control (send out lots of trains, rest them in a yard, wake them up) · ${common}`;
  } else if (mode === 'ride') {
    helpEl.innerHTML = `Enjoy the ride! <b>F</b> flashlight · <b>C</b> window seat / roof · <b>T</b> take the controls · <b>E</b> jump off · ${common}`;
  } else if (mode === 'fairride') {
    helpEl.innerHTML = `🎢 You're on the ride! Enjoy the spin · <b>E</b> hop off · <b>Mouse</b> look around · <b>Scroll</b> zoom`;
  } else if (mode === 'inside') {
    helpEl.innerHTML = `You're INSIDE the train! <b>WASD</b> walk around · <b>C</b> sit / stand · 🛏 <b>F</b> climb into a sleeper berth · walk through the end doors · <b>E</b> step off · ${common}`;
  } else if (mode === 'cabin') {
    helpEl.innerHTML = `✈ You're INSIDE the aeroplane! <b>WASD</b> walk down the aisle · <b>C</b> sit in your seat / stand up (it leaves when you sit) · the toilet is at the front (<b>F</b> flush) while it is parked · <b>E</b> talk to the crew (on long flights, <b>E</b> at the snack trolley for snacks and a show) · after landing, walk out of the front door · <b>Mouse</b> look around`;
  } else if (mode === 'berth') {
    helpEl.innerHTML = `🛏 You're in your Texas Eagle SLEEPER BERTH! Lie back & watch the scenery roll by · the screen calls the next stop · <b>Mouse</b> look around · <b>E</b> get up`;
  } else if (mode === 'bullet') {
    helpEl.innerHTML = `🚄 BULLET EXPRESS! Pick a station on the menu · sit back for a ~20 second ride · doors open at your stop · <b>Mouse</b> look around · <b>E</b> cancel (before departure)`;
  } else if (mode === 'amtrak') {
    helpEl.innerHTML = `🚂 AMTRAK EXPRESS! Pick New York or Austin · sit back for a ~28 second ride · doors open at your stop · <b>Mouse</b> look around · <b>E</b> cancel (before departure)`;
  } else if (mode === 'pilot') {
    helpEl.innerHTML = `🛩 You're the PILOT! <b>W/S</b> throttle · <b>↑/↓</b> climb / dive · <b>←/→</b> bank &amp; turn (steer on the ground) · <b>N</b> anti-stall · <b>Space</b> brake · <b>E</b> hop out (stopped on the ground) · <b>J</b> parachute · ${common}`;
  } else if (mode === 'pilotHard') {
    helpEl.innerHTML = `🔴 HARD PILOT! <b>W/S</b> throttle · <b>↑/↓</b> climb / dive · <b>←/→</b> bank &amp; turn · <b>N</b> anti-stall · <b>F</b> flaps · <b>Space</b> brake · line up &amp; land GENTLY on a runway! · <b>E</b> hop out (stopped) · <b>J</b> parachute · ${common}`;
  } else if (mode === 'golf') {
    helpEl.innerHTML = `⛳ GOLF! <b>A/D</b> aim · <b>W/S</b> change club · <b>R</b> aim at pin · <b>Space</b> ×3 = swing (start → power → impact) · <b>E</b> leave the course`;
  } else if (mode === 'kart') {
    helpEl.innerHTML = `🏎 GO-KART! <b>W/↑</b> gas · <b>S/↓</b> brake &amp; reverse · <b>A/D</b> steer · <b>R</b> start a 3-lap race · <b>E</b> pit out`;
  } else if (mode === 'f1watch') {
    helpEl.innerHTML = `🏎 LAS VEGAS GRAND PRIX! Watch the cars · <b>C</b> change camera · <b>E</b> leave the grandstand`;
  } else if (mode === 'car') {
    helpEl.innerHTML = `🚗 DRIVING! <b>W/↑</b> gas · <b>S/↓</b> brake &amp; reverse · <b>A/D</b> steer · roads are fastest, off-road is fine · <b>E</b> get out`;
  } else if (mode === 'operate') {
    helpEl.innerHTML = `🏗 OPERATING! <b>A/D</b> slew the cab · <b>W/S</b> boom / hoist · <b>↑/↓ ←/→</b> work the arm · <b>Space</b> scoop / grab · <b>E</b> hop out`;
  } else if (mode === 'fly') {
    helpEl.innerHTML = `✈ You're FLYING! <b>E</b> ask the pilot (or parachute out!) · <b>Mouse</b> look around · <b>Scroll</b> zoom`;
  } else if (mode === 'heli') {
    helpEl.innerHTML = `🚁 EASY HELI! <b>Space</b>/<b>↑</b> up · <b>Shift</b>/<b>↓</b> down · <b>W/S</b> fly · <b>A/D</b> turn · auto-hover when you let go · <b>E</b> auto-land &amp; hop out · ${common}`;
  } else if (mode === 'boat') {
    helpEl.innerHTML = `🛳 YOU'RE THE CAPTAIN! <b>W/S</b> throttle · <b>A/D</b> steer · stay on the water · <b>E</b> hop onto the deck · ${common}`;
  } else if (mode === 'rocket') {
    helpEl.innerHTML = `🚀 ROCKET RIDE! Sit back for the trip to the <b>Orbital Lab</b> · <b>E</b> hop out when docked or landed · <b>Mouse</b> look around · <b>Scroll</b> zoom`;
  } else if (mode === 'atv') {
    helpEl.innerHTML = `Repair truck · <b>W/S</b> go · <b>A/D</b> turn · the hiking trails are ok for this truck · <b>E</b> hop off`;
  } else if (mode === 'bus') {
    helpEl.innerHTML = `Durango bus · it drives through town and back to the station · <b>E</b> hop off at a stop · <b>Mouse</b> look around`;
  } else {
    helpEl.innerHTML = `<b>W/S</b> throttle · <b>Space</b> brake · <b>X</b> EMERGENCY stop · <b>J</b> junction / turntable · <b>R</b> reverse · <b>H</b> horn · <b>T</b> autopilot · <b>C</b> cab view · <b>E</b> climb down / jump out · ${common}`;
  }
}

// --- the reset button: small, tucked under the logo, double-confirmed ---------
export function initResetButton() {
  const btn = document.createElement('div');
  btn.id = 'hud-reset';
  btn.className = 'hud-tool';
  btn.textContent = '⟲ Reset';
  mountTool(btn);

  const dialog = document.createElement('div');
  dialog.id = 'hud-reset-confirm';
  dialog.style.cssText = `position: fixed; inset: 0; display: none; z-index: 60;
    align-items: center; justify-content: center; background: rgba(8,14,26,0.55);
    pointer-events: auto; font-family: "Segoe UI", Verdana, sans-serif;`;
  dialog.innerHTML = `
    <div style="background: rgba(14,24,44,0.95); color: #fff; border-radius: 16px;
        padding: 22px 26px; max-width: 420px; text-align: center;
        box-shadow: 0 4px 24px rgba(0,0,0,0.5); border-top: 4px solid #f2c12e;">
      <div style="font-size: 20px; font-weight: 800; color: #f2c12e; margin-bottom: 8px;">⟲ Reset the railway?</div>
      <div style="font-size: 13px; opacity: 0.85; margin-bottom: 18px; line-height: 1.5;">
        This starts the world over. Pick what to clear:</div>
      <button id="reset-soft" style="display:block; width:100%; margin-bottom:10px; padding:12px;
        border-radius:12px; border:none; background:#f2c12e; color:#1d2738; font:700 14px inherit; cursor:pointer;">
        Reset my trains &amp; world<br><span style="font-weight:400;font-size:11px;">(keeps your discoveries and unlocked trains)</span></button>
      <button id="reset-hard" style="display:block; width:100%; margin-bottom:10px; padding:12px;
        border-radius:12px; border:none; background:#a3322a; color:#fff; font:700 14px inherit; cursor:pointer;">
        Erase EVERYTHING<br><span style="font-weight:400;font-size:11px;">(discoveries and unlocks too — totally fresh)</span></button>
      <button id="reset-cancel" style="display:block; width:100%; padding:10px; border-radius:12px;
        border:1px solid rgba(255,255,255,0.35); background:transparent; color:#fff; font:600 13px inherit; cursor:pointer;">
        Never mind!</button>
    </div>`;
  document.body.appendChild(dialog);

  const open = (e) => { e.preventDefault(); dialog.style.display = 'flex'; };
  btn.addEventListener('click', open);
  btn.addEventListener('touchstart', open, { passive: false });

  const doReset = (hard) => {
    window.__tcnmSkipSave = true;        // stop the unload autosave from re-writing
    localStorage.removeItem('tcnm_save_v1');
    if (hard) {
      localStorage.removeItem('tcnm_discovered');
      localStorage.removeItem('tcnm_unlocks');
      localStorage.removeItem('tcnm_coins');
      localStorage.removeItem('tcnm_planes');
      localStorage.removeItem('tcnm_look');
    }
    window.location.reload();
  };
  dialog.querySelector('#reset-soft').addEventListener('click', () => doReset(false));
  dialog.querySelector('#reset-hard').addEventListener('click', () => doReset(true));
  dialog.querySelector('#reset-cancel').addEventListener('click', () => { dialog.style.display = 'none'; });
}

// --- sky mode button: cycles Auto → Day → Sunset → Night ----------------------
export function initSkyButton(getMode, cycle) {
  const LABELS = { auto: '🕐 Sky: Auto', day: '☀️ Sky: Day', sunset: '🌅 Sky: Sunset', night: '🌙 Sky: Night' };
  const btn = document.createElement('div');
  btn.id = 'hud-sky';
  btn.className = 'hud-tool';
  btn.textContent = LABELS[getMode()] || LABELS.auto;
  const go = (e) => { e.preventDefault(); btn.textContent = LABELS[cycle()] || LABELS.auto; };
  btn.addEventListener('click', go);
  btn.addEventListener('touchstart', go, { passive: false });
  mountTool(btn);
}

// --- Air Depot button: summon a plane from the huge hangar --------------------
export function initHangarButton(open) {
  const btn = document.createElement('div');
  btn.id = 'hud-hangar';
  btn.className = 'hud-tool';
  btn.textContent = '🛫 Hangar';
  const go = (e) => { e.preventDefault(); open(); };
  btn.addEventListener('click', go);
  btn.addEventListener('touchstart', go, { passive: false });
  mountTool(btn);
}

// --- Photo Mode: a 📷 button that hides the HUD so you can frame and save a
// postcard of your railroad. `capture()` returns a PNG data URL of the 3D view
// (main.js builds it from the renderer). Returns { toggle, get open }. ----------
export function initPhotoMode(capture) {
  const style = document.createElement('style');
  style.textContent = `
    body.tcnm-photo #hud, body.tcnm-photo #hud-tools, body.tcnm-photo #hud-event,
    body.tcnm-photo #touch-stick, body.tcnm-photo #touch-buttons,
    body.tcnm-photo #touch-zoom { display: none !important; }
    #photo-frame { position: fixed; inset: 0; z-index: 70; pointer-events: none; display: none;
      box-shadow: inset 0 0 0 6px rgba(255,255,255,0.92), inset 0 0 0 10px rgba(20,30,50,0.45); }
    #photo-hint { position: fixed; top: 18px; left: 50%; transform: translateX(-50%); z-index: 72;
      display: none; color: #fff; background: rgba(14,24,44,0.72); border-radius: 999px;
      padding: 7px 18px; font: 600 14px "Segoe UI", Verdana, sans-serif; pointer-events: none; white-space: nowrap; }
    #photo-bar { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); z-index: 72;
      display: none; gap: 14px; align-items: center; }
    body.tcnm-photo #photo-frame, body.tcnm-photo #photo-hint, body.tcnm-photo #photo-bar { display: flex; }
    .photo-btn { pointer-events: auto; cursor: pointer; -webkit-user-select: none; user-select: none;
      border-radius: 999px; font: 800 18px "Segoe UI", Verdana, sans-serif; padding: 12px 22px;
      border: 2px solid rgba(255,255,255,0.85); box-shadow: 0 3px 14px rgba(0,0,0,0.45);
      -webkit-tap-highlight-color: transparent; }
    .photo-btn.snap { background: #f2c12e; color: #1d2738; font-size: 22px; }
    .photo-btn.plain { background: rgba(14,24,44,0.82); color: #fff; }
    #photo-flash { position: fixed; inset: 0; z-index: 88; background: #fff; opacity: 0;
      pointer-events: none; }
    #postcard { position: fixed; inset: 0; z-index: 90; display: none; align-items: center;
      justify-content: center; background: rgba(8,14,26,0.74); pointer-events: auto; }
    #postcard .card { display: flex; flex-direction: column; gap: 12px; align-items: center; }
    #postcard img { max-width: 90vw; max-height: 74vh; border-radius: 6px;
      box-shadow: 0 16px 50px rgba(0,0,0,0.6); display: block; }
    #postcard .row { display: flex; gap: 14px; }
  `;
  document.head.appendChild(style);

  const mk = (id, cls, html) => {
    const e = document.createElement('div');
    if (id) e.id = id;
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    document.body.appendChild(e);
    return e;
  };
  const tap = (e, fn) => {
    const h = (ev) => { ev.preventDefault(); fn(); };
    e.addEventListener('click', h);
    e.addEventListener('touchstart', h, { passive: false });
  };

  mk('photo-frame');
  mk('photo-hint', null, '📷 Photo Mode — drag to frame, tap 📸 to keep it');
  const flash = mk('photo-flash');
  const bar = mk('photo-bar');
  const snapBtn = document.createElement('div'); snapBtn.className = 'photo-btn snap'; snapBtn.textContent = '📸 Snap';
  const exitBtn = document.createElement('div'); exitBtn.className = 'photo-btn plain'; exitBtn.textContent = '✕ Done';
  bar.appendChild(snapBtn); bar.appendChild(exitBtn);

  const post = mk('postcard');
  const card = document.createElement('div'); card.className = 'card';
  const postImg = document.createElement('img');
  const postRow = document.createElement('div'); postRow.className = 'row';
  const saveBtn = document.createElement('div'); saveBtn.className = 'photo-btn snap'; saveBtn.textContent = '💾 Save';
  const closeBtn = document.createElement('div'); closeBtn.className = 'photo-btn plain'; closeBtn.textContent = '✕ Close';
  postRow.appendChild(saveBtn); postRow.appendChild(closeBtn);
  card.appendChild(postImg); card.appendChild(postRow); post.appendChild(card);

  let open = false, lastUrl = null;
  function toggle(force) {
    open = force === undefined ? !open : !!force;
    document.body.classList.toggle('tcnm-photo', open);
    if (!open) post.style.display = 'none';
  }

  function doFlash() {
    flash.style.transition = 'none';
    flash.style.opacity = '0.92';
    requestAnimationFrame(() => {
      flash.style.transition = 'opacity 0.5s ease-out';
      flash.style.opacity = '0';
    });
  }

  // compose the raw 3D shot into a cream postcard with a caption, then show it
  function snap(captureOverride, caption) {
    let raw;
    try { raw = (typeof captureOverride === 'function' ? captureOverride : capture)(); } catch (e) { return; }
    if (!raw) return;
    doFlash();
    const img = new Image();
    img.onload = () => {
      const pad = Math.max(14, Math.round(Math.min(img.width, img.height) * 0.045));
      const capH = Math.round(pad * 2.4);
      const cv = document.createElement('canvas');
      cv.width = img.width + pad * 2;
      cv.height = img.height + pad + capH;
      const c = cv.getContext('2d');
      c.fillStyle = '#fbf7ec'; c.fillRect(0, 0, cv.width, cv.height);
      c.drawImage(img, pad, pad, img.width, img.height);
      c.strokeStyle = 'rgba(20,30,50,0.22)'; c.lineWidth = 2;
      c.strokeRect(pad, pad, img.width, img.height);
      const midY = pad + img.height + capH * 0.5;
      c.textBaseline = 'middle';
      c.fillStyle = '#11203a';
      c.font = `800 ${Math.round(capH * 0.4)}px Georgia, serif`;
      c.textAlign = 'left';
      c.fillText('TCNM Railway', pad, midY);
      c.fillStyle = '#c0822a';
      c.font = `600 ${Math.round(capH * 0.26)}px "Segoe UI", Verdana, sans-serif`;
      c.textAlign = 'right';
      c.fillText(typeof caption === 'string' ? caption : 'Texas · Colorado · New Mexico', cv.width - pad, midY);
      lastUrl = cv.toDataURL('image/png');
      postImg.src = lastUrl;
      post.style.display = 'flex';
    };
    img.src = raw;
  }

  tap(snapBtn, () => snap());
  tap(exitBtn, () => toggle(false));
  tap(closeBtn, () => { post.style.display = 'none'; });
  tap(saveBtn, () => {
    if (!lastUrl) return;
    const a = document.createElement('a');
    a.href = lastUrl; a.download = 'tcnm-railway.png';
    document.body.appendChild(a); a.click(); a.remove();
  });

  const btn = document.createElement('div');
  btn.id = 'hud-photo';
  btn.className = 'hud-tool';
  btn.textContent = '📷 Photo';
  tap(btn, () => toggle());
  mountTool(btn);

  return { toggle, snap, get open() { return open; } };
}

// --- Clean Walk / Hide UI: strip the sidebar, maps, help, coins, and other
// chrome so you can just walk (or ride) through the world. Touch stick stays so
// phones can still move; a small "Show UI" pill brings everything back. --------
export function initHideUi() {
  const style = document.createElement('style');
  style.textContent = `
    /* hide every info panel — leave menus (#spawn-menu etc.) alone so they still work */
    body.tcnm-clean #hud-logo,
    body.tcnm-clean #hud-map,
    body.tcnm-clean #hud-airmap,
    body.tcnm-clean #hud-train,
    body.tcnm-clean #hud-toast,
    body.tcnm-clean #hud-prompt,
    body.tcnm-clean #hud-help,
    body.tcnm-clean #hud-coins,
    body.tcnm-clean #hud-job,
    body.tcnm-clean #hud-event,
    body.tcnm-clean #hud-tools,
    body.tcnm-clean #hud-damage,
    body.tcnm-clean #inst-panel,
    body.tcnm-clean #golf-hud,
    body.tcnm-clean #touch-buttons,
    body.tcnm-clean #touch-zoom { display: none !important; }
    #clean-restore { position: fixed; top: 14px; right: 14px; z-index: 55;
      display: none; pointer-events: auto; cursor: pointer; user-select: none;
      -webkit-tap-highlight-color: transparent; white-space: nowrap;
      background: rgba(14,24,44,0.72); color: #fff; border: 1px solid rgba(255,255,255,0.45);
      border-radius: 999px; padding: 8px 16px; font: 700 14px "Segoe UI", Verdana, sans-serif;
      box-shadow: 0 2px 10px rgba(0,0,0,0.4); }
    body.tcnm-clean #clean-restore { display: block; }
    body.tcnm-touch #clean-restore { font-size: 16px; padding: 10px 18px; }
    #clean-hint { position: fixed; top: 56px; right: 14px; z-index: 55;
      display: none; pointer-events: none; color: #eef4fb;
      background: rgba(14,24,44,0.65); border-radius: 10px; padding: 6px 12px;
      font: 600 12px "Segoe UI", Verdana, sans-serif; max-width: 220px; text-align: right; }
    body.tcnm-clean #clean-hint.show { display: block; }
  `;
  document.head.appendChild(style);

  const restore = document.createElement('div');
  restore.id = 'clean-restore';
  restore.textContent = '👁 Show UI';
  restore.title = 'Bring the sidebar and HUD back (U)';
  document.body.appendChild(restore);

  const hint = document.createElement('div');
  hint.id = 'clean-hint';
  hint.textContent = 'Walk free — press U or tap Show UI anytime';
  document.body.appendChild(hint);

  let open = false;
  let hintTimer = null;
  function toggle(force) {
    open = force === undefined ? !open : !!force;
    document.body.classList.toggle('tcnm-clean', open);
    if (toolBtn) toolBtn.textContent = open ? '👁 Show UI' : '👁 Hide UI';
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    if (open) {
      hint.classList.add('show');
      hintTimer = setTimeout(() => hint.classList.remove('show'), 3500);
    } else {
      hint.classList.remove('show');
    }
  }

  const tap = (e, fn) => {
    const h = (ev) => { ev.preventDefault(); fn(); };
    e.addEventListener('click', h);
    e.addEventListener('touchstart', h, { passive: false });
  };
  tap(restore, () => toggle(false));

  const toolBtn = document.createElement('div');
  toolBtn.id = 'hud-clean';
  toolBtn.className = 'hud-tool';
  toolBtn.textContent = '👁 Hide UI';
  toolBtn.title = 'Hide the sidebar and all on-screen info (U)';
  tap(toolBtn, () => toggle());
  mountTool(toolBtn);

  return { toggle, get open() { return open; } };
}

// --- the AIR TRAFFIC map: airports, the depot, live planes & flight paths -----
export function initAirMap(airports, depot, bounds, hubs) {
  const short = (n) => n.replace(/\s+(Field|Municipal|Regional|Seaside|Bush Strip|Mesa Strip|Airport|Strip|International|Intercontinental)$/i, '');
  airAirports = airports.map(a => ({ ...a, short: short(a.name) }));
  airDepot = depot;
  airHubs = (hubs || []).map(h => ({ ...h, short: h.city ? h.city[0] + h.city.slice(1).toLowerCase() : short(h.name) }));
  if (!mapBounds) mapBounds = bounds;
}

function airXY(x, z) {
  const pad = 10;
  const w = AIR_W - pad * 2, h = AIR_H - pad * 2;   // base space; the ctx transform scales it up
  return [
    pad + ((x - mapBounds.minX) / mapBounds.sizeX) * w,
    pad + ((z - mapBounds.minZ) / mapBounds.sizeZ) * h,
  ];
}

// a tiny label, flipped to the left of its anchor if it would run off the right edge
function airLabel(ctx, text, x, y, color) {
  const w = ctx.measureText(text).width;
  let lx = x;
  if (x + w > AIR_W - 2) lx = Math.max(2, x - w - 12);
  ctx.fillStyle = color;
  ctx.fillText(text, lx, y);
}

export function setAirMapVisible(v) { airWrap.style.display = v ? 'block' : 'none'; }
export function airMapVisible() { return airWrap.style.display !== 'none'; }

// resize the plane map (1 = normal, 1.5 = big, 2 = huge): grow the drawing buffer so
// it stays crisp; updateAirMap scales every mark via a matching ctx transform.
export function setAirMapScale(s) {
  airScale = s;
  if (airCanvas) { airCanvas.width = Math.round(AIR_W * s); airCanvas.height = Math.round(AIR_H * s); }
  try { localStorage.setItem('tcnm_airmap_scale', String(s)); } catch (e) {}
}

// paths: [{ pts: [[x,z],...], color, width, dash }] — live flight routes
// planes: [{ x, z, kind: 'player'|'ferry' }]
// counts: parked planes per airport id (incl. 'depot')
export function updateAirMap(paths, planes, counts, playerXZ) {
  if (!airAirports || airWrap.style.display === 'none') return;
  const ctx = airCtx;
  ctx.setTransform(airScale, 0, 0, airScale, 0, 0);   // draw below in base 300×130 space, scaled up to the buffer
  ctx.clearRect(0, 0, AIR_W, AIR_H);
  // faint web: depot → every airport, so the network shows even when quiet
  ctx.strokeStyle = 'rgba(120,170,220,0.22)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 4]);
  const [dx0, dy0] = airXY(airDepot.x, airDepot.z);
  for (const a of airAirports) {
    const [ax, ay] = airXY(a.x, a.z);
    ctx.beginPath(); ctx.moveTo(dx0, dy0); ctx.lineTo(ax, ay); ctx.stroke();
  }
  // the public-hub network: every big airport linked to every other
  if (airHubs && airHubs.length) {
    ctx.strokeStyle = 'rgba(90,210,255,0.30)';
    ctx.setLineDash([4, 4]);
    for (let i = 0; i < airHubs.length; i++) {
      const [hx, hy] = airXY(airHubs[i].x, airHubs[i].z);
      for (let j = i + 1; j < airHubs.length; j++) {
        const [gx, gy] = airXY(airHubs[j].x, airHubs[j].z);
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(gx, gy); ctx.stroke();
      }
    }
  }
  // live flight paths
  for (const p of paths) {
    if (!p.pts || p.pts.length < 2) continue;   // hand-flown plane before its trail exists
    ctx.strokeStyle = p.color;
    ctx.lineWidth = p.width || 1.5;
    ctx.setLineDash(p.dash || []);
    ctx.beginPath();
    for (let i = 0; i < p.pts.length; i++) {
      const [x, y] = airXY(p.pts[i][0], p.pts[i][1]);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // airports: amber squares with their parked-plane count
  ctx.font = 'bold 8px Verdana, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (const a of airAirports) {
    const [x, y] = airXY(a.x, a.z);
    ctx.fillStyle = '#f2c12e';
    ctx.fillRect(x - 3, y - 3, 6, 6);
    const n = counts[a.id] || 0;
    airLabel(ctx, n ? `${a.short} ${n}` : a.short, x + 5, y + 0.5, 'rgba(255,255,255,0.88)');
  }
  // the Air Depot: a bigger hangar-shaped marker + its count
  {
    const [x, y] = airXY(airDepot.x, airDepot.z);
    ctx.fillStyle = '#5ad07a';
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 4); ctx.lineTo(x - 5, y - 2); ctx.lineTo(x, y - 5.5);
    ctx.lineTo(x + 5, y - 2); ctx.lineTo(x + 5, y + 4);
    ctx.closePath(); ctx.fill();
    airLabel(ctx, `Air Depot ${counts.depot || 0}`, x + 7, y + 0.5, '#aef0c4');
  }
  // the big public hubs: cyan diamonds with city name + parked airliner count
  if (airHubs) {
    ctx.font = 'bold 9px Verdana, sans-serif';
    for (const h of airHubs) {
      const [x, y] = airXY(h.x, h.z);
      ctx.fillStyle = '#3fbfff';
      ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y - 5.5); ctx.lineTo(x + 5.5, y); ctx.lineTo(x, y + 5.5); ctx.lineTo(x - 5.5, y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      const n = counts[h.id] || 0;
      airLabel(ctx, n ? `✈ ${h.short} ${n}` : `✈ ${h.short}`, x + 8, y + 0.5, '#cdeeff');
    }
    ctx.font = 'bold 8px Verdana, sans-serif';
  }
  // planes in the air
  for (const pl of planes) {
    const [x, y] = airXY(pl.x, pl.z);
    if (pl.kind === 'player') {
      ctx.fillStyle = '#50dcff';
      ctx.beginPath(); ctx.arc(x, y, 4.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      if (pl.name) airLabel(ctx, pl.name, x + 7, y + 0.5, '#9fe9ff');
    } else if (pl.kind === 'airliner') {
      ctx.fillStyle = '#7fd4ff';
      ctx.beginPath();
      ctx.moveTo(x, y - 3.6); ctx.lineTo(x + 3.2, y + 2.6); ctx.lineTo(x - 3.2, y + 2.6);
      ctx.closePath(); ctx.fill();
      if (pl.name) airLabel(ctx, pl.name, x + 6, y - 0.5, 'rgba(150,225,255,0.85)');
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
      if (pl.name) airLabel(ctx, pl.name, x + 6, y - 0.5, 'rgba(255,255,255,0.82)');
    }
  }
  // you
  if (playerXZ) {
    const [x, y] = airXY(playerXZ.x, playerXZ.z);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#11203a';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

// --- Hard-mode plane damage map: a little top-down "map of the plane" ----------
// Shown only while hand-flying in Hard mode. Each part is 0 (ok) / 1 (dinged) /
// 2 (broken); both wings broken (or a dead engine) means you can only glide.
let dmgWrap = null;
const DMG_FILL = ['#3f8d59', '#e6b32e', '#d23b2b'];   // ok / dinged / broken

export function initDamagePanel() {
  const el = document.createElement('div');
  el.id = 'hud-damage';
  el.className = 'panel';
  el.style.cssText = 'position:fixed; left:14px; top:300px; z-index:30; width:150px;' +
    'padding:8px 10px 6px; text-align:center; display:none; pointer-events:none;';
  el.innerHTML =
    '<div style="font:800 11px \'Segoe UI\',Verdana,sans-serif;color:#9fd8f0;letter-spacing:.5px;margin-bottom:3px;">✈ PLANE STATUS</div>' +
    '<svg viewBox="0 0 120 120" width="124" height="124" style="display:block;margin:0 auto;">' +
      '<rect id="dmg-tail" x="40" y="92" width="40" height="12" rx="3" fill="#3f8d59"/>' +
      '<rect id="dmg-wingL" x="4" y="48" width="46" height="16" rx="5" fill="#3f8d59"/>' +
      '<rect id="dmg-wingR" x="70" y="48" width="46" height="16" rx="5" fill="#3f8d59"/>' +
      '<rect x="50" y="18" width="20" height="86" rx="10" fill="#5b6b86"/>' +
      '<path id="dmg-engine" d="M60 4 L72 26 L48 26 Z" fill="#3f8d59"/>' +
      '<circle id="dmg-gearL" cx="50" cy="82" r="5" fill="#3f8d59"/>' +
      '<circle id="dmg-gearR" cx="70" cy="82" r="5" fill="#3f8d59"/>' +
    '</svg>' +
    '<div id="dmg-note" style="font:700 10px \'Segoe UI\',Verdana,sans-serif;margin-top:2px;min-height:24px;line-height:1.2;color:#7fdc9a;">All good ✓</div>';
  document.body.appendChild(el);
  dmgWrap = el;
}

export function showDamage() { if (dmgWrap) dmgWrap.style.display = 'block'; }
export function hideDamage() { if (dmgWrap) dmgWrap.style.display = 'none'; }

export function updateDamage(d) {
  if (!dmgWrap || !d) return;
  const set = (id, lvl) => { const e = document.getElementById(id); if (e) e.setAttribute('fill', DMG_FILL[lvl] || DMG_FILL[0]); };
  set('dmg-wingL', d.wingL); set('dmg-wingR', d.wingR);
  set('dmg-engine', d.engine); set('dmg-tail', d.tail);
  set('dmg-gearL', d.gear); set('dmg-gearR', d.gear);
  const note = document.getElementById('dmg-note');
  if (!note) return;
  if (d.wingL >= 2 && d.wingR >= 2) { note.style.color = '#ff6a5a'; note.innerHTML = '⚠ BOTH WINGS OUT!<br>Glide to a runway!'; }
  else if (d.engine >= 2) { note.style.color = '#ff6a5a'; note.innerHTML = '⚠ ENGINE OUT!<br>Glide it down!'; }
  else if (d.wingL || d.wingR || d.engine || d.tail || d.gear) { note.style.color = '#e6b32e'; note.innerHTML = 'Damaged — land gently!'; }
  else { note.style.color = '#7fdc9a'; note.innerHTML = 'All good ✓'; }
}

// =============================== CHARACTER CREATOR ============================
// A side panel: quick preset looks, hat styles, and color swatches for the hat,
// shirt, and pants. Picks apply to the live 3D avatar instantly (main.js).
const CHAR_PALETTE = [
  0xd0021b, 0xf2812e, 0xf2c12e, 0x5cc24a, 0x2e7d46, 0x18a0b0,
  0x2563c9, 0x14306e, 0x8e44ad, 0xe05ba0, 0xb9682f, 0x6b4a2c,
  0xf4f4f4, 0x9aa0a8, 0x2b2f38, 0x14161a,
];
const CHAR_HATS_FREE = [
  ['cap', '🧢 Cap'], ['cowboy', '🤠 Cowboy'], ['hardhat', '⛑️ Hard Hat'],
  ['pilot', '✈️ Pilot'], ['astronaut', '🚀 Helmet'], ['tophat', '🎩 Top Hat'],
  ['longhair', '💇 Long Hair'], ['none', '💇 Short Hair'],
];
// event unlock styles (shown only when unlocked)
const CHAR_HATS_EVENT = [
  ['neonvisor', '🟣 Neon Visor'], ['cyberheadset', '🎧 Cyber Headset'],
  ['sunhat', '👒 Sun Hat'], ['shades', '🕶 Cool Shades'], ['flowercrown', '🌸 Flower Crown'],
  ['libertyhat', '🗽 Liberty Hat'], ['starcap', '⭐ Star Cap'], ['partyhat', '🎉 Party Hat'],
];
const CHAR_HATS = CHAR_HATS_FREE; // default until setCharacterUnlocks is called
const CHAR_OUTFITS = [
  ['pants', '👖 Pants'],
  ['dress', '👗 Dress'],
];
const CHAR_PRESETS = [
  { name: '🧒 Jack', shirt: 0x2563c9, pants: 0x35415c, hatStyle: 'cap', hatColor: 0xd0021b, outfit: 'pants' },
  { name: '👧 Girl Mode', shirt: 0xff6fb5, pants: 0xf4f4f4, hatStyle: 'longhair', hatColor: 0x6b3a1e, outfit: 'dress' },
  { name: '🚂 Conductor', shirt: 0x14306e, pants: 0x2b2f38, hatStyle: 'pilot', hatColor: 0x14306e, outfit: 'pants' },
  { name: '🤠 Cowboy', shirt: 0x9b3b2f, pants: 0x46587a, hatStyle: 'cowboy', hatColor: 0x6b4a2c, outfit: 'pants' },
  { name: '⛑️ Builder', shirt: 0xf2812e, pants: 0x6b4a2c, hatStyle: 'hardhat', hatColor: 0xf2c12e, outfit: 'pants' },
  { name: '🚀 Astronaut', shirt: 0xf4f4f4, pants: 0xdfe3ea, hatStyle: 'astronaut', hatColor: 0xf4f4f4, outfit: 'pants' },
  { name: '✈️ Pilot', shirt: 0xe8e2d4, pants: 0x14306e, hatStyle: 'pilot', hatColor: 0x14161a, outfit: 'pants' },
  { name: '🎩 Fancy', shirt: 0x2b2f38, pants: 0x14161a, hatStyle: 'tophat', hatColor: 0x14161a, outfit: 'pants' },
];

let charLook = null, charOnChange = null, charOnClose = null;
let charUnlockedHats = null; // Set of hat style keys (null = show all free only)
const charHex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');

let charShirts = [];   // souvenir shirts you own: [{ id, label, color }]
export function setCharacterShirts(list) { charShirts = list || []; }
let charLayers = [];   // team jackets and hoodies you own: [{ id, label, layer }] (teamwear.js)
export function setCharacterLayers(list) { charLayers = list || []; }
/** Call from main.js after loading accessory unlocks. */
export function setCharacterUnlocks(unlockedHatStyles) {
  charUnlockedHats = unlockedHatStyles ? new Set(unlockedHatStyles) : null;
}

export function initCharacterMenu() {
  const el = document.createElement('div');
  el.id = 'char-menu';
  el.style.cssText = `position:fixed; top:0; right:0; width:330px; max-width:88vw; height:100%;
    z-index:60; display:none; overflow-y:auto; background:rgba(12,20,38,0.94);
    border-left:3px solid #f2c12e; box-shadow:-4px 0 20px rgba(0,0,0,0.45);
    font-family:'Segoe UI',Verdana,sans-serif; color:#fff; padding:14px 16px; pointer-events:auto;`;
  document.body.appendChild(el);
}

function charSwatches(field) {
  return CHAR_PALETTE.map((c) => {
    const sel = charLook[field] === c ? 'outline:3px solid #fff;outline-offset:1px;' : '';
    return `<button class="char-sw" data-field="${field}" data-val="${c}"
      style="width:30px;height:30px;border-radius:7px;border:1px solid rgba(255,255,255,0.25);
      background:${charHex(c)};cursor:pointer;${sel}"></button>`;
  }).join('');
}

function renderCharMenu() {
  const el = document.getElementById('char-menu');
  if (!el) return;
  if (!charLook.outfit) charLook.outfit = 'pants';
  const freeKeys = new Set(CHAR_HATS_FREE.map(([k]) => k));
  const unlocked = charUnlockedHats || freeKeys;
  const hatList = [
    ...CHAR_HATS_FREE,
    ...CHAR_HATS_EVENT.filter(([key]) => unlocked.has(key)),
  ];
  const hatBtns = hatList.map(([key, label]) => {
    const sel = charLook.hatStyle === key ? 'background:#f2c12e;color:#1d2738;' : 'background:rgba(255,255,255,0.08);color:#fff;';
    return `<button class="char-hat" data-style="${key}" style="padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,0.2);font:600 12px inherit;cursor:pointer;${sel}">${label}</button>`;
  }).join('');
  const outfitBtns = CHAR_OUTFITS.map(([key, label]) => {
    const sel = charLook.outfit === key ? 'background:#ff6fb5;color:#1d2738;' : 'background:rgba(255,255,255,0.08);color:#fff;';
    return `<button class="char-outfit" data-outfit="${key}" style="padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,0.2);font:600 12px inherit;cursor:pointer;${sel}">${label}</button>`;
  }).join('');
  const presetBtns = CHAR_PRESETS.map((p, i) => `<button class="char-preset" data-i="${i}"
    style="padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font:600 12px inherit;cursor:pointer;">${p.name}</button>`).join('');
  const section = (title, body) => `<div style="font:800 12px inherit;color:#9fd8f0;letter-spacing:.4px;margin:15px 0 6px;">${title}</div><div style="display:flex;flex-wrap:wrap;gap:6px;">${body}</div>`;
  const shirtLabel = charLook.outfit === 'dress' ? 'Dress color' : 'Shirt color';
  const pantsLabel = charLook.outfit === 'dress' ? 'Shoes color' : 'Pants &amp; shoes color';
  el.innerHTML =
    `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
       <div style="font:800 18px inherit;color:#f2c12e;">🧍 Character Creator</div>
       <button id="char-done" style="padding:7px 14px;border-radius:10px;border:none;background:#f2c12e;color:#1d2738;font:800 14px inherit;cursor:pointer;">✓ Done</button>
     </div>
     <div style="font:500 11.5px inherit;opacity:.8;margin-top:3px;">You spin slowly so you can see every side.</div>` +
    section('Quick looks', presetBtns) +
    section('Outfit', outfitBtns) +
    section('Hat / hair', hatBtns) +
    section('Hat / hair color', charSwatches('hatColor')) +
    (charShirts.length ? section('Souvenir shirts', [{ id: '', label: '🚫 Plain' }, ...charShirts].map((sh) => `<button class="char-print" data-id="${sh.id}" data-color="${sh.color ?? ''}" style="padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,0.2);font:600 12px inherit;cursor:pointer;${(charLook.print || '') === sh.id ? 'background:#f2c12e;color:#1d2738;' : 'background:rgba(255,255,255,0.08);color:#fff;'}">${sh.label}</button>`).join('')) : '') +
    (charLayers.length ? section('Team jackets &amp; hoodies', [{ id: '', label: '🚫 None' }, ...charLayers].map((l) => `<button class="char-layer" data-id="${l.id}" style="padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,0.2);font:600 12px inherit;cursor:pointer;${(charLook.layerItem || '') === l.id ? 'background:#f2c12e;color:#1d2738;' : 'background:rgba(255,255,255,0.08);color:#fff;'}">${l.label}</button>`).join('')) : '') +
    section(shirtLabel, charSwatches('shirt')) +
    section(pantsLabel, charSwatches('pants'));
  el.querySelector('#char-done').onclick = () => { hideCharacterMenu(); if (charOnClose) charOnClose(); };
  el.querySelectorAll('.char-sw').forEach((b) => { b.onclick = () => { charLook[b.dataset.field] = +b.dataset.val; charPush(); }; });
  el.querySelectorAll('.char-print').forEach((b) => { b.onclick = () => { charLook.print = b.dataset.id || null; if (b.dataset.color) charLook.shirt = +b.dataset.color; charPush(); }; });
  el.querySelectorAll('.char-layer').forEach((b) => { b.onclick = () => { const l = charLayers.find((q) => q.id === b.dataset.id); charLook.layerItem = l ? l.id : null; charLook.layer = l ? { ...l.layer } : null; charPush(); }; });
  el.querySelectorAll('.char-hat').forEach((b) => { b.onclick = () => { charLook.hatStyle = b.dataset.style; charPush(); }; });
  el.querySelectorAll('.char-outfit').forEach((b) => { b.onclick = () => { charLook.outfit = b.dataset.outfit; charPush(); }; });
  el.querySelectorAll('.char-preset').forEach((b) => { b.onclick = () => { Object.assign(charLook, CHAR_PRESETS[+b.dataset.i]); charPush(); }; });
}

function charPush() { if (charOnChange) charOnChange({ ...charLook }); renderCharMenu(); }

export function showCharacterMenu(look, onChange, onClose) {
  charLook = { ...look }; charOnChange = onChange; charOnClose = onClose;
  renderCharMenu();
  document.getElementById('char-menu').style.display = 'block';
  if (document.exitPointerLock) document.exitPointerLock();
}
export function hideCharacterMenu() { const el = document.getElementById('char-menu'); if (el) el.style.display = 'none'; }
export function characterMenuOpen() { const el = document.getElementById('char-menu'); return el && el.style.display !== 'none'; }

export function initCharacterButton(open) {
  const btn = document.createElement('div');
  btn.id = 'hud-character';
  btn.className = 'hud-tool';
  btn.textContent = '🧍 Character';
  const go = (e) => { e.preventDefault(); open(); };
  btn.addEventListener('click', go);
  btn.addEventListener('touchstart', go, { passive: false });
  mountTool(btn);
}

// =============================== BUILD YOUR TRAIN =============================
// Pick engine model + car models + paint colors for "My Custom Train".
const TRAIN_PALETTE = [
  0xd0021b, 0xf2812e, 0xf2c12e, 0x5cc24a, 0x2e7d46, 0x18a0b0,
  0x1f78d1, 0x1d3f8f, 0x8e44ad, 0xe05ba0, 0xff6fb5, 0xb9682f,
  0xf4f4f4, 0x9aa0a8, 0x2b2f38, 0x14161a, 0x3de0ff, 0xd4af37,
];
const TRAIN_PRESETS = [
  { name: '💙 TCNM Blue', body: 0x1d3f8f, accent: 0xf2c12e, coach: 0x1e5631 },
  { name: '💗 Pink', body: 0xff6fb5, accent: 0xffe0f0, coach: 0xff6fb5 },
  { name: '🖤 Night', body: 0x2b2f38, accent: 0x3de0ff, coach: 0x3a3a3e },
  { name: '🔥 Hot Rod', body: 0xd0021b, accent: 0xf2c12e, coach: 0xd0021b },
  { name: '🌿 Forest', body: 0x2e7d46, accent: 0xf4f4f4, coach: 0x1e5631 },
  { name: '💜 Purple', body: 0x8e44ad, accent: 0xf2c12e, coach: 0x6a2a8a },
  { name: '🤍 Silver', body: 0xc9cdd4, accent: 0x1f78d1, coach: 0xb8bcc4 },
  { name: '🧡 Sunset', body: 0xf2812e, accent: 0xf2c12e, coach: 0xe05a30 },
];

export const DEFAULT_TRAIN_PAINT = {
  body: 0x1d3f8f,
  accent: 0xf2c12e,
  coach: 0x1e5631,
  engineId: 'e-tcnm',
  carIds: ['c-coach', 'c-coach', 'c-coach'],
};

const MAX_CUSTOM_CARS = 8;

let trainPaint = null, trainOnChange = null, trainOnClose = null;
/** Catalogs supplied by main.js: { engines:[{id,name,color}], cars:[{id,name,color}] } */
let trainCatalog = { engines: [], cars: [] };
const trainHex = (c) => '#' + ((c >>> 0) & 0xffffff).toString(16).padStart(6, '0');

export function setTrainBuilderCatalog(engines, cars) {
  trainCatalog = {
    engines: (engines || []).map((e) => ({ id: e.id, name: e.name, color: e.color || '#888' })),
    cars: (cars || []).map((c) => ({ id: c.id, name: c.name, color: c.color || '#888' })),
  };
  if (trainPaintMenuOpen()) renderTrainPaintMenu();
}

export function initTrainPaintMenu() {
  const el = document.createElement('div');
  el.id = 'train-paint-menu';
  el.style.cssText = `position:fixed; top:0; right:0; width:360px; max-width:92vw; height:100%;
    z-index:60; display:none; overflow-y:auto; background:rgba(12,20,38,0.96);
    border-left:3px solid #3de0ff; box-shadow:-4px 0 20px rgba(0,0,0,0.45);
    font-family:'Segoe UI',Verdana,sans-serif; color:#fff; padding:14px 16px 40px; pointer-events:auto;`;
  document.body.appendChild(el);
}

function trainSwatches(field) {
  return TRAIN_PALETTE.map((c) => {
    const sel = trainPaint[field] === c ? 'outline:3px solid #fff;outline-offset:1px;' : '';
    return `<button class="train-sw" data-field="${field}" data-val="${c}"
      style="width:30px;height:30px;border-radius:7px;border:1px solid rgba(255,255,255,0.25);
      background:${trainHex(c)};cursor:pointer;${sel}"></button>`;
  }).join('');
}

function modelChip(kind, id, name, color, selected) {
  const sel = selected
    ? 'outline:2px solid #3de0ff;background:rgba(61,224,255,0.18);'
    : 'border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.06);';
  return `<button class="train-model" data-kind="${kind}" data-id="${id}"
    style="display:flex;align-items:center;gap:7px;padding:6px 8px;border-radius:9px;
    border:1px solid transparent;${sel}color:#fff;font:600 11.5px inherit;cursor:pointer;text-align:left;">
    <span style="width:14px;height:14px;border-radius:4px;background:${color};flex:0 0 auto;border:1px solid rgba(0,0,0,0.25);"></span>
    <span>${name}</span>
  </button>`;
}

function renderTrainPaintMenu() {
  const el = document.getElementById('train-paint-menu');
  if (!el || !trainPaint) return;
  if (!Array.isArray(trainPaint.carIds)) trainPaint.carIds = [...DEFAULT_TRAIN_PAINT.carIds];
  if (!trainPaint.engineId) trainPaint.engineId = DEFAULT_TRAIN_PAINT.engineId;

  const eng = trainCatalog.engines.find((e) => e.id === trainPaint.engineId)
    || trainCatalog.engines[0]
    || { id: 'e-tcnm', name: 'Engine', color: '#1d3f8f' };
  const carName = (id) => {
    const c = trainCatalog.cars.find((x) => x.id === id);
    return c ? c.name : id;
  };
  const carColor = (id) => {
    const c = trainCatalog.cars.find((x) => x.id === id);
    return c ? c.color : '#888';
  };

  const section = (title, body) =>
    `<div style="font:800 12px inherit;color:#9fd8f0;letter-spacing:.4px;margin:14px 0 6px;">${title}</div>${body}`;

  const presets = TRAIN_PRESETS.map((p, i) => `<button class="train-preset" data-i="${i}"
    style="padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font:600 12px inherit;cursor:pointer;">${p.name}</button>`).join('');

  const engineGrid = `<div style="display:flex;flex-direction:column;gap:5px;max-height:180px;overflow-y:auto;padding:2px;">${
    trainCatalog.engines.map((e) => modelChip('engine', e.id, e.name, e.color, e.id === trainPaint.engineId)).join('')
  }</div>`;

  const consistRows = trainPaint.carIds.map((id, i) => `
    <div style="display:flex;align-items:center;gap:6px;padding:5px 7px;border-radius:8px;background:rgba(255,255,255,0.06);">
      <span style="width:12px;height:12px;border-radius:3px;background:${carColor(id)};flex:0 0 auto;"></span>
      <span style="flex:1;font:600 12px inherit;">${i + 1}. ${carName(id)}</span>
      <button class="car-up" data-i="${i}" style="padding:2px 7px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;cursor:pointer;" title="Move up">↑</button>
      <button class="car-dn" data-i="${i}" style="padding:2px 7px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;cursor:pointer;" title="Move down">↓</button>
      <button class="car-rm" data-i="${i}" style="padding:2px 8px;border-radius:6px;border:1px solid rgba(255,100,100,0.35);background:rgba(200,40,40,0.25);color:#ffb0b0;cursor:pointer;" title="Remove">✕</button>
    </div>`).join('');

  const addCarGrid = `<div style="display:flex;flex-wrap:wrap;gap:5px;max-height:160px;overflow-y:auto;padding:2px;">${
    trainCatalog.cars.map((c) => `
      <button class="add-car" data-id="${c.id}"
        style="display:flex;align-items:center;gap:5px;padding:5px 7px;border-radius:8px;
        border:1px solid rgba(255,255,255,0.15);background:rgba(255,255,255,0.06);color:#fff;
        font:600 11px inherit;cursor:pointer;">
        <span style="width:10px;height:10px;border-radius:3px;background:${c.color};"></span>${c.name}
      </button>`).join('')
  }</div>`;

  const summary = `🚂 ${eng.name} + ${trainPaint.carIds.length} car${trainPaint.carIds.length === 1 ? '' : 's'}`;

  el.innerHTML =
    `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;position:sticky;top:0;background:rgba(12,20,38,0.98);padding-bottom:8px;z-index:2;">
       <div style="font:800 17px inherit;color:#3de0ff;">🎨 Build Your Train</div>
       <button id="train-paint-done" style="padding:7px 14px;border-radius:10px;border:none;background:#3de0ff;color:#0c1426;font:800 14px inherit;cursor:pointer;">✓ Done</button>
     </div>
     <div style="font:500 11.5px inherit;opacity:.8;">Pick an <b>engine</b>, add <b>cars</b>, then paint them. Spawns as <b>My Custom Train</b>.</div>
     <div style="margin-top:10px;display:flex;align-items:center;gap:10px;padding:10px;border-radius:12px;background:rgba(255,255,255,0.06);">
       <div style="width:56px;height:28px;border-radius:6px;background:${trainHex(trainPaint.body)};border:2px solid ${trainHex(trainPaint.accent)};"></div>
       <div style="width:40px;height:22px;border-radius:5px;background:${trainHex(trainPaint.coach)};border:1px solid rgba(255,255,255,0.3);"></div>
       <div style="font:600 12px inherit;opacity:.95;line-height:1.3;">${summary}</div>
     </div>` +
    section('1 · Engine model', engineGrid) +
    section(`2 · Your cars (${trainPaint.carIds.length}/${MAX_CUSTOM_CARS})`,
      `<div style="display:flex;flex-direction:column;gap:4px;margin-bottom:8px;">${
        consistRows || '<div style="opacity:.65;font:500 12px inherit;">No cars yet — tap a car below to add one.</div>'
      }</div>
      <div style="font:700 11px inherit;color:#9fd8f0;margin:4px 0 5px;">+ Add a car</div>${addCarGrid}`) +
    section('3 · Quick paints', `<div style="display:flex;flex-wrap:wrap;gap:6px;">${presets}</div>`) +
    section('Engine body paint', `<div style="display:flex;flex-wrap:wrap;gap:6px;">${trainSwatches('body')}</div>`) +
    section('Stripe / nose paint', `<div style="display:flex;flex-wrap:wrap;gap:6px;">${trainSwatches('accent')}</div>`) +
    section('Car paint', `<div style="display:flex;flex-wrap:wrap;gap:6px;">${trainSwatches('coach')}</div>`);

  el.querySelector('#train-paint-done').onclick = () => { hideTrainPaintMenu(); if (trainOnClose) trainOnClose(); };
  el.querySelectorAll('.train-sw').forEach((b) => {
    b.onclick = () => { trainPaint[b.dataset.field] = +b.dataset.val; trainPush(); };
  });
  el.querySelectorAll('.train-preset').forEach((b) => {
    b.onclick = () => {
      const p = TRAIN_PRESETS[+b.dataset.i];
      trainPaint.body = p.body; trainPaint.accent = p.accent; trainPaint.coach = p.coach;
      trainPush();
    };
  });
  el.querySelectorAll('.train-model').forEach((b) => {
    b.onclick = () => {
      if (b.dataset.kind === 'engine') {
        trainPaint.engineId = b.dataset.id;
        trainPush();
      }
    };
  });
  el.querySelectorAll('.add-car').forEach((b) => {
    b.onclick = () => {
      if (trainPaint.carIds.length >= MAX_CUSTOM_CARS) return;
      trainPaint.carIds = [...trainPaint.carIds, b.dataset.id];
      trainPush();
    };
  });
  el.querySelectorAll('.car-rm').forEach((b) => {
    b.onclick = () => {
      const i = +b.dataset.i;
      trainPaint.carIds = trainPaint.carIds.filter((_, j) => j !== i);
      trainPush();
    };
  });
  el.querySelectorAll('.car-up').forEach((b) => {
    b.onclick = () => {
      const i = +b.dataset.i;
      if (i <= 0) return;
      const a = [...trainPaint.carIds];
      [a[i - 1], a[i]] = [a[i], a[i - 1]];
      trainPaint.carIds = a;
      trainPush();
    };
  });
  el.querySelectorAll('.car-dn').forEach((b) => {
    b.onclick = () => {
      const i = +b.dataset.i;
      if (i >= trainPaint.carIds.length - 1) return;
      const a = [...trainPaint.carIds];
      [a[i], a[i + 1]] = [a[i + 1], a[i]];
      trainPaint.carIds = a;
      trainPush();
    };
  });
}

function trainPush() {
  if (trainOnChange) trainOnChange({ ...trainPaint, carIds: [...(trainPaint.carIds || [])] });
  renderTrainPaintMenu();
}

export function showTrainPaintMenu(paint, onChange, onClose) {
  trainPaint = {
    ...DEFAULT_TRAIN_PAINT,
    ...paint,
    carIds: Array.isArray(paint && paint.carIds) ? [...paint.carIds] : [...DEFAULT_TRAIN_PAINT.carIds],
  };
  trainOnChange = onChange;
  trainOnClose = onClose;
  renderTrainPaintMenu();
  document.getElementById('train-paint-menu').style.display = 'block';
  if (document.exitPointerLock) document.exitPointerLock();
}
export function hideTrainPaintMenu() { const el = document.getElementById('train-paint-menu'); if (el) el.style.display = 'none'; }
export function trainPaintMenuOpen() { const el = document.getElementById('train-paint-menu'); return el && el.style.display !== 'none'; }

export function initTrainPaintButton(open) {
  const btn = document.createElement('div');
  btn.id = 'hud-train-paint';
  btn.className = 'hud-tool';
  btn.textContent = '🎨 Build Train';
  const go = (e) => { e.preventDefault(); open(); };
  btn.addEventListener('click', go);
  btn.addEventListener('touchstart', go, { passive: false });
  mountTool(btn);
}

// --- special event banner (auto seasonal events) ------------------------------
let eventBannerEl = null;
let eventBannerInfo = null;
let eventBannerOpen = false;
let eventBannerSig = '';

export function initEventBanner() {
  if (eventBannerEl) return;
  const style = document.createElement('style');
  style.textContent = `
    @keyframes tcnm-live-pulse { 0%,100% { opacity:1; } 50% { opacity:.45; } }
    #hud-event { position:fixed; top:92px; left:50%; transform:translateX(-50%); z-index:32;
      display:none; max-width:min(92vw,560px); min-width:min(88vw,280px); text-align:center;
      pointer-events:auto; cursor:pointer; user-select:none; -webkit-user-select:none;
      background:rgba(12,20,38,0.92); color:#eaf6ff; border:2px solid rgba(61,224,255,0.65);
      border-radius:16px; padding:9px 16px 8px; font:600 13px 'Segoe UI',Verdana,sans-serif;
      box-shadow:0 4px 18px rgba(0,0,0,0.45); line-height:1.35; }
    #hud-event .hud-event-live { animation: tcnm-live-pulse 1.6s ease-in-out infinite; }
    body.tcnm-touch #hud-event { font-size:14px; padding:10px 16px 9px; }
  `;
  document.head.appendChild(style);
  eventBannerEl = document.createElement('div');
  eventBannerEl.id = 'hud-event';
  eventBannerEl.title = 'Tap to see every festival date';
  const toggle = (e) => {
    e.preventDefault();
    e.stopPropagation();
    eventBannerOpen = !eventBannerOpen;
    if (eventBannerInfo) setEventBanner(eventBannerInfo);
  };
  eventBannerEl.addEventListener('click', toggle);
  document.body.appendChild(eventBannerEl);
}

function renderEventSchedule(rows, accent) {
  if (!rows || !rows.length) return '';
  return `<div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.16);text-align:left;">
    <div style="font:800 11px inherit;letter-spacing:.08em;opacity:.7;margin-bottom:4px;">📅 FESTIVAL DATES</div>
    ${rows.map((r) => `<div style="padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.06);">
      <div style="font-weight:800;">${r.emoji || ''} ${r.name}</div>
      <div style="opacity:.92;font-size:12px;color:${r.live ? accent : 'inherit'};">${r.when}</div>
    </div>`).join('')}
  </div>`;
}

/**
 * @param {null|{
 *   title:string, emoji?:string, badge?:string, countdown?:string,
 *   dates?:string, meta?:string, line?:string, accent?:string,
 *   progress?:number, schedule?:Array
 * }} info
 */
export function setEventBanner(info) {
  // The top-of-screen festival card is turned off. Missions still run.
  if (!eventBannerEl) initEventBanner();
  eventBannerInfo = null;
  eventBannerEl.style.display = 'none';
  eventBannerOpen = false;
  eventBannerSig = '';
}

// --- ⛳ GOLF: scoreboard, swing meter, touch controls, end-of-round card ------
let golfEls = null;
const METER_H = 176;

export function initGolfHud(handlers) {
  if (golfEls) return;
  const wrap = document.createElement('div');
  wrap.id = 'golf-hud';
  wrap.style.cssText = `position:fixed; inset:0; z-index:34; display:none;
    pointer-events:none; font-family:"Segoe UI", Verdana, sans-serif; color:#eef4fb;`;
  wrap.innerHTML = `
    <div id="golf-board" style="position:fixed; left:50%; bottom:14px; transform:translateX(-50%);
        background:rgba(14,24,44,0.82); border:1px solid rgba(255,255,255,0.22); border-radius:14px;
        padding:10px 16px; min-width:300px; text-align:center; box-shadow:0 4px 16px rgba(0,0,0,0.45);">
      <div id="golf-top" style="font-weight:800; font-size:15px; color:#9fd36a;">Hole 1 · Par 4 · 444 yds</div>
      <div id="golf-mid" style="font-size:13px; opacity:0.92; margin-top:2px;">Stroke 1 · — yds to pin</div>
      <div style="display:flex; align-items:center; justify-content:center; gap:8px; margin-top:7px;">
        <button id="golf-club-prev" style="pointer-events:auto;">◀</button>
        <div id="golf-club" style="min-width:108px; font-weight:700; font-size:14px;">🏌 Driver</div>
        <button id="golf-club-next" style="pointer-events:auto;">▶</button>
      </div>
      <div id="golf-score" style="font-size:12px; opacity:0.8; margin-top:4px;">Total 0 · Even thru 0</div>
      <div style="display:flex; align-items:center; justify-content:center; gap:8px; margin-top:8px;">
        <button id="golf-aim-l" style="pointer-events:auto;">◀ Aim</button>
        <button id="golf-swing" style="pointer-events:auto; background:#f2c12e; color:#1d2738; font-weight:800;
          padding:9px 20px; border-radius:11px;">⛳ SWING</button>
        <button id="golf-aim-r" style="pointer-events:auto;">Aim ▶</button>
      </div>
      <div style="display:flex; align-items:center; justify-content:center; gap:10px; margin-top:6px;">
        <div style="font-size:10px; opacity:0.6;">Space ×3: start → power → impact</div>
        <button id="golf-exit" style="pointer-events:auto;">✕ Leave</button>
      </div>
    </div>
    <div id="golf-meter" style="position:fixed; right:26px; top:50%; transform:translateY(-50%);
        width:34px; height:${METER_H}px; background:rgba(10,16,30,0.82); border:1px solid rgba(255,255,255,0.3);
        border-radius:8px; overflow:hidden;">
      <div id="golf-meter-fill" style="position:absolute; left:0; right:0; bottom:0; height:0;
        background:linear-gradient(to top,#ffd23b,#e23b4e);"></div>
      <div id="golf-meter-impact" style="position:absolute; left:0; right:0; height:3px; bottom:${Math.round(METER_H * 0.12)}px;
        background:#54e08a; box-shadow:0 0 5px #54e08a;"></div>
      <div id="golf-meter-marker" style="position:absolute; left:-3px; right:-3px; height:4px; bottom:0;
        background:#ffffff; box-shadow:0 0 6px #fff;"></div>
    </div>`;
  document.body.appendChild(wrap);

  const card = document.createElement('div');
  card.id = 'golf-card';
  card.style.cssText = `position:fixed; inset:0; z-index:62; display:none; align-items:center;
    justify-content:center; background:rgba(8,14,26,0.6); pointer-events:auto;
    font-family:"Segoe UI", Verdana, sans-serif;`;
  document.body.appendChild(card);

  for (const b of wrap.querySelectorAll('button')) {
    if (b.id === 'golf-swing') continue;
    b.style.cssText += `background:rgba(255,255,255,0.12); color:#eef4fb; border:1px solid rgba(255,255,255,0.3);
      border-radius:9px; padding:6px 11px; font:700 13px inherit; cursor:pointer;`;
  }
  const wire = (id, fn) => {
    const el = wrap.querySelector('#' + id);
    const go = (e) => { e.preventDefault(); e.stopPropagation(); fn(); };
    el.addEventListener('click', go);
    el.addEventListener('touchstart', go, { passive: false });
  };
  wire('golf-swing', handlers.onSwing);
  wire('golf-aim-l', handlers.onAimLeft);
  wire('golf-aim-r', handlers.onAimRight);
  wire('golf-club-prev', handlers.onClubPrev);
  wire('golf-club-next', handlers.onClubNext);
  wire('golf-exit', handlers.onExit);

  golfEls = {
    wrap, card,
    top: wrap.querySelector('#golf-top'), mid: wrap.querySelector('#golf-mid'),
    club: wrap.querySelector('#golf-club'), score: wrap.querySelector('#golf-score'),
    fill: wrap.querySelector('#golf-meter-fill'), marker: wrap.querySelector('#golf-meter-marker'),
    meter: wrap.querySelector('#golf-meter'),
  };
}

const LIE_LABEL = { tee: 'Tee', fairway: 'Fairway', rough: 'Rough', sand: 'Bunker', green: 'Green', water: 'Hazard', ob: 'Out of bounds' };

export function setGolfHud(state) {
  if (!golfEls) return;
  if (!state) { golfEls.wrap.style.display = 'none'; return; }
  golfEls.wrap.style.display = 'block';
  const e = golfEls;
  e.top.textContent = `Hole ${state.hole} · Par ${state.par} · ${state.yds} yds`;
  e.mid.textContent = `Stroke ${state.stroke} · ${state.toPin} yds to pin · ${LIE_LABEL[state.lie] || state.lie}`;
  e.club.textContent = (state.club === 'Putter' ? '🥅 ' : '🏌 ') + state.club;
  e.score.textContent = `Total ${state.total} · ${state.thruPar} thru ${state.thru}`;
  const fillT = state.powerLock != null ? state.powerLock : state.marker;
  e.fill.style.height = `${Math.max(0, Math.min(1, fillT)) * METER_H}px`;
  e.marker.style.bottom = `${Math.max(0, Math.min(1, state.marker)) * (METER_H - 4)}px`;
}

export function showGolfCard(rows, total, par, onClose) {
  if (!golfEls) return;
  const toPar = total - par;
  const parWord = toPar === 0 ? 'Even par' : toPar > 0 ? `+${toPar}` : `${toPar}`;
  const cells = rows.map(r => {
    const d = r.strokes - r.par;
    const col = d < 0 ? '#54e08a' : d === 0 ? '#eef4fb' : '#f2a24a';
    return `<td style="padding:5px 8px;color:${col};font-weight:700;">${r.strokes}</td>`;
  }).join('');
  const pars = rows.map(r => `<td style="padding:5px 8px;opacity:0.7;">${r.par}</td>`).join('');
  const nums = rows.map(r => `<th style="padding:5px 8px;color:#9fd36a;">${r.hole}</th>`).join('');
  golfEls.card.innerHTML = `
    <div style="background:rgba(14,24,44,0.96); border-radius:18px; padding:24px 28px; text-align:center;
        box-shadow:0 6px 30px rgba(0,0,0,0.6); border-top:5px solid #9fd36a; color:#eef4fb;
        font-family:'Segoe UI',Verdana,sans-serif; max-width:92vw;">
      <div style="font-size:22px; font-weight:800; color:#9fd36a;">⛳ Maroon Creek Club — Front Nine</div>
      <div style="font-size:15px; margin:6px 0 14px;">You shot <b>${total}</b> &nbsp;(<b>${parWord}</b>)</div>
      <table style="border-collapse:collapse; margin:0 auto; font-size:13px;">
        <tr><th style="padding:5px 8px; text-align:right; opacity:0.7;">Hole</th>${nums}<th style="padding:5px 10px;">OUT</th></tr>
        <tr><td style="padding:5px 8px; text-align:right; opacity:0.6;">Par</td>${pars}<td style="padding:5px 10px; opacity:0.6;">${par}</td></tr>
        <tr><td style="padding:5px 8px; text-align:right; opacity:0.7;">You</td>${cells}<td style="padding:5px 10px; font-weight:800;">${total}</td></tr>
      </table>
      <button id="golf-card-done" style="margin-top:18px; padding:11px 26px; border:none; border-radius:12px;
        background:#9fd36a; color:#1d2738; font:800 14px inherit; cursor:pointer; pointer-events:auto;">Back to the clubhouse</button>
    </div>`;
  golfEls.card.style.display = 'flex';
  const done = () => { golfEls.card.style.display = 'none'; onClose && onClose(); };
  // Bind touchstart too (not just click): the scorecard is the only way out of
  // a round, and on mobile the game's touch handlers can swallow the synthesized
  // click — which would trap the player on this screen.
  const doneBtn = golfEls.card.querySelector('#golf-card-done');
  const doneH = (ev) => { ev.preventDefault(); done(); };
  doneBtn.addEventListener('click', doneH);
  doneBtn.addEventListener('touchstart', doneH, { passive: false });
}
