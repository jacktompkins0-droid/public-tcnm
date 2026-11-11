// badges.js — badges you earn by doing things in the game.
// main.js tells it what is going on once a frame (tick) and when something countable happens (count); it keeps
// score in localStorage, shows a gold banner when a badge is earned, and has a page of all of them (the I key).
//   createBadges({ places }) -> { tick(dt, st), count(key, n), earn(id), toggle(), close(), isOpen() }
//   st = { mode, x, z, night, trainId, mineRide, discovered }
const KEY = 'tcnm_badges';

// need: [stat, amount] is earned by a count; the rest are earned by an event (see tick)
const BADGES = [
  { id: 'first-ride', icon: '🚂', name: 'All Aboard', how: 'Get on any train.' },
  { id: 'drive', icon: '🧑‍✈️', name: 'Engineer', how: 'Drive a train yourself.' },
  { id: 'horn', icon: '📯', name: 'Whistle Stop', how: 'Blow the horn or the whistle 20 times.', need: ['horn', 20] },
  { id: 'ds-ride', icon: '⛰️', name: 'Durango & Silverton', how: 'Ride a Durango & Silverton train for a minute.', need: ['dsRide', 60], unit: 'sec' },
  { id: 'ds-silverton', icon: '🏔️', name: 'End of the Line', how: 'Ride a Durango & Silverton train all the way into Silverton.' },
  { id: 'mine', icon: '⛏️', name: 'Into the Old Mine', how: 'Ride the little mine train at Silverton.' },
  { id: 'waterfall', icon: '💦', name: 'The Great Waterfall', how: 'Go and stand by the big waterfall above Cascade.' },
  { id: 'night', icon: '🌙', name: 'Night Owl', how: 'Be aboard a train in the dark of night.' },
  { id: 'spawn-1', icon: '🛤️', name: 'First Train Out', how: 'Spawn a train.', need: ['spawned', 1] },
  { id: 'spawn-10', icon: '🚦', name: 'Dispatcher', how: 'Spawn 10 trains.', need: ['spawned', 10] },
  { id: 'spawn-50', icon: '🏗️', name: 'Yardmaster', how: 'Spawn 50 trains.', need: ['spawned', 50] },
  { id: 'cota', icon: '🏁', name: 'Race Day', how: 'Go to the Circuit of the Americas.' },
  { id: 'shirt', icon: '👕', name: 'Lights Out', how: 'Get the "It\'s lights out and away we go" shirt at the COTA fan zone.' },
  { id: 'nyc', icon: '🗽', name: 'Big Apple', how: 'Visit New York City.' },
  { id: 'fly', icon: '✈️', name: 'Wings', how: 'Fly in a plane.' },
  { id: 'car', icon: '🚗', name: 'Road Trip', how: 'Drive a car.' },
  { id: 'bus', icon: '🚌', name: 'Bus to Durango', how: 'Ride the electric bus between Eagle Pass Summit and Durango.' },
  { id: 'explorer', icon: '🧭', name: 'Explorer', how: 'Discover 10 places.', need: ['discovered', 10] },
  { id: 'play-1h', icon: '⏱️', name: 'Regular', how: 'Play for 1 hour.', need: ['play', 3600], unit: 'time' },
  { id: 'play-10h', icon: '🏆', name: 'Ten-Hour Railroader', how: 'Play for 10 hours.', need: ['play', 36000], unit: 'time' },
];

