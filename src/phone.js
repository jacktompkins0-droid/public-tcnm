// phone.js — full-screen phone UI overlay for booking flights (press O to open, F to book)
import { toast } from './hud.js';

let phoneOpen = false;
let hasTicket = false;
let currentTicket = null; // { from, to, gate, airline, time }

const PHONE_HTML = `
<div id="phone-overlay" style="display:none; position:fixed; inset:0; background:#111; z-index:1000; color:#fff; font-family:sans-serif;">
  <div style="max-width:420px; margin:40px auto; background:#1c1c1e; border-radius:36px; height:80vh; overflow:hidden; position:relative; box-shadow:0 0 40px #000;">
    <div style="height:40px; background:#000; display:flex; align-items:center; justify-content:center; font-size:14px;">9:41</div>
    <div id="phone-home" style="padding:20px; display:grid; grid-template-columns:1fr 1fr; gap:16px;">
      <div class="app" data-app="flights" style="background:#007aff; border-radius:18px; aspect-ratio:1; display:flex; align-items:center; justify-content:center; font-size:48px;">✈</div>
      <div class="app" style="background:#34c759; border-radius:18px; aspect-ratio:1; display:flex; align-items:center; justify-content:center; font-size:48px;">📞</div>
      <div class="app" style="background:#ff9500; border-radius:18px; aspect-ratio:1; display:flex; align-items:center; justify-content:center; font-size:48px;">🗺️</div>
      <div class="app" style="background:#ff3b30; border-radius:18px; aspect-ratio:1; display:flex; align-items:center; justify-content:center; font-size:48px;">📷</div>
    </div>
    <div id="phone-flights" style="display:none; padding:20px;">
      <h2>Book Flight</h2>
      <p>Press F to book the next available flight</p>
      <div id="flight-list"></div>
      <button id="book-btn" style="margin-top:20px; padding:12px 24px; background:#007aff; color:#fff; border:none; border-radius:12px;">Book Selected</button>
    </div>
  </div>
</div>
`;

function ensurePhoneButton() {
  if (document.getElementById('phone-open-btn')) return;
  const btn = document.createElement('button');
  btn.id = 'phone-open-btn';
  btn.textContent = '📱 Phone';
  btn.style.cssText = 'position:fixed;bottom:80px;right:16px;z-index:10000;padding:12px 16px;border-radius:24px;background:#007aff;color:#fff;font-size:16px;font-weight:700;border:none;box-shadow:0 4px 16px rgba(0,0,0,0.5);cursor:pointer;';
  btn.addEventListener('click', () => { if (window.__tcnm_togglePhone) window.__tcnm_togglePhone(); });
  btn.addEventListener('touchend', (e) => { e.preventDefault(); if (window.__tcnm_togglePhone) window.__tcnm_togglePhone(); });
  document.body.appendChild(btn);
}
if (document.body) ensurePhoneButton();
else document.addEventListener('DOMContentLoaded', ensurePhoneButton);

