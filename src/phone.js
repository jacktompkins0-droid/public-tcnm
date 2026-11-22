// phone.js — book a real gate flight. Tap the Phone button.
// K stays the Birthday Train. Booking takes you to that airport's door.
import { toast } from './hud.js';

let open = false;
let root = null;
let picked = null;

function cityOf(id) {
  const T = window.TCNM;
  if (id === 'ny') return 'NEW YORK';
  const hub = T && T.bigAirportsFx && T.bigAirportsFx.byId[id];
  return hub ? hub.city : 'the airport';
}

function flightNo(fromId, toId, gateIdx) {
  const ids = ((window.TCNM && window.TCNM.PUBLIC_AIRPORTS) || []).map((h) => h.id);
  const a = Math.max(0, ids.indexOf(fromId));
  const b = Math.max(0, ids.indexOf(toId));
  return 'TC' + (101 + a * 40 + b * 7 + (gateIdx || 0));
}

function departures() {
  const T = window.TCNM;
  if (!T || !T.airliners) return [];
  const rows = [];
  for (const f of T.airliners) {
    if (f.phase !== 'park' || f.waitT !== Infinity) continue;
    if (f.role !== 'gate' && f.role !== 'ny_to') continue;
    rows.push({
      fromId: f.atId,
      toId: f.toId,
      gateIdx: f.gateIdx || 0,
      gate: (f.gateIdx || 0) + 1,
      from: cityOf(f.atId),
      to: cityOf(f.toId),
      no: flightNo(f.atId, f.toId, f.gateIdx),
      name: (f.plane && f.plane.userData && f.plane.userData.planeName) || 'Airliner',
    });
  }
  rows.sort((a, b) => a.from.localeCompare(b.from) || a.gate - b.gate);
  return rows;
}

function goTo(row) {
  const T = window.TCNM;
  const info = T && T.bigAirportsFx && T.bigAirportsFx.byId[row.fromId];
  if (!T || !T.player || !info) {
    toast('That airport is not ready yet. Try again in a moment.', 4000);
    return;
  }
  const spot = info.terminalFront || info.crew;
  T.player.spawn(spot.x, spot.z);
  T.player.vel && T.player.vel.set(0, 0, 0);
  window.__tcnm_ticket = row;
  closePhone();
  toast(`✈ ${row.no} booked, ${row.from} to ${row.to}. You are at the terminal. Hand in a suitcase at BAG DROP, walk through SECURITY, then press E at Gate ${row.gate}.`, 9000);
}

function paint() {
  if (!root) return;
  const list = root.querySelector('#phone-flights');
  const rows = departures();
  if (!rows.length) {
    list.innerHTML = '<p class="ph-empty">No flights are boarding right now. Stand at a big airport and open the phone again.</p>';
    return;
  }
  if (!picked || !rows.some((r) => r.no === picked.no && r.gate === picked.gate)) picked = rows[0];
  list.innerHTML = rows.map((r) => {
    const on = picked && picked.no === r.no && picked.fromId === r.fromId && picked.gate === r.gate;
    return `<button type="button" class="ph-row${on ? ' on' : ''}" data-no="${r.no}" data-from="${r.fromId}" data-gate="${r.gate}">
      <b>${r.no}</b> ${r.from} → ${r.to}<br><span>Gate ${r.gate} · ${r.name} · NOW BOARDING</span>
    </button>`;
  }).join('');
  list.querySelectorAll('.ph-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      picked = rows.find((r) => r.no === btn.dataset.no && r.fromId === btn.dataset.from && String(r.gate) === btn.dataset.gate) || null;
      paint();
    });
  });
}

function closePhone() {
  open = false;
  if (root) root.style.display = 'none';
}

function togglePhone() {
  open = !open;
  if (!root) return;
  root.style.display = open ? 'flex' : 'none';
  if (open) paint();
}

function ensurePhone() {
  if (document.getElementById('phone-open-btn')) return;
  const btn = document.createElement('button');
  btn.id = 'phone-open-btn';
  btn.type = 'button';
  btn.textContent = '📱 Phone';
  btn.style.cssText = 'position:fixed;bottom:88px;right:16px;z-index:10000;padding:12px 16px;border-radius:24px;background:#007aff;color:#fff;font:700 16px sans-serif;border:none;box-shadow:0 4px 16px rgba(0,0,0,.5);cursor:pointer;';
  btn.addEventListener('click', (e) => { e.stopPropagation(); togglePhone(); });
  document.body.appendChild(btn);

  root = document.createElement('div');
  root.id = 'phone-overlay';
  root.style.cssText = 'display:none;position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,.55);align-items:center;justify-content:center;font-family:sans-serif;color:#fff;';
  root.innerHTML = `
    <div style="width:min(420px,92vw);height:min(640px,86vh);background:#1c1c1e;border-radius:28px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 12px 40px #000;">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;background:#000;">
        <b>Book a flight</b>
        <button type="button" id="phone-close" style="background:#333;color:#fff;border:none;border-radius:12px;padding:6px 10px;">Close</button>
      </div>
      <div id="phone-flights" style="flex:1;overflow:auto;padding:12px;"></div>
      <button type="button" id="phone-book" style="margin:12px;padding:14px;border:none;border-radius:14px;background:#007aff;color:#fff;font:700 16px sans-serif;">Book this flight</button>
    </div>`;
  document.body.appendChild(root);
  const style = document.createElement('style');
  style.textContent = '#phone-flights .ph-row{display:block;width:100%;text-align:left;margin:0 0 8px;padding:12px;border-radius:14px;border:2px solid #333;background:#2c2c2e;color:#fff;font:600 15px sans-serif;cursor:pointer}#phone-flights .ph-row.on{border-color:#007aff;background:#123}#phone-flights .ph-row span{font-weight:500;color:#c7c7cc;font-size:13px}#phone-flights .ph-empty{color:#c7c7cc;line-height:1.4}';
  document.head.appendChild(style);
  root.querySelector('#phone-close').addEventListener('click', closePhone);
  root.querySelector('#phone-book').addEventListener('click', () => { if (picked) goTo(picked); });
  root.addEventListener('click', (e) => { if (e.target === root) closePhone(); });
}

export function initPhone() {
  ensurePhone();
  window.__tcnm_togglePhone = togglePhone;
  window.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.code === 'Escape') { closePhone(); e.stopPropagation(); e.preventDefault(); }
  }, true);
}

export function hasBookedTicket() {
  return !!window.__tcnm_ticket;
}
export function getTicket() { return window.__tcnm_ticket || null; }
export function clearTicket() { window.__tcnm_ticket = null; }
export function presentTicket() {
  const t = getTicket();
  if (!t) { toast('Book a flight on your phone first.', 4000); return false; }
  toast(`${t.no} is booked. Gate ${t.gate} to ${t.to}. Go through SECURITY, then press E.`, 5000);
  return true;
}
