// luggage.js — show where a checked suitcase is, and take you to it from the G menu.
function info() {
  const T = window.TCNM;
  if (!T || !T.suitcase) return null;
  const s = T.suitcase;
  if (s.state !== 'checked' && s.state !== 'belt') return null;
  const A = T.bigAirportsFx && T.bigAirportsFx.byId && T.bigAirportsFx.byId[s.hub];
  const where = A ? A.name : 'the airport';
  if (s.flying) return { text: '🧳 Your suitcase is on the plane. It will be on baggage claim when you land.', A, spot: null };
  if (s.state === 'belt') return { text: `🧳 Your suitcase is at ${where}, BAGGAGE CLAIM ${(s.belt || 0) + 1}.`, A, spot: 'claim' };
  return { text: `🧳 Your suitcase is at ${where}, BAG DROP.`, A, spot: 'drop' };
}

function bar() {
  let el = document.getElementById('hud-bag');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'hud-bag';
  el.style.cssText = 'position:fixed;top:86px;left:50%;transform:translateX(-50%);z-index:32;background:rgba(14,24,44,0.88);color:#f2c12e;border:1px solid rgba(242,193,46,0.55);border-radius:12px;padding:4px 14px;font:700 14px "Segoe UI",Verdana,sans-serif;pointer-events:none;display:none;max-width:88vw;text-align:center;';
  document.body.appendChild(el);
  return el;
}

function go() {
  const T = window.TCNM;
  const bag = info();
  const menu = document.getElementById('tp-menu');
  if (menu) menu.style.display = 'none';
  if (!bag || !T) return;
  if (!bag.A || !bag.spot) return;
  const s = T.suitcase;
  let x, z;
  if (bag.spot === 'claim') {
    const L = bag.A.terminal && bag.A.terminal.myBagLocal;
    if (L && bag.A.toWorld) {
      const w = bag.A.toWorld(L.x, L.z);
      x = w[0]; z = w[1];
    } else {
      const c = (bag.A.claims && bag.A.claims[s.belt || 0]) || (bag.A.claims && bag.A.claims[0]);
      x = c ? c.x : bag.A.terminalFront.x;
      z = c ? c.z : bag.A.terminalFront.z;
    }
  } else {
    const b = bag.A.bagdrops && bag.A.bagdrops[0];
    x = b ? b.x : bag.A.terminalFront.x;
    z = b ? b.z : bag.A.terminalFront.z;
  }
  if (T.teleportTo) T.teleportTo(x, z);
}

export function startLuggageTracker() {
  const el = bar();
  function tick() {
    const bag = info();
    if (bag) {
      el.textContent = bag.text;
      el.style.display = 'block';
    } else {
      el.style.display = 'none';
    }
  }
  setInterval(tick, 800);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'g' || e.key === 'G') {
      const bag = info();
      if (bag && bag.A) go();
    }
  });
}
