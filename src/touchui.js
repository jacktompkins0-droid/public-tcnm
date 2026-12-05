// touchui.js — on-screen controls for iPad & phones: a thumb joystick that
// drives WASD and big friendly buttons that press the same keys the keyboard
// would. Desktop is untouched (the UI only appears on touch devices).

const isTouchDevice = () =>
  'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 1 ||
  window.location.search.includes('touch');

function sendKey(code, down, mods = {}) {
  // iPad Safari needs bubbles + key for synthetic events to hit window listeners
  const key =
    code === 'Space' ? ' ' :
    code.startsWith('Key') ? code.slice(3).toLowerCase() :
    code.startsWith('Arrow') ? code.slice(5).toLowerCase() :
    code;
  window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {
    code, key, bubbles: true, cancelable: true, ...mods,
  }));
}

// buttons per mode: [label, key, hold?, mods?]  (hold = press & release follow the
// finger; mods = extra KeyboardEvent props, e.g. { shiftKey: true } for the Big Map)
const BIG_MAP = ['🗺 BIG', 'KeyM', false, { shiftKey: true }];   // Shift+M = open the Big Map
const LAYOUTS = {
  walk: [
    ['E', 'KeyE'], ['🔦', 'KeyF'], ['JUMP', 'Space', true], ['RUN', 'ShiftLeft', 'toggle'],
    ['MAP', 'KeyM'], BIG_MAP, ['AIR', 'KeyP'], ['🌀', 'KeyG'], ['🏃 TAG', 'KeyT'], ['🎂', 'KeyK'], ['👁 UI', 'KeyU'],
  ],
  drive: [
    ['E', 'KeyE'], ['▲', 'KeyW'], ['▼', 'KeyS'], ['BRAKE', 'Space', true],
    ['AUTO', 'KeyT'], ['📯', 'KeyH'], ['⇆', 'KeyR'], ['J', 'KeyJ'], ['🎂', 'KeyK'], ['STOP!', 'KeyX'], ['MAP', 'KeyM'], BIG_MAP,
  ],
  ride: [['E', 'KeyE'], ['🔦', 'KeyF'], ['SEAT', 'KeyC'], ['DRIVE', 'KeyT'], ['🎂', 'KeyK'], ['MAP', 'KeyM'], BIG_MAP],
  golf: [['⛳ SWING', 'Space'], ['CLUB ▲', 'KeyW'], ['CLUB ▼', 'KeyS'], ['AIM PIN', 'KeyR'], ['LEAVE', 'KeyE']],
  // the joystick drives the kart (up = gas, down = brake / reverse, left/right = steer)
  kart: [['E', 'KeyE'], ['🏁 RACE', 'KeyR'], ['MAP', 'KeyM'], BIG_MAP],
  f1watch: [['LEAVE', 'KeyE'], ['CAM', 'KeyC'], ['MAP', 'KeyM'], BIG_MAP],
  // the joystick drives the street car the same way (up = gas, down = brake, L/R = steer)
  car: [['E', 'KeyE'], ['FLY', 'KeyF'], ['UP', 'Space', true], ['DOWN', 'ShiftLeft', true], ['MAP', 'KeyM'], BIG_MAP],
  // boat / cruise ship / yacht — stick is W/S throttle + A/D steer
  boat: [['E hop deck', 'KeyE'], ['MAP', 'KeyM'], BIG_MAP],
  // helicopter on iPad: stick = turn + forward; giant hold UP/DOWN + land
  heli: [
    ['LAND ✈', 'KeyE'],
    ['⬆ UP', 'Space', true],
    ['⬇ DOWN', 'ShiftLeft', true],
    ['MAP', 'KeyM'],
  ],
  // operating a machine: the stick slews (A/D) & works the boom/hoist (W/S); the
  // arrow buttons work the dipper/bucket (excavator) or boom (crane), Space scoops/grabs
  operate: [
    ['E', 'KeyE'], ['⚙', 'Space'],
    ['▲', 'ArrowUp', true], ['▼', 'ArrowDown', true], ['◀', 'ArrowLeft', true], ['▶', 'ArrowRight', true],
  ],
  fairride: [['E', 'KeyE'], ['MAP', 'KeyM'], BIG_MAP, ['AIR', 'KeyP']],
  inside: [['E', 'KeyE'], ['🛏', 'KeyF'], ['SIT', 'KeyC'], ['DRIVE', 'KeyT'], ['MAP', 'KeyM'], BIG_MAP],
  cabin: [['SIT', 'KeyC'], ['🚽', 'KeyF'], ['E crew', 'KeyE'], ['MAP', 'KeyM']],
  berth: [['⏰ GET UP', 'KeyE'], ['MAP', 'KeyM'], ['AIR', 'KeyP']],
  // bullet express lounge — E cancels before departure
  bullet: [['E leave', 'KeyE'], ['MAP', 'KeyM'], ['AIR', 'KeyP']],
  fly: [['ASK', 'KeyE'], ['MAP', 'KeyM'], ['AIR', 'KeyP']],
  // rocket is autopilot to the space station — E hops out when docked/landed
  rocket: [['E hop out', 'KeyE'], ['MAP', 'KeyM'], BIG_MAP],
  // plane throttle ramps while W/S are HELD (unlike a train's notch-per-tap), so
  // these must be hold buttons — a tap would never build speed and you'd never fly.
  flyManual: [
    ['E', 'KeyE'], ['THROTTLE ▲', 'KeyW', true], ['THROTTLE ▼', 'KeyS', true], ['BRAKE', 'Space', true],
    ['🪂', 'KeyJ'], ['MAP', 'KeyM'],
  ],
  flyManualHard: [
    ['E', 'KeyE'], ['THROTTLE ▲', 'KeyW', true], ['THROTTLE ▼', 'KeyS', true], ['BRAKE', 'Space', true],
    ['FLAP', 'KeyF'], ['🪂', 'KeyJ'], ['MAP', 'KeyM'],
  ],
  atv: [['E', 'KeyE'], ['MAP', 'KeyM'], BIG_MAP],
  bus: [['E hop off', 'KeyE'], ['MAP', 'KeyM'], BIG_MAP],
};

