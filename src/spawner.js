// spawner.js — the train control panel. Press N.
//
// Page 1, "Spawn trains": sends out up to 50 trains, one after another, from a yard
// you pick. You choose how many and how long to wait between them (10 seconds to
// 10 minutes). Each train leaves the yard by itself and runs on autopilot.
//
// Page 2, "Yard control": pick some of your trains (by kind and by number of cars)
// and send them to rest in a special yard, or wake the resting ones up again.
//
// This file only owns the panel, the little status chip and the timer. Putting a
// train on the track and moving it in and out of a yard is done by main.js,
// because that is where the track tables and the train list live.

export const SPAWN_MIN_GAP = 10;      // seconds
export const SPAWN_MAX_GAP = 600;     // 10 minutes
export const SPAWN_MAX_COUNT = 50;
const STORE_KEY = 'tcnm_autospawn';
const RETRY = 0.5;                    // how often to look again while the yard is busy

export function fmtGap(sec) {
  sec = Math.round(sec);
  if (sec < 60) return `${sec} seconds`;
  const m = Math.floor(sec / 60), s = sec % 60;
  if (!s) return m === 1 ? '1 minute' : `${m} minutes`;
  return `${m} min ${s} s`;
}
function fmtClock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
const clampN = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const CSS = `
#as-menu { position: fixed; inset: 0; display: none; align-items: center; justify-content: center;
  background: rgba(8, 14, 26, 0.45); pointer-events: auto; z-index: 6; }
#as-menu .menu-card { border-top-color: #3de0ff; width: min(500px, 92vw); }
.as-row { margin: 0 0 14px; }
.as-row > label { display: flex; justify-content: space-between; align-items: baseline;
  font-size: 13.5px; font-weight: 700; margin-bottom: 6px; }
.as-row > label b { color: #3de0ff; font-size: 15px; }
.as-row input[type=range] { width: 100%; accent-color: #3de0ff; cursor: pointer; }
.as-quick, .as-seg { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
.as-quick .menu-btn { padding: 5px 11px; font-size: 12px; }
.as-seg .menu-btn { flex: 1 1 40%; border-radius: 10px; padding: 9px 6px; }
.as-seg .menu-btn[data-yard="auto"] { flex-basis: 100%; }
.as-seg .menu-btn.on { background: #3de0ff; color: #0b1a30; }
#as-pick { width: 100%; padding: 8px 10px; border-radius: 10px; border: none;
  background: rgba(255,255,255,0.12); color: #fff; font: inherit; font-size: 14px; }
#as-pick option { color: #111; }
#as-status { background: rgba(255,255,255,0.07); border-radius: 10px; padding: 9px 12px;
  font-size: 13px; min-height: 18px; line-height: 1.4; }
.as-note { opacity: 0.7; font-size: 11.5px; margin-top: 10px; line-height: 1.4; }
#as-menu .menu-btn:disabled { opacity: 0.4; cursor: default; }
#as-tabs { display: flex; gap: 8px; margin-bottom: 14px; }
#as-tabs .tab-btn.active { background: #3de0ff; color: #0b1a30; }
#as-menu .as-page { display: none; }
#as-menu .as-page.on { display: block; }
#yc-kind { width: 100%; padding: 8px 10px; border-radius: 10px; border: none;
  background: rgba(255,255,255,0.12); color: #fff; font: inherit; font-size: 14px; }
#yc-kind option { color: #111; }
#yc-status { background: rgba(255,255,255,0.07); border-radius: 10px; padding: 9px 12px;
  font-size: 13px; line-height: 1.5; }
#yc-status b { color: #3de0ff; }
.yc-yards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.yc-yard { background: rgba(255,255,255,0.07); border-radius: 10px; padding: 8px 10px; font-size: 12.5px; line-height: 1.45; }
.yc-yard b { display: block; font-size: 13px; }
#yc-rest { background: #3de0ff; color: #0b1a30; }
#as-chip { position: fixed; left: 50%; top: 58px; transform: translateX(-50%); z-index: 4; display: none;
  background: rgba(14, 24, 44, 0.86); color: #fff; border-radius: 999px; padding: 6px 14px;
  font: 700 12.5px "Segoe UI", Verdana, sans-serif; border: 1px solid rgba(61, 224, 255, 0.6);
  pointer-events: none; white-space: nowrap; }
body.tcnm-photo #as-chip { display: none !important; }
`;

