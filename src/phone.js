// phone.js — full-screen phone UI overlay for booking flights (press P to open, F to book)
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

export function initPhone() {
  document.body.insertAdjacentHTML('beforeend', PHONE_HTML);
  const overlay = document.getElementById('phone-overlay');
  const home = document.getElementById('phone-home');
  const flights = document.getElementById('phone-flights');

  document.querySelectorAll('.app').forEach(app => {
    app.addEventListener('click', () => {
      if (app.dataset.app === 'flights') {
        home.style.display = 'none';
        flights.style.display = 'block';
        // populate sample flights
        const list = document.getElementById('flight-list');
        list.innerHTML = '<p>Austin → Houston · Gate 12 · SkyAir · 14:30</p><p>Houston → Dallas · Gate 7 · StarJet · 15:15</p>';
      }
    });
  });

  document.getElementById('book-btn').addEventListener('click', bookFlight);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' && !e.repeat) {
      phoneOpen = !phoneOpen;
      overlay.style.display = phoneOpen ? 'block' : 'none';
      if (phoneOpen) {
        home.style.display = 'grid';
        flights.style.display = 'none';
      }
    }
    if (phoneOpen && e.code === 'KeyF' && !e.repeat) {
      bookFlight();
    }
    if (!phoneOpen && e.code === 'KeyE' && !e.repeat) {
      // basic ticket present (full proximity check to be wired to amenity system)
      if (hasBookedTicket()) {
        presentTicket();
      } else if (hasLoungeAccess()) {
        presentLounge();
      }
    }
    if (phoneOpen && e.code === 'KeyB' && !e.repeat) {
      showLoungeTicket();
    }
  });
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
  hasTicket = true;
  currentTicket = {
    from: 'Current Airport',
    to: 'Destination',
    gate: 12,
    airline: 'SkyAir',
    time: '14:30'
  };
  toast?.('✈ Ticket booked! Gate 12 · SkyAir. Present at security check-in.', 4000);
  // close phone or stay
}

export function hasBookedTicket() { return hasTicket; }
export function getTicket() { return currentTicket; }
export function clearTicket() { hasTicket = false; currentTicket = null; }

export function presentTicket() {
  if (!hasTicket) {
    toast?.('Staff: You need to book a flight first. Press P to open your phone, then F to book.', 5000);
    return false;
  }
  const t = currentTicket || {};
  toast?.(`Ticket accepted. Boarding ${t.airline || 'flight'} to ${t.to || 'destination'} at Gate ${t.gate || '?'}. Enjoy your flight!`, 5000);
  // mark as boarded and schedule a simple flight teleport to another hub
  window.__tcnm_boarded = { ...t, time: Date.now() };
  clearTicket();
  // simple destination hop (full plane animation later)
  setTimeout(() => {
    toast?.('✈ Arrived at destination. Welcome!', 4000);
    // player position will be set by the main loop if it watches __tcnm_boarded
  }, 3000);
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