export function createBadges({ places = {} } = {}) {
  let data = { earned: {}, stats: {} };
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && typeof d === 'object') data = { earned: d.earned || {}, stats: d.stats || {} }; } catch (e) { /* start fresh */ }
  let dirty = 0, sinceSave = 0;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage full or blocked: badges last for this visit only */ } dirty = 0; sinceSave = 0; };
  const stat = (k) => data.stats[k] || 0;

  // ---- the banner and the page ----
  const css = document.createElement('style');
  css.textContent = `
    #badge-pop { position: fixed; left: 50%; top: 18px; transform: translate(-50%, -160%); z-index: 60; display: flex; gap: 14px; align-items: center;
      background: linear-gradient(180deg, #2a2412, #1a160a); border: 2px solid #f2c12e; border-radius: 16px; padding: 12px 20px 12px 14px;
      color: #fff; font-family: "Segoe UI", Verdana, sans-serif; box-shadow: 0 10px 34px rgba(0,0,0,0.5); transition: transform 0.45s cubic-bezier(.2,.9,.3,1.2); pointer-events: none; max-width: 92vw; }
    #badge-pop.show { transform: translate(-50%, 0); }
    #badge-pop .bd-ic { font-size: 40px; line-height: 1; }
    #badge-pop .bd-t1 { font-size: 11px; letter-spacing: 2px; color: #f2c12e; font-weight: 800; }
    #badge-pop .bd-t2 { font-size: 19px; font-weight: 800; }
    #badge-pop .bd-t3 { font-size: 12.5px; color: #d9d2bd; }
    #badge-page { position: fixed; inset: 0; z-index: 59; display: none; align-items: center; justify-content: center; background: rgba(8,14,26,0.72); font-family: "Segoe UI", Verdana, sans-serif; }
    #badge-page.show { display: flex; }
    #badge-page .bd-card { width: min(760px, 94vw); max-height: 88vh; overflow-y: auto; background: #13233f; border: 1px solid #3a5280; border-radius: 16px; padding: 18px 20px 20px; color: #fff; box-sizing: border-box; }
    #badge-page h2 { margin: 0 0 4px; font-size: 20px; color: #f2c12e; }
    #badge-page .bd-sub { font-size: 13px; color: #a9b8d2; margin-bottom: 14px; }
    #badge-page .bd-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    #badge-page .bd-b { display: flex; gap: 12px; align-items: center; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.12); border-radius: 12px; padding: 10px 12px; }
    #badge-page .bd-b.bd-got { border-color: #b8952a; background: rgba(242,193,46,0.1); }
    #badge-page .bd-b .bd-ic { font-size: 30px; line-height: 1; filter: grayscale(1) opacity(0.45); }
    #badge-page .bd-b.bd-got .bd-ic { filter: none; }
    #badge-page .bd-b .bd-nm { font-weight: 800; font-size: 14.5px; }
    #badge-page .bd-b.bd-got .bd-nm { color: #f6e3a1; }
    #badge-page .bd-b .bd-hw { font-size: 12.5px; color: #b9c4d8; line-height: 1.35; }
    #badge-page .bd-b .bd-bar { height: 6px; border-radius: 3px; background: #24395f; margin-top: 6px; overflow: hidden; }
    #badge-page .bd-b .bd-bar i { display: block; height: 100%; background: #f2c12e; }
    #badge-page .bd-b .bd-pr { font-size: 11.5px; color: #9fb0cc; margin-top: 3px; }
    #badge-page .bd-x { float: right; border: 0; background: #24395f; color: #fff; border-radius: 999px; width: 34px; height: 34px; font-size: 16px; cursor: pointer; }
    @media (max-width: 640px) { #badge-page .bd-grid { grid-template-columns: 1fr; } }`;
  document.head.appendChild(css);
  const pop = document.createElement('div'); pop.id = 'badge-pop';
  const page = document.createElement('div'); page.id = 'badge-page';
  document.body.appendChild(pop); document.body.appendChild(page);
  const esc = (t) => String(t).replace(/[&<>]/g, (m) => (m === '&' ? '&amp;' : m === '<' ? '&lt;' : '&gt;'));
  const queue = [];
  let showing = 0;
  const nextPop = () => {
    const b = queue.shift();
    if (!b) { pop.classList.remove('show'); showing = 0; return; }
    pop.innerHTML = `<div class="bd-ic">${b.icon}</div><div><div class="bd-t1">BADGE EARNED</div><div class="bd-t2">${esc(b.name)}</div><div class="bd-t3">${esc(b.how)} Press I to see all your badges.</div></div>`;
    pop.classList.add('show'); showing = 4.6;
  };
  const fmt = (b, v) => {
    const n = b.need[1];
    if (b.unit === 'time') { const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60); return `${h ? h + ' h ' : ''}${m} min of ${n >= 3600 ? n / 3600 + ' h' : n / 60 + ' min'}`; }
    if (b.unit === 'sec') return `${Math.floor(v)} of ${n} seconds`;
    return `${Math.floor(v)} of ${n}`;
  };
  const draw = () => {
    const got = BADGES.filter((b) => data.earned[b.id]).length;
    page.innerHTML = `<div class="bd-card"><button class="bd-x" type="button" aria-label="Close">✕</button><h2>🏅 Your badges</h2><div class="bd-sub">${got} of ${BADGES.length} earned. Press I or Esc to close.</div><div class="bd-grid">${BADGES.map((b) => {
      const has = !!data.earned[b.id], v = b.need ? Math.min(stat(b.need[0]), b.need[1]) : 0;
      const prog = b.need && !has ? `<div class="bd-bar"><i style="width:${(v / b.need[1] * 100).toFixed(1)}%"></i></div><div class="bd-pr">${fmt(b, v)}</div>` : has ? `<div class="bd-pr">Earned ${new Date(data.earned[b.id]).toLocaleDateString()}</div>` : '';
      return `<div class="bd-b${has ? ' bd-got' : ''}"><div class="bd-ic">${b.icon}</div><div style="flex:1"><div class="bd-nm">${esc(b.name)}</div><div class="bd-hw">${esc(b.how)}</div>${prog}</div></div>`;
    }).join('')}</div></div>`;
    page.querySelector('.bd-x').onclick = () => api.close();
  };
  page.addEventListener('pointerdown', (e) => { if (e.target === page) api.close(); });

  const earn = (id) => {
    if (data.earned[id]) return false;
    const b = BADGES.find((q) => q.id === id);
    if (!b) return false;
    data.earned[id] = Date.now();
    save();
    queue.push(b);
    if (!showing) nextPop();
    if (api.isOpen()) draw();
    return true;
  };
  const checkCounts = () => { for (const b of BADGES) if (b.need && !data.earned[b.id] && stat(b.need[0]) >= b.need[1]) earn(b.id); };
  const near = (p, x, z, r) => p && (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < r * r;
  let slow = 0;
  const api = {
    list: BADGES,
    earn,
    earned: (id) => !!data.earned[id],
    // something countable happened (a train spawned, the horn blown)
    count(key, n = 1) { data.stats[key] = stat(key) + n; dirty++; checkCounts(); },
    tick(dt, st) {
      const step = Math.min(dt, 0.5);
      if (showing > 0) { showing -= dt; if (showing <= 0) { pop.classList.remove('show'); showing = 0; if (queue.length) setTimeout(nextPop, 500); } }
      data.stats.play = stat('play') + step;
      const onDs = st.trainId && String(st.trainId).startsWith('ds-');
      if (onDs) data.stats.dsRide = stat('dsRide') + step;
      sinceSave += step;
      slow += step;
      if (slow < 0.5) return;                                       // the rest twice a second is plenty
      slow = 0;
      if (st.trainId) { earn('first-ride'); if (st.night > 0.8) earn('night'); }
      if (st.mode === 'drive') earn('drive');
      if (st.mode === 'fly') earn('fly');
      if (st.mode === 'car') earn('car');
      if (st.mineRide) earn('mine');
      if (st.busRide) earn('bus');
      if (onDs && near(places.silverton, st.x, st.z, 260)) earn('ds-silverton');
      if (near(places.cota, st.x, st.z, places.cota ? places.cota.r || 650 : 0)) earn('cota');
      if (near(places.waterfall, st.x, st.z, 95)) earn('waterfall');
      if (places.nyc && st.x > places.nyc.x0 && st.x < places.nyc.x1 && st.z > places.nyc.z0 && st.z < places.nyc.z1) earn('nyc');
      if (st.discovered != null) data.stats.discovered = st.discovered;
      checkCounts();
      if (sinceSave > 20 || dirty > 4) save();
    },
    isOpen: () => page.classList.contains('show'),
    open() { draw(); page.classList.add('show'); },
    close() { page.classList.remove('show'); },
    toggle() { if (api.isOpen()) api.close(); else api.open(); },
    // for tests
    state: () => ({ earned: Object.keys(data.earned), stats: { ...data.stats } }),
    reset() { data = { earned: {}, stats: {} }; save(); },
  };
  window.addEventListener('pagehide', save);
  return api;
}