// yards:    [{ key, label }]                         where trains can start
// roster(): [{ id, name }]                           trains the player may spawn
// trySpawn(yardKey, def | null, { gap }) -> { ok, name } | { ok: false, why: 'busy' | 'full' | 'none' }
// removeAll(): number                                 takes the spawner's trains away again
// countOut(): number                                  how many spawner trains are on the line
// yard:     { kinds(), counts(filter), rest(filter), wake(filter), summary() }   the Yard control page
export function createAutoSpawner({ yards, roster, trySpawn, removeAll, countOut, roomLeft, toast, yard }) {
  const st = { count: 10, gap: 30, yard: yards[0].key, pick: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved) {
      st.count = clampN(Math.round(+saved.count || 10), 1, SPAWN_MAX_COUNT);
      st.gap = clampN(Math.round(+saved.gap || 30), SPAWN_MIN_GAP, SPAWN_MAX_GAP);
      if (yards.some((y) => y.key === saved.yard)) st.yard = saved.yard;
      if (typeof saved.pick === 'string') st.pick = saved.pick;
    }
  } catch (e) { /* first visit, or storage is off */ }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };

  const run = { on: false, made: 0, total: 0, timer: 0, waiting: false, waited: 0, warned: false, yard: st.yard, gap: st.gap, pick: '' };

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const menu = document.createElement('div');
  menu.id = 'as-menu';
  menu.innerHTML = `
    <div class="menu-card" role="dialog" aria-label="Train control">
      <div class="menu-head"><span>🚦 Train control</span><button class="menu-btn" id="as-close">Close (N)</button></div>
      <div id="as-tabs">
        <button class="tab-btn active" data-page="spawn">Spawn trains</button>
        <button class="tab-btn" data-page="yard">Yard control</button>
      </div>
      <div class="as-page on" data-page="spawn">
      <div class="as-row">
        <label for="as-count">How many trains <b id="as-count-v"></b></label>
        <input type="range" id="as-count" min="1" max="${SPAWN_MAX_COUNT}" step="1">
      </div>
      <div class="as-row">
        <label for="as-gap">Time between trains <b id="as-gap-v"></b></label>
        <input type="range" id="as-gap" min="${SPAWN_MIN_GAP}" max="${SPAWN_MAX_GAP}" step="5">
        <div class="as-quick">
          ${[10, 30, 60, 120, 300, 600].map((s) => `<button class="menu-btn" data-gap="${s}">${s < 60 ? s + ' s' : (s / 60) + ' min'}</button>`).join('')}
        </div>
      </div>
      <div class="as-row">
        <label>Start from</label>
        <div class="as-seg">
          ${yards.map((y) => `<button class="menu-btn" data-yard="${y.key}">${y.label}</button>`).join('')}
        </div>
      </div>
      <div class="as-row">
        <label for="as-pick">Which trains</label>
        <select id="as-pick"></select>
      </div>
      <div id="as-status"></div>
      <div class="menu-foot">
        <button class="menu-btn" id="as-clear">Remove spawned trains</button>
        <span style="display:flex; gap:8px">
          <button class="menu-btn" id="as-stop">Stop</button>
          <button class="menu-btn dir" id="as-start">Start</button>
        </span>
      </div>
      <div class="as-note">Each train rolls out of the yard by itself and runs on autopilot.
        If the yard track is still busy, the next train waits for it to clear.
        Trains sent less than a minute apart skip some stations so the line keeps moving.</div>
      </div>
      <div class="as-page" data-page="yard">
        <div class="as-row">
          <label for="yc-kind">Which trains</label>
          <select id="yc-kind"></select>
        </div>
        <div class="as-row">
          <label for="yc-cars">With at least <b id="yc-cars-v"></b></label>
          <input type="range" id="yc-cars" min="0" max="12" step="1" value="0">
        </div>
        <div id="yc-status"></div>
        <div class="yc-yards" id="yc-yards"></div>
        <div class="menu-foot">
          <span></span>
          <span style="display:flex; gap:8px">
            <button class="menu-btn" id="yc-wake">▶ Wake up</button>
            <button class="menu-btn" id="yc-rest">💤 Rest in yard</button>
          </span>
        </div>
        <div class="as-note">Works on trains you spawned. Passenger trains rest in the Austin yard, freight trains in
          the Houston yard. A train keeps running until it next comes to its yard, then turns in, parks and
          shuts down. Wake up sends resting trains back out, one at a time.</div>
      </div>
    </div>`;
  document.body.appendChild(menu);

  const chip = document.createElement('div');
  chip.id = 'as-chip';
  document.body.appendChild(chip);

  const $ = (id) => menu.querySelector('#' + id);
  const countEl = $('as-count'), gapEl = $('as-gap'), pickEl = $('as-pick');
  const startBtn = $('as-start'), stopBtn = $('as-stop'), clearBtn = $('as-clear');
  const statusEl = $('as-status');
  const yardLabel = (k) => (yards.find((y) => y.key === k) || yards[0]).label;

  function fillPick() {
    const list = roster();
    pickEl.innerHTML = '<option value="">🎲 A mix of every train</option>' +
      list.map((d) => `<option value="${d.id}">${String(d.name).replace(/</g, '&lt;')}</option>`).join('');
    if (st.pick && !list.some((d) => d.id === st.pick)) st.pick = '';
    pickEl.value = st.pick;
  }

  function paint() {
    countEl.value = st.count;
    gapEl.value = st.gap;
    $('as-count-v').textContent = st.count === 1 ? '1 train' : `${st.count} trains`;
    $('as-gap-v').textContent = fmtGap(st.gap);
    for (const b of menu.querySelectorAll('[data-yard]')) b.classList.toggle('on', b.dataset.yard === st.yard);
    paintStatus();
  }

  function statusText() {
    if (!run.on) {
      const out = countOut();
      if (run.total && run.made >= run.total) return `✅ All ${run.total} trains are out. ${out} still on the line.`;
      if (run.made) return `Stopped after ${run.made} of ${run.total}. ${out} still on the line.`;
      return out ? `${out} spawned ${out === 1 ? 'train is' : 'trains are'} on the line.` : 'Ready. Press Start to send the first train out.';
    }
    const head = `Train ${Math.min(run.made + 1, run.total)} of ${run.total} · ${yardLabel(run.yard)}`;
    if (run.waiting) return `${head} · waiting for the yard track to clear`;
    return `${head} · leaves in ${fmtClock(run.timer)}`;
  }
  function paintStatus() {
    statusEl.textContent = statusText();
    startBtn.textContent = run.on ? 'Restart' : 'Start';
    stopBtn.disabled = !run.on;
    clearBtn.disabled = countOut() === 0;
    if (run.on) {
      chip.style.display = 'block';
      chip.textContent = run.waiting
        ? `🚦 Train ${run.made + 1} / ${run.total} · yard busy`
        : `🚦 Train ${run.made + 1} / ${run.total} · ${fmtClock(run.timer)}`;
    } else chip.style.display = 'none';
  }

  countEl.addEventListener('input', () => { st.count = clampN(+countEl.value, 1, SPAWN_MAX_COUNT); save(); paint(); });
  gapEl.addEventListener('input', () => { st.gap = clampN(+gapEl.value, SPAWN_MIN_GAP, SPAWN_MAX_GAP); save(); paint(); });
  pickEl.addEventListener('change', () => { st.pick = pickEl.value; save(); });
  menu.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) { if (e.target === menu) close(); return; }
    if (t.dataset.gap) { st.gap = +t.dataset.gap; save(); paint(); }
    else if (t.dataset.yard) { st.yard = t.dataset.yard; save(); paint(); }
    else if (t.dataset.page) showPage(t.dataset.page);
    else if (t.id === 'yc-rest') {
      const n = yard.rest(yc);
      toast(n ? `💤 ${n} ${n === 1 ? 'train is' : 'trains are'} heading for the yard to rest.` : 'No running trains match.');
      paintYard();
    } else if (t.id === 'yc-wake') {
      const n = yard.wake(yc);
      toast(n ? `▶ Waking ${n} ${n === 1 ? 'train' : 'trains'}.` : 'No resting trains match.');
      paintYard();
    }
    else if (t.id === 'as-close') close();
    else if (t.id === 'as-start') start();
    else if (t.id === 'as-stop') stop();
    else if (t.id === 'as-clear') {
      const n = removeAll();
      toast(n ? `Sent ${n} spawned ${n === 1 ? 'train' : 'trains'} back to the roundhouse.` : 'No spawned trains to remove.');
      paintStatus();
    }
    t.blur();
  });
  // sliders keep the keyboard while they have focus, so close from here too
  menu.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || (e.code === 'KeyN' && e.target.tagName !== 'SELECT')) { e.stopPropagation(); e.preventDefault(); close(); }
  });

  // --- page 2: Yard control ------------------------------------------------------------
  const yc = { kind: 'any', minCars: 0 };
  let page = 'spawn';
  const ycKind = $('yc-kind'), ycCars = $('yc-cars');
  function showPage(p) {
    page = p;
    for (const b of menu.querySelectorAll('#as-tabs .tab-btn')) b.classList.toggle('active', b.dataset.page === p);
    for (const d of menu.querySelectorAll('.as-page')) d.classList.toggle('on', d.dataset.page === p);
    if (p === 'yard') { fillKinds(); paintYard(); } else paint();
  }
  function fillKinds() {
    const esc = (t) => String(t).replace(/</g, '&lt;');
    const list = yard ? yard.kinds() : [];
    ycKind.innerHTML = '<option value="any">Every train I spawned</option>' +
      '<option value="passenger">Passenger trains</option><option value="freight">Freight trains</option>' +
      list.map((k) => `<option value="${k.id}">${esc(k.name)}</option>`).join('');
    if (![...ycKind.options].some((o) => o.value === yc.kind)) yc.kind = 'any';
    ycKind.value = yc.kind;
  }
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  function paintYard() {
    if (!yard) return;
    $('yc-cars-v').textContent = yc.minCars ? plural(yc.minCars, 'car', 'cars') : 'any number of cars';
    const c = yard.counts(yc);
    const total = c.running + c.heading + c.resting;
    $('yc-status').innerHTML = total
      ? `<b>${plural(total, 'train matches', 'trains match')}</b>: ${c.running} running, ${c.heading} heading for a yard, ${c.resting} resting.`
      : 'No trains match. Spawn some on the other page, or step on a yellow circle.';
    $('yc-yards').innerHTML = yard.summary().map((y) =>
      `<div class="yc-yard"><b>${y.name}</b>${plural(y.resting, 'train', 'trains')} resting · ${y.tracks} tracks · ${y.free} m free</div>`).join('');
    $('yc-rest').disabled = c.running === 0;
    $('yc-wake').disabled = c.resting + c.heading === 0;
  }
  ycKind.addEventListener('change', () => { yc.kind = ycKind.value; paintYard(); });
  ycCars.addEventListener('input', () => { yc.minCars = clampN(+ycCars.value, 0, 12); paintYard(); });

  function start() {
    const room = roomLeft();
    if (room <= 0) { toast('The railroad is full. Remove some trains first.'); return; }
    run.on = true;
    run.made = 0;
    run.total = Math.min(st.count, room);
    run.timer = 0;
    run.waiting = false;
    run.waited = 0;
    run.warned = false;
    run.yard = st.yard;
    run.gap = st.gap;
    run.pick = st.pick;
    toast(run.total < st.count
      ? `🚦 Room for ${run.total} more trains. Sending them from the ${yardLabel(run.yard)}, one every ${fmtGap(run.gap)}.`
      : `🚦 Sending ${run.total} ${run.total === 1 ? 'train' : 'trains'} from the ${yardLabel(run.yard)}, one every ${fmtGap(run.gap)}.`, 4500);
    paintStatus();
    close();
  }
  function stop() {
    if (!run.on) return;
    run.on = false;
    toast(`🚦 Spawner stopped after ${run.made} of ${run.total}.`);
    paintStatus();
  }

  let shownSec = -1, yardTick = 0;
  function update(dt) {
    if (page === 'yard' && isOpen()) {
      yardTick -= dt;
      if (yardTick <= 0) { yardTick = 0.5; paintYard(); }
    }
    if (!run.on) return;
    run.timer -= dt;
    if (run.timer <= 0) {
      const list = roster();
      const def = run.pick ? (list.find((d) => d.id === run.pick) || null) : null;
      const res = trySpawn(run.yard, def, { gap: run.gap });
      if (res && res.ok) {
        run.made++;
        run.waiting = false;
        run.waited = 0;
        run.warned = false;
        run.timer = run.gap;
        if (run.made >= run.total) {
          run.on = false;
          toast(`✅ All ${run.total} trains are out of the ${yardLabel(run.yard)}.`, 4500);
        }
        shownSec = -1;
      } else if (res && res.why === 'full') {
        run.on = false;
        toast(`The railroad is full. Stopped after ${run.made} of ${run.total} trains.`, 4500);
        shownSec = -1;
      } else if (res && res.why === 'none') {
        run.on = false;
        toast('No train fits that yard track. Pick another train.', 4500);
        shownSec = -1;
      } else {
        // the yard track is still busy: look again shortly
        run.waiting = true;
        run.waited += RETRY;
        run.timer = RETRY;
        if (run.waited >= 60 && !run.warned) {
          run.warned = true;
          toast(`🚦 Still waiting: something is standing on the ${yardLabel(run.yard)} track. Drive it out or remove it.`, 6000);
        }
      }
    }
    const sec = run.waiting ? -2 : Math.ceil(run.timer);
    if (sec !== shownSec) { shownSec = sec; paintStatus(); }
  }

  function open() {
    fillPick();
    paint();
    if (page === 'yard') { fillKinds(); paintYard(); }
    menu.style.display = 'flex';
    if (document.exitPointerLock) document.exitPointerLock();
  }
  function close() {
    menu.style.display = 'none';
    if (document.activeElement && menu.contains(document.activeElement)) document.activeElement.blur();
  }
  const isOpen = () => menu.style.display !== 'none';

  return {
    open, close, isOpen, update, start, stop, showPage,
    toggle() { if (isOpen()) close(); else open(); },
    get running() { return run.on; },
    get state() { return { ...run, settings: { ...st } }; },
    set(opts) {            // for tests and the console
      if (opts.count != null) st.count = clampN(Math.round(opts.count), 1, SPAWN_MAX_COUNT);
      if (opts.gap != null) st.gap = clampN(Math.round(opts.gap), SPAWN_MIN_GAP, SPAWN_MAX_GAP);
      if (opts.yard && yards.some((y) => y.key === opts.yard)) st.yard = opts.yard;
      if (opts.pick != null) st.pick = opts.pick;
      save();
      if (isOpen()) paint();
    },
  };
}
