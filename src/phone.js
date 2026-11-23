// phone.js — enhanced flight booking: multi-flight, countdown widget, search/filters, plane times, book-ahead.
// Booking no longer auto-teleports; player travels normally. Flights can be missed.
import { toast } from './hud.js';

let open = false;
let root = null;
let picked = null;
let tab = 'departures'; // departures | search | myflights | planetimes
let searchFrom = '';
let searchTo = '';
let filterLeaveFromHere = true;
let filterArriveHere = true;

const MAX_BOOKED = 3;
if (!window.__tcnm_bookedFlights) window.__tcnm_bookedFlights = [];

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

// Approximate real-time minutes until departure based on current state + simple estimates.
// Gate-parked jets with waitT Infinity are treated as "boarding soon" (~5-15 min).
// Future/scheduled ones get synthetic ETAs.
function minutesUntil(row) {
  if (row.estMinutes != null) return Math.max(0, Math.round(row.estMinutes));
  // parked boarding: estimate 8-12 real minutes
  if (row.status === 'NOW BOARDING') return 10 + Math.floor(Math.random() * 5);
  return 45; // default for ahead bookings
}

function getAllFlights() {
  const T = window.TCNM;
  const rows = [];
  // current parked/boarding from airliners
  if (T && T.airliners) {
    for (const f of T.airliners) {
      if (f.phase !== 'park') continue;
      if (f.role !== 'gate' && f.role !== 'ny_to') continue;
      const row = {
        fromId: f.atId,
        toId: f.toId,
        gateIdx: f.gateIdx || 0,
        gate: (f.gateIdx || 0) + 1,
        from: cityOf(f.atId),
        to: cityOf(f.toId),
        no: flightNo(f.atId, f.toId, f.gateIdx),
        name: (f.plane && f.plane.userData && f.plane.userData.planeName) || 'Airliner',
        status: f.waitT === Infinity ? 'NOW BOARDING' : 'DEPARTING SOON',
        estMinutes: f.waitT === Infinity ? 10 : Math.max(1, Math.round(f.waitT / 60)),
        real: true,
      };
      rows.push(row);
    }
  }
  // synthetic future flights for book-ahead (up to ~60 real minutes)
  const hubs = ((T && T.PUBLIC_AIRPORTS) || []).map(h => h.id);
  if (hubs.length > 1) {
    for (let i = 0; i < 8; i++) {
      const fromId = hubs[i % hubs.length];
      const toId = hubs[(i + 1) % hubs.length];
      if (fromId === toId) continue;
      const gate = (i % 6) + 1;
      const mins = 15 + (i * 7) % 50; // 15-65 min ahead
      rows.push({
        fromId,
        toId,
        gateIdx: gate - 1,
        gate,
        from: cityOf(fromId),
        to: cityOf(toId),
        no: flightNo(fromId, toId, gate - 1) + 'S',
        name: 'Scheduled Service',
        status: 'SCHEDULED',
        estMinutes: mins,
        real: false,
      });
    }
  }
  return rows;
}

function bookFlight(row) {
  const booked = window.__tcnm_bookedFlights;
  if (booked.length >= MAX_BOOKED) {
    toast(`You already have ${MAX_BOOKED} flights booked. Cancel one first.`, 4000);
    return;
  }
  if (booked.some(b => b.no === row.no && b.fromId === row.fromId && b.gate === row.gate)) {
    toast('You already booked that flight.', 3000);
    return;
  }
  const entry = { ...row, bookedAt: Date.now(), leaveBy: Date.now() + minutesUntil(row) * 60000 };
  booked.push(entry);
  toast(`✈ ${row.no} booked ${row.from} → ${row.to}. Gate ${row.gate}. You can miss it if you are late.`, 7000);
  paint();
}

function cancelFlight(idx) {
  window.__tcnm_bookedFlights.splice(idx, 1);
  toast('Flight cancelled.', 2500);
  paint();
}

function paintWidget() {
  const widget = root && root.querySelector('#phone-widget');
  if (!widget) return;
  const booked = window.__tcnm_bookedFlights || [];
  if (!booked.length) {
    widget.innerHTML = '<div style="padding:8px 12px;background:#1c1c1e;color:#aaa;font-size:13px;border-top:1px solid #333;">No upcoming flights</div>';
    return;
  }
  // next flight by leaveBy
  const next = booked.slice().sort((a, b) => a.leaveBy - b.leaveBy)[0];
  const mins = Math.max(0, Math.round((next.leaveBy - Date.now()) / 60000));
  const label = mins === 0 ? 'Departing now' : `leaves in ${mins} real min`;
  widget.innerHTML = `<div style="padding:10px 12px;background:#0a2a1a;color:#7fe39a;font:600 14px sans-serif;border-top:1px solid #1a5;display:flex;justify-content:space-between;align-items:center;">
    <span>✈ ${next.no} ${next.from}→${next.to} ${label}</span>
    <span style="font-size:12px;color:#aaa;">${booked.length}/3 booked</span>
  </div>`;
}