export function initPhone() {
  ensurePhoneButton();
  if (document.getElementById('phone-overlay')) return; // already inited
  document.body.insertAdjacentHTML('beforeend', PHONE_HTML);
  const overlay = document.getElementById('phone-overlay');
  if (overlay) {
    overlay.style.zIndex = '9999';
    overlay.style.display = 'none';
  }
  // always-visible open button (works on touch and desktop)
  const btn = document.createElement('button');
  btn.id = 'phone-open-btn';
  btn.textContent = '📱';
  btn.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9000;width:56px;height:56px;border-radius:50%;background:#007aff;color:#fff;font-size:28px;border:none;box-shadow:0 4px 12px rgba(0,0,0,0.4);cursor:pointer;';
  btn.addEventListener('click', () => togglePhone());
  btn.addEventListener('touchend', (e) => { e.preventDefault(); togglePhone(); });
  document.body.appendChild(btn);
  const home = document.getElementById('phone-home');
  const flights = document.getElementById('phone-flights');

  document.querySelectorAll('.app').forEach(app => {
    app.addEventListener('click', () => {
      if (app.dataset.app === 'flights') {
        home.style.display = 'none';
        flights.style.display = 'block';
        // populate flights from current hub list (live-capable)
        const list = document.getElementById('flight-list');
        const flights = getLiveFlights();
        list.innerHTML = flights.map(f => `<p data-flight="${f.id}">${f.from} → ${f.to} · Gate ${f.gate} · ${f.airline} · ${f.time}</p>`).join('');
      }
    });
  });

  document.getElementById('book-btn').addEventListener('click', bookFlight);

  function togglePhone() {
    phoneOpen = !phoneOpen;
    if (overlay) {
      overlay.style.display = phoneOpen ? 'flex' : 'none';
      overlay.style.zIndex = '9999';
    }
    if (phoneOpen && home) {
      home.style.display = 'grid';
      if (flights) flights.style.display = 'none';
    }
  }
  window.__tcnm_togglePhone = togglePhone;

  window.addEventListener('keydown', (e) => {
    const isO = e.code === 'KeyK' || e.key === 'k' || e.key === 'K';
    if (isO && !e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      togglePhone();
    }
    if (phoneOpen && e.code === 'KeyF' && !e.repeat) {
      bookFlight();
    }
    if (!phoneOpen && e.code === 'KeyE' && !e.repeat) {
      // prefer amenity system; this is fallback when near an airport
      if (hasBookedTicket()) {
        presentTicket();
      } else if (hasLoungeAccess()) {
        presentLounge();
      }
    }
    if (phoneOpen && e.code === 'KeyB' && !e.repeat) {
      showLoungeTicket();
    }
  }, true);
}

function presentLounge() {
  if (!hasLoungeAccess()) {
    toast?.('Staff: Lounge access requires 10+ badges, 20+ badges, or a hard-to-get badge. Press B on your phone.', 5000);
    return false;
  }
  const names = { '10': '10-Badge Lounge', '20': '20-Badge Lounge', 'hard': 'Special Badge Lounge' };
  toast?.(`Phone presented. Welcome to the ${names[getLoungeTier()]}. Enjoy your stay.`, 4000);
  return true;
}

function bookFlight() {
  if (hasTicket) {
    toast?.('You already have a ticket. Present it at security.', 3000);
    return;
  }
  const flights = getLiveFlights();
  const chosen = flights[0]; // first available; later pick by click
  hasTicket = true;
  currentTicket = {
    from: chosen.from,
    to: chosen.to,
    gate: chosen.gate,
    airline: chosen.airline,
    time: chosen.time
  };
  toast?.(`✈ Ticket booked! ${chosen.from} → ${chosen.to} · Gate ${chosen.gate} · ${chosen.airline} · ${chosen.time}. Present at security.`, 5000);
}

export function hasBookedTicket() { return hasTicket; }
export function getTicket() { return currentTicket; }
export function clearTicket() { hasTicket = false; currentTicket = null; }

export function presentTicket() {
  if (!hasTicket) {
    toast?.('Staff: You need to book a flight first. Press O to open your phone, then F to book.', 5000);
    return false;
  }
  const t = currentTicket || {};
  toast?.(`Ticket accepted. Boarding ${t.airline || 'flight'} to ${t.to || 'destination'} at Gate ${t.gate || '?'}. Enjoy your flight!`, 5000);
  // mark as boarded and schedule a simple flight teleport to another hub
  window.__tcnm_boarded = { ...t, time: Date.now() };
  clearTicket();
  // simple destination hop to another hub
  setTimeout(() => {
    const hubs = [
      { id: 'hub_austin', x: 3520, z: 700 },
      { id: 'hub_houston', x: 1580, z: 1980 },
      { id: 'hub_sa', x: 1250, z: 1450 },
      { id: 'hub_telluride', x: -4200, z: -3400 },
      { id: 'hub_aspen', x: -1300, z: 1980 },
    ];
    const dest = hubs[Math.floor(Math.random() * hubs.length)];
    window.__tcnm_teleport = { x: dest.x, z: dest.z, y: 20 };
    toast?.('✈ Arrived at destination. Welcome!', 4000);
  }, 2500);
  return true;
}

// --- badge lounges ---
const BADGE_KEY = 'tcnm_badges';