export function initTouchUI() {
  if (!isTouchDevice()) return { isTouch: false, setMode() {} };

  const style = document.createElement('style');
  style.textContent = `
    #touch-stick { position: fixed; left: 22px; bottom: 86px; width: 150px; height: 150px;
      border-radius: 50%; background: rgba(14,24,44,0.35); border: 2px solid rgba(255,255,255,0.35);
      z-index: 40; touch-action: none; }
    /* bigger stick while flying the chopper (easier on iPad thumbs) */
    body.touch-heli #touch-stick { width: 180px; height: 180px; left: 18px; bottom: 78px;
      background: rgba(14,40,70,0.5); border-color: rgba(110,200,255,0.55); }
    body.touch-heli #touch-knob { width: 76px; height: 76px; background: rgba(110,200,255,0.9); }
    body.touch-heli #touch-zoom { bottom: 280px; left: 80px; }
    #touch-knob { position: absolute; left: 50%; top: 50%; width: 64px; height: 64px;
      border-radius: 50%; background: rgba(242,193,46,0.85); border: 2px solid #fff;
      transform: translate(-50%, -50%); box-shadow: 0 2px 8px rgba(0,0,0,0.4); }
    #touch-buttons { position: fixed; right: 16px; bottom: 86px; display: flex;
      flex-direction: column-reverse; gap: 10px; z-index: 40; align-items: flex-end; }
    body.touch-heli #touch-buttons { bottom: 72px; right: 14px; gap: 12px; }
    .touch-btn { min-width: 64px; height: 56px; padding: 0 14px; border-radius: 16px;
      background: rgba(14,24,44,0.72); color: #fff; border: 2px solid rgba(255,255,255,0.4);
      font: 700 17px "Segoe UI", Verdana, sans-serif; display: flex; align-items: center;
      justify-content: center; touch-action: none; box-shadow: 0 2px 8px rgba(0,0,0,0.35);
      -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
    .touch-btn.primary { background: rgba(242,193,46,0.92); color: #1d2738;
      min-width: 76px; height: 64px; font-size: 22px; }
    .touch-btn.heli-up { min-width: 110px; height: 78px; font-size: 22px;
      background: rgba(80,200,120,0.92); color: #0a2010; border-color: rgba(255,255,255,0.55); }
    .touch-btn.heli-down { min-width: 110px; height: 78px; font-size: 22px;
      background: rgba(80,140,220,0.92); color: #061018; border-color: rgba(255,255,255,0.55); }
    .touch-btn.heli-land { min-width: 110px; height: 70px; font-size: 20px;
      background: rgba(242,193,46,0.95); color: #1d2738; }
    .touch-btn.held { background: rgba(110,200,255,0.9); color: #102030; }
    .touch-btn.heli-up.held { background: rgba(140,255,170,1); }
    .touch-btn.heli-down.held { background: rgba(140,190,255,1); }
    /* zoom +/- : sits just above the joystick so the left thumb reaches it */
    #touch-zoom { position: fixed; left: 69px; bottom: 248px; z-index: 40;
      display: flex; flex-direction: column; gap: 10px; }
    .zoom-btn { width: 56px; height: 56px; border-radius: 50%; touch-action: none;
      background: rgba(14,24,44,0.6); color: #fff; border: 2px solid rgba(255,255,255,0.4);
      font: 700 30px "Segoe UI", Verdana, sans-serif; display: flex; align-items: center;
      justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.35);
      -webkit-tap-highlight-color: transparent; user-select: none; line-height: 0; }
    .zoom-btn.held { background: rgba(110,200,255,0.9); color: #102030; }
  `;
  document.head.appendChild(style);

  // --- the joystick --------------------------------------------------------
  const stick = document.createElement('div');
  stick.id = 'touch-stick';
  const knob = document.createElement('div');
  knob.id = 'touch-knob';
  stick.appendChild(knob);
  document.body.appendChild(stick);

  const down = new Set();
  const setKey = (code, want) => {
    if (want === down.has(code)) return;
    if (want) down.add(code); else down.delete(code);
    sendKey(code, want);
  };

  let stickId = null;
  let stickR = 52; // outer radius of the knob travel (grows in heli mode)
  // the stick drives WASD on foot; when flying a plane it drives the arrow keys
  // (up = climb, down = dive, left/right = bank & turn). Heli uses wasd:
  // up/down = forward/back, left/right = turn; separate buttons climb/descend.
  let stickMode = 'wasd';
  const STICK_KEYS = {
    wasd: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' },
    arrows: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' },
  };
  const moveKnob = (dx, dy) => {
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const k = STICK_KEYS[stickMode];
    // softer deadzone on heli so small thumb moves still register
    const dead = stickMode === 'wasd' && document.body.classList.contains('touch-heli')
      ? stickR * 0.18 : stickR * 0.3;
    setKey(k.up, dy < -dead);
    setKey(k.down, dy > dead);
    setKey(k.left, dx < -dead);
    setKey(k.right, dx > dead);
  };
  const stickCenter = () => {
    const b = stick.getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2];
  };
  stick.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (stickId === null) stickId = e.changedTouches[0].identifier;
  }, { passive: false });
  const stickMove = (e) => {
    if (stickId === null) return;
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      if (t.identifier !== stickId) continue;
      e.preventDefault();
      const [cx, cy] = stickCenter();
      let dx = t.clientX - cx, dy = t.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > stickR) { dx *= stickR / d; dy *= stickR / d; }
      moveKnob(dx, dy);
      return;
    }
  };
  const stickEnd = (e) => {
    if (stickId === null) return;
    for (let i = 0; i < e.touches.length; i++) if (e.touches[i].identifier === stickId) return;
    stickId = null;
    moveKnob(0, 0);
  };
  window.addEventListener('touchmove', stickMove, { passive: false });
  window.addEventListener('touchend', stickEnd);
  window.addEventListener('touchcancel', stickEnd);

  // --- the buttons ---------------------------------------------------------
  const cluster = document.createElement('div');
  cluster.id = 'touch-buttons';
  document.body.appendChild(cluster);

  function buildButtons(mode) {
    // release anything still held from the old layout
    for (const code of [...down]) setKey(code, false);
    stickMode = (mode === 'flyManual' || mode === 'flyManualHard') ? 'arrows' : 'wasd';
    // heli gets a bigger stick + giant altitude buttons on iPad
    const isHeli = mode === 'heli';
    document.body.classList.toggle('touch-heli', isHeli);
    stickR = isHeli ? 68 : 52;
    cluster.innerHTML = '';
    for (const [label, code, hold, mods] of (LAYOUTS[mode] || LAYOUTS.walk)) {
      const b = document.createElement('div');
      let cls = 'touch-btn';
      if (code === 'KeyE') cls += ' primary';
      if (isHeli && code === 'Space') cls += ' heli-up';
      if (isHeli && code === 'ShiftLeft') cls += ' heli-down';
      if (isHeli && code === 'KeyE') cls += ' heli-land';
      b.className = cls;
      b.textContent = label;
      if (hold === true) {
        // pointer capture so multi-touch (stick + button) doesn't lose hold on iPad.
        // Use ONLY pointer events — adding touchstart too double-fires on modern iOS.
        let held = false;
        const press = (e) => {
          if (held) return;
          e.preventDefault();
          e.stopPropagation();
          try { b.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
          held = true;
          b.classList.add('held');
          setKey(code, true);
        };
        const release = (e) => {
          if (!held) return;
          if (e) { e.preventDefault(); e.stopPropagation(); }
          held = false;
          b.classList.remove('held');
          setKey(code, false);
        };
        b.addEventListener('pointerdown', press);
        b.addEventListener('pointerup', release);
        b.addEventListener('pointercancel', release);
        b.addEventListener('lostpointercapture', release);
      } else if (hold === 'toggle') {
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          const on = !down.has(code);
          setKey(code, on);
          b.classList.toggle('held', on);
        });
      } else {
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          sendKey(code, true, mods);
          // release on next frame so the game sees a clean keydown edge
          requestAnimationFrame(() => sendKey(code, false, mods));
        });
      }
      cluster.appendChild(b);
    }
  }
  buildButtons('walk');

  // --- zoom buttons --------------------------------------------------------
  // Pinch-to-zoom is easy to miss, so give little players obvious ＋ / − keys.
  // They reuse the camera's existing wheel handler (it reads only the scroll
  // DIRECTION), and repeat while held so a long press zooms smoothly.
  const zoom = document.createElement('div');
  zoom.id = 'touch-zoom';
  zoom.innerHTML = '<div class="zoom-btn" data-dir="in">+</div><div class="zoom-btn" data-dir="out">−</div>';
  document.body.appendChild(zoom);
  zoom.querySelectorAll('.zoom-btn').forEach((b) => {
    const dir = b.dataset.dir === 'in' ? -100 : 100;   // in = closer = negative wheel delta
    let timer = null;
    const step = () => window.dispatchEvent(new WheelEvent('wheel', { deltaY: dir }));
    const start = (e) => {
      e.preventDefault();
      if (timer) return;
      // Capture the pointer so we're guaranteed the matching pointerup even if
      // the finger slides off the button.
      try { b.setPointerCapture(e.pointerId); } catch (_) {}
      b.classList.add('held');
      step();
      timer = setInterval(step, 70);
    };
    const stop = () => { b.classList.remove('held'); if (timer) { clearInterval(timer); timer = null; } };
    // pointer events cover both touch (iPad) and mouse (desktop ?touch testing)
    b.addEventListener('pointerdown', start);
    b.addEventListener('pointerup', stop);
    b.addEventListener('pointerleave', stop);
    b.addEventListener('pointercancel', stop);
    b.addEventListener('lostpointercapture', stop);
    // Last resort: if the OS steals the gesture without delivering pointerup to
    // the button (iOS edge-swipe, multitouch promotion), a window-level
    // pointerup still clears the repeat so the camera can't zoom forever.
    window.addEventListener('pointerup', stop);
  });

  return { isTouch: true, setMode: (m) => buildButtons(m) };
}
