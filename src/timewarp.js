// timewarp.js — speed the world clock up while you stay in a bubble.
// Press Q. Pick a speed and a time. Trains and the sky run ahead. You walk at normal speed.

import * as THREE from 'three';

const SPEEDS = [
  { id: 30, label: '30×' },
  { id: 60, label: '60×' },
  { id: 120, label: '120×' },
];
const GOALS = [
  { id: 'sunset', label: 'Sunset', at: 0.50 },
  { id: 'night', label: 'Night', at: 0.58 },
  { id: 'morning', label: 'Morning', at: 0.08 },
  { id: 'keep', label: 'Until I stop', at: null },
];

export function createTimeWarp({ scene, toast, cycle, clockT, format, setSky }) {
  const st = { on: false, scale: 60, goal: 'night', goalAt: 0.58 };
  let open = false;

  const shellMat = new THREE.MeshBasicMaterial({
    color: 0x9ad7ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.BackSide,
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(6.4, 28, 18), shellMat);
  shell.visible = false;
  shell.frustumCulled = false;
  scene.add(shell);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(6.1, 6.7, 48),
    new THREE.MeshBasicMaterial({ color: 0xe7f7ff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  ring.frustumCulled = false;
  scene.add(ring);
  const _p = new THREE.Vector3();

  const style = document.createElement('style');
  style.textContent = `
#tw-menu { position: fixed; inset: 0; display: none; align-items: center; justify-content: center;
  background: rgba(8, 14, 26, 0.45); pointer-events: auto; z-index: 7; }
#tw-menu .menu-card { border-top-color: #9ad7ff; width: min(440px, 92vw); }
#tw-menu .tw-row { margin: 0 0 12px; }
#tw-menu .tw-row b { display: block; margin-bottom: 6px; }
#tw-menu .tw-seg { display: flex; gap: 6px; flex-wrap: wrap; }
#tw-menu .tw-seg .menu-btn { flex: 1 1 30%; }
#tw-menu .tw-seg .menu-btn.on { background: #9ad7ff; color: #0b1a30; }
#tw-note { opacity: 0.75; font-size: 12px; line-height: 1.4; margin-top: 8px; }
#tw-chip { position: fixed; left: 50%; top: 58px; transform: translateX(-50%); z-index: 4; display: none;
  background: rgba(14, 24, 44, 0.88); color: #fff; border-radius: 999px; padding: 6px 14px;
  font: 700 12.5px "Segoe UI", Verdana, sans-serif; border: 1px solid rgba(154, 215, 255, 0.7);
  pointer-events: none; white-space: nowrap; }
`;
  document.head.appendChild(style);

  const menu = document.createElement('div');
  menu.id = 'tw-menu';
  menu.innerHTML = `
    <div class="menu-card" role="dialog" aria-label="Clock">
      <div class="menu-head"><span>⏱ Clock</span><button class="menu-btn" id="tw-close">Close (Q)</button></div>
      <div class="tw-row"><b>How fast</b><div class="tw-seg" id="tw-speeds">
        ${SPEEDS.map((s) => `<button class="menu-btn" data-speed="${s.id}">${s.label}</button>`).join('')}
      </div></div>
      <div class="tw-row"><b>Run until</b><div class="tw-seg" id="tw-goals">
        ${GOALS.map((g) => `<button class="menu-btn" data-goal="${g.id}">${g.label}</button>`).join('')}
      </div></div>
      <div class="menu-foot">
        <button class="menu-btn" id="tw-stop">Stop</button>
        <button class="menu-btn dir" id="tw-start">Start</button>
      </div>
      <div id="tw-note">A bubble stays around you. You walk at normal speed. The trains and the sky run ahead.
        Night is when the Durango night trains are out.</div>
    </div>`;
  document.body.appendChild(menu);
  const chip = document.createElement('div');
  chip.id = 'tw-chip';
  document.body.appendChild(chip);

  function paint() {
    for (const b of menu.querySelectorAll('[data-speed]')) b.classList.toggle('on', +b.dataset.speed === st.scale);
    for (const b of menu.querySelectorAll('[data-goal]')) b.classList.toggle('on', b.dataset.goal === st.goal);
    menu.querySelector('#tw-stop').disabled = !st.on;
  }
  function show() {
    open = true;
    paint();
    menu.style.display = 'flex';
    if (document.exitPointerLock) document.exitPointerLock();
  }
  function hide() {
    open = false;
    menu.style.display = 'none';
  }
  menu.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) { if (e.target === menu) hide(); return; }
    if (t.dataset.speed) st.scale = +t.dataset.speed;
    else if (t.dataset.goal) {
      st.goal = t.dataset.goal;
      st.goalAt = GOALS.find((g) => g.id === st.goal).at;
    } else if (t.id === 'tw-close') hide();
    else if (t.id === 'tw-start') start();
    else if (t.id === 'tw-stop') stop('Stopped. The clock is normal again.');
    paint();
    t.blur();
  });

  function goalName() {
    return (GOALS.find((g) => g.id === st.goal) || GOALS[2]).label.toLowerCase();
  }
  function start() {
    if (setSky) setSky('auto');
    st.on = true;
    hide();
    shell.visible = true;
    ring.visible = true;
    const where = st.goalAt == null ? 'until you stop it' : 'until ' + goalName();
    toast(`⏱ The clock runs ${st.scale}× ${where}. You stay in the bubble.`, 5000);
    paintChip();
  }
  function stop(msg) {
    if (!st.on && !msg) return;
    st.on = false;
    shell.visible = false;
    ring.visible = false;
    chip.style.display = 'none';
    if (msg) toast(msg, 4500);
    paint();
  }
  function finish() {
    const name = st.goalAt == null ? 'now' : goalName();
    stop(st.goalAt == null ? '⏱ Clock back to normal.' : `⏱ It's ${name}. The clock is normal again.`);
  }

  function burst(realDt, now) {
    if (!st.on) return { on: false, steps: [realDt], budget: realDt, done: false };
    let budget = Math.min(realDt * st.scale, 2);
    if (st.goalAt != null && Number.isFinite(now)) {
      let ahead = st.goalAt - now;
      if (ahead < -0.002) ahead += 1;
      if (ahead < 0) ahead = 0;
      budget = Math.min(budget, ahead * cycle);
    }
    if (budget < 0.05) return { on: true, steps: [], budget: 0, done: true };
    const n = Math.max(1, Math.min(8, Math.ceil(budget / 0.25)));
    const step = budget / n;
    return { on: true, steps: Array(n).fill(step), budget, done: false };
  }
  function reached(now) {
    if (!st.on || st.goalAt == null || !Number.isFinite(now)) return false;
    let ahead = st.goalAt - now;
    if (ahead < -0.5) ahead += 1;
    return ahead <= 0.004 && ahead > -0.05;
  }
  function paintChip() {
    if (!st.on) { chip.style.display = 'none'; return; }
    const now = clockT ? clockT() : 0;
    const when = format ? format(now) : '';
    const dest = st.goalAt == null ? 'until you stop' : 'to ' + goalName();
    chip.style.display = 'block';
    chip.textContent = `⏱ ${when} · ${st.scale}× ${dest}`;
  }
  function follow(player) {
    if (!st.on) { shell.visible = false; ring.visible = false; return; }
    if (player.worldPos) player.worldPos(_p);
    else _p.copy(player.group.position);
    const pulse = 0.12 + Math.sin(performance.now() / 280) * 0.04;
    shellMat.opacity = pulse;
    shell.position.set(_p.x, _p.y + 1.15, _p.z);
    ring.position.set(_p.x, _p.y + 0.2, _p.z);
    shell.visible = true;
    ring.visible = true;
    paintChip();
  }

  return {
    burst, reached, finish, follow, start, stop,
    get on() { return st.on; },
    get active() { return st.on; },
    isOpen: () => open,
    toggle() { if (open) hide(); else show(); },
    close: hide,
  };
}