function getBadgeData() {
  try {
    const raw = localStorage.getItem(BADGE_KEY);
    return raw ? JSON.parse(raw) : { earned: {}, stats: {} };
  } catch { return { earned: {}, stats: {} }; }
}

function badgeCount() {
  const data = getBadgeData();
  return Object.keys(data.earned || {}).length;
}

function hasHardBadge() {
  const data = getBadgeData();
  const hard = ['ds-silverton', 'spawn-50', 'waterfall', 'nyc', 'cota'];
  return hard.some(id => data.earned && data.earned[id]);
}

let hasLoungeTicket = false;
let loungeTier = null; // '10', '20', 'hard'

function checkLoungeAccess() {
  const count = badgeCount();
  const hard = hasHardBadge();
  if (count >= 20) { hasLoungeTicket = true; loungeTier = '20'; return '20'; }
  if (count >= 10) { hasLoungeTicket = true; loungeTier = '10'; return '10'; }
  if (hard) { hasLoungeTicket = true; loungeTier = 'hard'; return 'hard'; }
  hasLoungeTicket = false;
  loungeTier = null;
  return null;
}

export function hasLoungeAccess() { return hasLoungeTicket; }
export function getLoungeTier() { return loungeTier; }

function showLoungeTicket() {
  const tier = checkLoungeAccess();
  if (!tier) {
    toast?.('No lounge access. Earn more badges (10+, 20+, or hard ones like Silverton, Yardmaster, etc.).', 5000);
    return;
  }
  const names = { '10': '10-Badge Lounge', '20': '20-Badge Lounge', 'hard': 'Special Badge Lounge' };
  toast?.(`🎟 Lounge ticket ready: ${names[tier]}. Present your phone at the lounge entrance.`, 4000);
}

// extend key handler
const originalHandler = window._phoneKeyHandler;
// we'll re-bind or add to existing


const HUBS = [
  { id: 'hub_austin', city: 'AUSTIN' },
  { id: 'hub_houston', city: 'HOUSTON' },
  { id: 'hub_sa', city: 'SAN ANTONIO' },
  { id: 'hub_telluride', city: 'TELLURIDE' },
  { id: 'hub_aspen', city: 'ASPEN' },
];

let flightId = 1;
function getAvailableFlights() {
  const now = new Date();
  const flights = [];
  for (let i = 0; i < 6; i++) {
    const from = HUBS[Math.floor(Math.random() * HUBS.length)];
    let to = HUBS[Math.floor(Math.random() * HUBS.length)];
    while (to.id === from.id) to = HUBS[Math.floor(Math.random() * HUBS.length)];
    const gate = 1 + Math.floor(Math.random() * 20);
    const airlines = ['SkyAir', 'StarJet', 'Gulf Express', 'Mountain Air', 'Texas Wings'];
    const airline = airlines[Math.floor(Math.random() * airlines.length)];
    const mins = 15 + Math.floor(Math.random() * 120);
    const dep = new Date(now.getTime() + mins * 60000);
    const time = dep.toTimeString().slice(0, 5);
    flights.push({ id: flightId++, from: from.city, to: to.city, gate, airline, time, status: 'On Time' });
  }
  return flights;
}

// expose for live board sync later
window.__tcnm_getFlights = getAvailableFlights;


// shared live flights store (can be updated by the airliner loop)
window.__tcnm_liveFlights = window.__tcnm_liveFlights || [];

export function setLiveFlights(flights) {
  window.__tcnm_liveFlights = flights || [];
}

export function getLiveFlights() {
  if (window.__tcnm_liveFlights && window.__tcnm_liveFlights.length) {
    return window.__tcnm_liveFlights;
  }
  // fallback to generated
  return getAvailableFlights();
}


export function boardTransport(kind, dest) {
  if (kind === 'subway' || kind === 'houstontram' || kind === 'tram') {
    toast?.('Boarding… travel time about 45 seconds.', 3000);
    setTimeout(() => {
      if (dest) window.__tcnm_teleport = dest;
      toast?.('Arrived.', 2500);
    }, 2000);
    return true;
  }
  return false;
}
