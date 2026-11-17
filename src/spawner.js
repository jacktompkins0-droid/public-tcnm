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
  font-size: 13px; min-height: 18px; line-height: 1.4; white-space: pre-wrap; }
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
  const save = () => {
    try {
      const live = jobs.filter(j => j.on).map(j => ({
        on: j.on, made: j.made, total: j.total, timer: j.timer, waiting: j.waiting,
        waited: j.waited, warned: j.warned, yard: j.yard, gap: j.gap, pick: j.pick,
      }));
      localStorage.setItem(STORE_KEY, JSON.stringify({ ...st, jobs: live }));
    } catch (e) { /* ignore */ }
  };

  const jobs = [];   // up to 5 at once. Starting another one does not stop or delete the old ones.
  // Restore any automations that were running last time the page was open
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && Array.isArray(saved.jobs)) {
      for (const j of saved.jobs) {
        if (j && j.on && j.made < j.total) {
          jobs.push({
            on: true, made: +j.made || 0, total: +j.total || 1, timer: +j.timer || 0,
            waiting: !!j.waiting, waited: +j.waited || 0, warned: !!j.warned,
            yard: j.yard || st.yard, gap: +j.gap || st.gap, pick: j.pick || '',
          });
        }
      }
    }
  } catch (e) { /* ignore bad saved data */ }
  const MAX_JOBS = 5;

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
        You can start another one while the old ones keep going, up to 5.
        Stop only stops new trains. Trains already out stay on the rails.</div>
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
      list.map((d) => `<option value="${d.id}">${String(d.name).replace(/</g, '<')}</option>`).join('');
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
    const live = jobs.filter((j) => j.on);
    const out = countOut();
    if (!live.length) {
      return out
        ? `${out} spawned ${out === 1 ? 'train is' : 'trains are'} still on the line.`
        : 'Ready. Press Start. Trains you already sent stay out.';
    }
    const lines = live.map((j) => {
      const head = `${yardLabel(j.yard)} · ${Math.min(j.made + 1, j.total)} of ${j.total}`;
      return j.waiting ? `${head} · waiting for a clear track` : `${head} · leaves in ${fmtClock(j.timer)}`;
    });
    if (live.length < MAX_JOBS) lines.push('Press Start to send more. The old ones keep going.');
    return lines.join('\n');
  }
  function paintStatus() {
    statusEl.textContent = statusText();
    const live = jobs.some((j) => j.on);
    startBtn.textContent = live ? 'Start another' : 'Start';
    stopBtn.disabled = !live;
    clearBtn.disabled = countOut() === 0;
    const going = jobs.filter((j) => j.on);
    if (going.length) {
      chip.style.display = 'block';
      const waiting = going.filter((j) => j.waiting).length;
      const soon = going.reduce((a, j) => Math.min(a, j.waiting ? 0 : j.timer), 1e9);
      chip.textContent = waiting
        ? `🚦 ${going.length} going · ${waiting} waiting for a clear track`
        : `🚦 ${going.length} going · next ${fmtClock(soon)}`;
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
    const esc = (t) => String(t).replace(/</g, '<');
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
    const live = jobs.filter((j) => j.on);
    if (live.length >= MAX_JOBS) {
      toast('Five automations are already running. Stop one first.');
      return;
    }
    const room = roomLeft();
    if (room <= 0) { toast('The railroad is full. Remove some trains first.'); return; }
    const total = Math.min(st.count, room);
    jobs.push({
      on: true, made: 0, total, timer: 0, waiting: false, waited: 0, warned: false,
      yard: st.yard, gap: st.gap, pick: st.pick,
    });
    const extra = live.length ? ' The ones already going stay.' : '';
    toast(total < st.count
      ? `🚦 Room for ${total} more trains. Sending them from the ${yardLabel(st.yard)}, one every ${fmtGap(st.gap)}.${extra}`
      : `🚦 Sending ${total} ${total === 1 ? 'train' : 'trains'} from the ${yardLabel(st.yard)}, one every ${fmtGap(st.gap)}.${extra}`, 4500);
    paintStatus();
    save();
    close();
  }
  function stop() {
    if (!jobs.some((j) => j.on)) return;
    jobs.length = 0;
    save();
    toast('🚦 Spawner stopped. Trains already out stay on the rails.');
    paintStatus();
  }

  let shownSec = -1, yardTick = 0;
  function update(dt) {
    if (page === 'yard' && isOpen()) {
      yardTick -= dt;
      if (yardTick <= 0) { yardTick = 0.5; paintYard(); }
    }
    if (!jobs.some((j) => j.on)) {
      if (shownSec !== -1) { shownSec = -1; paintStatus(); }
      return;
    }
    for (let i = jobs.length - 1; i >= 0; i--) {
      const job = jobs[i];
      if (!job.on) { jobs.splice(i, 1); continue; }
      job.timer -= dt;
      if (job.timer > 0) continue;
      const list = roster();
      const def = job.pick ? (list.find((d) => d.id === job.pick) || null) : null;
      const res = trySpawn(job.yard, def, { gap: job.gap });
      if (res && res.ok) {
        job.made++;
        job.waiting = false;
        job.waited = 0;
        job.warned = false;
        job.timer = job.gap;
        if (job.made >= job.total) {
          job.on = false;
          toast(`✅ All ${job.total} trains are out of the ${yardLabel(job.yard)}. They stay on the rails.`, 4500);
          jobs.splice(i, 1);
          save();
        }
        shownSec = -1;
      } else if (res && res.why === 'full') {
        job.on = false;
        toast(`The railroad is full. This one stopped after ${job.made} of ${job.total}. The other trains stay.`, 4500);
        jobs.splice(i, 1);
        save();
        shownSec = -1;
      } else if (res && res.why === 'none') {
        job.on = false;
        toast('No train fits that yard track. Pick another train.', 4500);
        jobs.splice(i, 1);
        save();
        shownSec = -1;
      } else {
        job.waiting = true;
        job.waited += RETRY;
        job.timer = RETRY;
        if (job.waited >= 60 && !job.warned) {
          job.warned = true;
          toast(`🚦 Still waiting: something is standing on the ${yardLabel(job.yard)} track. The other spawns keep going.`, 6000);
        }
      }
    }
    const soon = jobs.reduce((a, j) => Math.min(a, j.waiting ? -2 : Math.ceil(j.timer)), 1e9);
    if (soon !== shownSec) { shownSec = soon; paintStatus(); }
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
    get running() { return jobs.some((j) => j.on); },
    get state() { return { jobs: jobs.map((j) => ({ ...j })), settings: { ...st } }; },
    set(opts) {            // for tests and the console
      if (opts.count != null) st.count = clampN(Math.round(opts.count), 1, SPAWN_MAX_COUNT);
      if (opts.gap != null) st.gap = clampN(Math.round(opts.gap), SPAWN_MIN_GAP, SPAWN_MAX_GAP);
      if (opts.yard != null && yards.some((y) => y.key === opts.yard)) st.yard = opts.yard;
      if (opts.pick != null) st.pick = String(opts.pick);
      save(); paint();
    },
  };
}