function paint() {
  if (!root) return;
  const content = root.querySelector('#phone-content');
  const tabs = root.querySelector('#phone-tabs');
  paintWidget();

  // tab buttons
  tabs.innerHTML = ['departures','search','myflights','planetimes'].map(t => 
    `<button type="button" class="ph-tab${tab===t?' on':''}" data-tab="${t}">${t==='departures'?'Departures':t==='search'?'Search':t==='myflights'?'My Flights':'Plane Times'}</button>`
  ).join('');
  tabs.querySelectorAll('.ph-tab').forEach(btn => {
    btn.addEventListener('click', () => { tab = btn.dataset.tab; paint(); });
  });

  if (tab === 'departures') {
    let rows = getAllFlights().filter(r => r.real);
    if (filterLeaveFromHere) {
      // simple: prefer current hub if known, else show all
    }
    if (!rows.length) {
      content.innerHTML = '<p class="ph-empty">No flights boarding right now. Try Search for scheduled flights.</p>';
      return;
    }
    if (!picked || !rows.some(r => r.no === picked.no)) picked = rows[0];
    content.innerHTML = rows.map(r => {
      const on = picked && picked.no === r.no && picked.fromId === r.fromId;
      return `<button type="button" class="ph-row${on?' on':''}" data-no="${r.no}" data-from="${r.fromId}" data-gate="${r.gate}">
        <b>${r.no}</b> ${r.from} → ${r.to}<br><span>Gate ${r.gate} · ${r.name} · ${r.status} · ~${minutesUntil(r)} min</span>
      </button>`;
    }).join('') + '<button type="button" id="phone-book" style="margin:12px;padding:14px;border:none;border-radius:14px;background:#007aff;color:#fff;font:700 16px sans-serif;width:calc(100% - 24px);">Book this flight</button>';
    content.querySelectorAll('.ph-row').forEach(btn => {
      btn.addEventListener('click', () => {
        picked = rows.find(r => r.no === btn.dataset.no && r.fromId === btn.dataset.from && String(r.gate) === btn.dataset.gate) || null;
        paint();
      });
    });
    const bookBtn = content.querySelector('#phone-book');
    if (bookBtn) bookBtn.addEventListener('click', () => { if (picked) bookFlight(picked); });
  } else if (tab === 'search') {
    content.innerHTML = `
      <div style="padding:12px;">
        <label style="display:block;margin-bottom:8px;">From <input id="s-from" value="${searchFrom}" placeholder="any or city" style="width:100%;padding:8px;border-radius:8px;border:1px solid #444;background:#2c2c2e;color:#fff;"></label>
        <label style="display:block;margin-bottom:8px;">To <input id="s-to" value="${searchTo}" placeholder="any or city" style="width:100%;padding:8px;border-radius:8px;border:1px solid #444;background:#2c2c2e;color:#fff;"></label>
        <label style="display:block;margin:8px 0;"><input type="checkbox" id="filt-leave" ${filterLeaveFromHere?'checked':''}> Only leave from current area</label>
        <label style="display:block;margin:8px 0;"><input type="checkbox" id="filt-arrive" ${filterArriveHere?'checked':''}> Only arrive at selected</label>
        <button type="button" id="do-search" style="width:100%;padding:12px;border:none;border-radius:12px;background:#007aff;color:#fff;font:700 15px;">Search</button>
      </div>
      <div id="search-results" style="padding:0 12px;"></div>`;
    content.querySelector('#do-search').addEventListener('click', () => {
      searchFrom = content.querySelector('#s-from').value.trim().toLowerCase();
      searchTo = content.querySelector('#s-to').value.trim().toLowerCase();
      filterLeaveFromHere = content.querySelector('#filt-leave').checked;
      filterArriveHere = content.querySelector('#filt-arrive').checked;
      const all = getAllFlights();
      let filtered = all.filter(r => {
        if (searchFrom && !r.from.toLowerCase().includes(searchFrom) && !r.fromId.includes(searchFrom)) return false;
        if (searchTo && !r.to.toLowerCase().includes(searchTo) && !r.toId.includes(searchTo)) return false;
        return true;
      });
      const results = content.querySelector('#search-results');
      if (!filtered.length) {
        results.innerHTML = '<p class="ph-empty">No matching flights. Try broader search.</p>';
        return;
      }
      results.innerHTML = filtered.map(r => `
        <button type="button" class="ph-row" data-no="${r.no}" data-from="${r.fromId}" data-gate="${r.gate}">
          <b>${r.no}</b> ${r.from} → ${r.to}<br><span>Gate ${r.gate} · ~${minutesUntil(r)} min · ${r.status}</span>
        </button>`).join('');
      results.querySelectorAll('.ph-row').forEach(btn => {
        btn.addEventListener('click', () => {
          const row = filtered.find(r => r.no === btn.dataset.no && r.fromId === btn.dataset.from);
          if (row) bookFlight(row);
        });
      });
    });
  } else if (tab === 'myflights') {
    const booked = window.__tcnm_bookedFlights || [];
    if (!booked.length) {
      content.innerHTML = '<p class="ph-empty">No flights booked. Use Departures or Search.</p>';
      return;
    }
    content.innerHTML = booked.map((b, i) => {
      const mins = Math.max(0, Math.round((b.leaveBy - Date.now()) / 60000));
      return `<div class="ph-row" style="display:flex;justify-content:space-between;align-items:center;">
        <div><b>${b.no}</b> ${b.from} → ${b.to}<br><span>Gate ${b.gate} · leaves in ${mins} real min</span></div>
        <button type="button" data-idx="${i}" class="ph-cancel" style="background:#c0392b;color:#fff;border:none;border-radius:8px;padding:6px 10px;">Cancel</button>
      </div>`;
    }).join('');
    content.querySelectorAll('.ph-cancel').forEach(btn => {
      btn.addEventListener('click', () => cancelFlight(parseInt(btn.dataset.idx, 10)));
    });
  } else if (tab === 'planetimes') {
    const booked = window.__tcnm_bookedFlights || [];
    content.innerHTML = `<div style="padding:12px;">
      <h3 style="margin:0 0 12px;">Plane Times — Time until you need to be at the gate</h3>
      ${booked.length ? booked.map(b => {
        const mins = Math.max(0, Math.round((b.leaveBy - Date.now()) / 60000));
        return `<div style="margin-bottom:12px;padding:10px;background:#1a1a1c;border-radius:10px;">
          <b>${b.no}</b> ${b.from} → ${b.to}<br>
          Arrive at Gate ${b.gate} in ~${mins} real minutes<br>
          <span style="color:#aaa;font-size:13px;">Status: ${mins < 5 ? 'Final call — you can still miss it' : 'On time'}</span>
        </div>`;
      }).join('') : '<p class="ph-empty">Book flights to see gate arrival times here.</p>'}
      <p style="color:#888;font-size:12px;margin-top:16px;">Times are real-world minutes. Some delays may occur due to live traffic.</p>
    </div>`;
  }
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
    <div style="width:min(440px,94vw);height:min(680px,90vh);background:#1c1c1e;border-radius:28px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 12px 40px #000;">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;background:#000;">
        <b>Flights</b>
        <button type="button" id="phone-close" style="background:#333;color:#fff;border:none;border-radius:12px;padding:6px 10px;">Close</button>
      </div>
      <div id="phone-tabs" style="display:flex;background:#111;border-bottom:1px solid #333;"></div>
      <div id="phone-content" style="flex:1;overflow:auto;"></div>
      <div id="phone-widget"></div>
    </div>`;
  document.body.appendChild(root);
  const style = document.createElement('style');
  style.textContent = `
    #phone-tabs .ph-tab{flex:1;padding:10px 4px;background:transparent;border:none;color:#aaa;font:600 12px sans-serif;cursor:pointer;}
    #phone-tabs .ph-tab.on{color:#007aff;border-bottom:2px solid #007aff;}
    #phone-content .ph-row{display:block;width:100%;text-align:left;margin:0 0 8px;padding:12px;border-radius:14px;border:2px solid #333;background:#2c2c2e;color:#fff;font:600 15px sans-serif;cursor:pointer;}
    #phone-content .ph-row.on{border-color:#007aff;background:#123;}
    #phone-content .ph-row span{font-weight:500;color:#c7c7cc;font-size:13px;}
    #phone-content .ph-empty{color:#c7c7cc;line-height:1.4;padding:12px;}
  `;
  document.head.appendChild(style);
  root.querySelector('#phone-close').addEventListener('click', closePhone);
  root.addEventListener('click', (e) => { if (e.target === root) closePhone(); });

  // refresh widget every 15s while open
  setInterval(() => { if (open) paintWidget(); }, 15000);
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
  return (window.__tcnm_bookedFlights || []).length > 0;
}
export function getTicket() {
  const b = window.__tcnm_bookedFlights || [];
  return b.length ? b[0] : null;
}
export function clearTicket() {
  window.__tcnm_bookedFlights = [];
}
export function presentTicket() {
  const t = getTicket();
  if (!t) { toast('Book a flight on your phone first.', 4000); return false; }
  toast(`${t.no} is booked. Gate ${t.gate} to ${t.to}. You may miss it if late.`, 5000);
  return true;
}
