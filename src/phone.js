// phone.js — the player's phone. It opens on a home screen of apps:
//   ✈️ Airport    the Flights app below (Departures, Find a flight, My Flights) and 💼 Work (workmode.js)
//    Pay        Phone Pay (applepay.js): your Wallet cards, pay for the cart, the latest payments
//   💼 Work       straight into the Airport app's Work tab
//   🗺️ Maps       a map of the world: search or tap a place and teleport there (phonemaps.js)
//   🚆 Trains     train times: every line's next stops, the Durango & Silverton, Alaska (phonetrains.js)
//   🎵 Music      TCNM Railway's own racing themes and piano pieces, made live with WebAudio (phonemusic.js)
//   🎯 Missions   the mission board: missions, daily challenges, goals and special trains (phonemissions.js, missions.js)
//   📦 Orders     the Four Seasons concierge: order a Paddock Pass or TX Speedway things, delivered to the hotel mail room
// window.__tcnm_openApp('airport' | 'pay' | 'work' | 'orders') opens one from elsewhere.
//
// The Airport app: book a ticket on the airlines' timetable (tickets.js), with connecting
// flights when there is no direct one. Booking never moves you; you travel to the airport yourself
// (the G map's airport stops put you on the curb). Your boarding passes live in My Flights, and you show the
// phone at bag drop, security and the gate.
// The check-in desks in a terminal sell the same tickets: main.js calls window.__tcnm_openFlights({ desk: hubId }),
// which opens this panel as that airport's ticket desk (Departures from there).
import { toast } from './hud.js';
import { APPLE_SVG } from './applepay.js';
import { buildMapsApp } from './phonemaps.js';
import { buildTrainsApp } from './phonetrains.js';
import { buildMusicApp } from './phonemusic.js';
import { buildMissionsApp } from './phonemissions.js';

// apps that live in their own files: { id, name, icon, bg, title, paint(content, repaint), close?(), live? }
// (live: repainted every 5 s while open). Added in initPhone; a new one is one entry there.
const EXTRA = new Map();

let open = false;
let root = null;
let app = 'home';                // home | airport | pay
let tab = 'departures';          // departures | search | myflights
let depFrom = null;              // airport shown on Departures (null = the one you are at)
let depAirline = '';
let sFrom = '', sTo = '', sAirline = '';
let picked = null;
let sPick = null;                 // Find a flight: the picked flight or trip (its legs' ids joined)
let desk = null;                  // the airport whose ticket desk this is (null = your own phone)

const TK = () => window.TCNM && window.TCNM.tickets;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// the airport you are standing in (within ~1.5 km of its middle), or null
function hereId() {
  const T = window.TCNM; if (!T || !T.player) return null;
  const p = T.player.group.getWorldPosition ? T.player.group.getWorldPosition(new T.player.group.position.constructor()) : T.player.group.position;
  let best = null, bd = 1500;
  for (const h of T.PUBLIC_AIRPORTS || []) { const d = Math.hypot(h.x - p.x, h.z - p.z); if (d < bd) { bd = d; best = h.id; } }
  return best;
}
function airportOptions(sel, withAny) {
  const tk = TK();
  return (withAny ? `<option value="">Any airport</option>` : '') + tk.ids.map((id) => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(tk.city(id))}</option>`).join('');
}
function airlineOptions(sel) {
  const T = window.TCNM; const seen = new Map();
  for (const f of (T && T.airliners) || []) { const u = f.plane.userData; if (u.airline && !seen.has(u.airline)) seen.set(u.airline, u.airlineName || u.airline); }
  return `<option value="">Any airline</option>` + [...seen].map(([id, nm]) => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(nm)}</option>`).join('');
}
const sel = 'width:100%;padding:9px;border-radius:9px;border:1px solid #444;background:#2c2c2e;color:#fff;font:500 14px sans-serif;margin-top:4px;';
const big = 'margin:12px;padding:14px;border:none;border-radius:14px;background:#007aff;color:#fff;font:700 16px sans-serif;width:calc(100% - 24px);cursor:pointer;';

function inMin(m) { return TK().mins(m); }
const gold = 'margin:0 12px 12px;padding:14px;border:none;border-radius:14px;background:linear-gradient(135deg,#f5d77a,#c9971c);color:#2a1d00;font:800 16px sans-serif;width:calc(100% - 24px);cursor:pointer;';
// ⬆ Upgrade: pay for First Class through Phone Pay (applepay.js), then do `then` (book it, or upgrade a booked trip)
function payUpgrade(airlineName, what, then) {
  const tk = TK(), AP = window.TCNM && window.TCNM.applePay;
  if (!AP) { toast('Phone Pay is still loading…', 3000); return; }
  AP.charge(`${airlineName || 'TCNM Airways'} First Class`, tk.UPGRADE_PRICE, then, `Upgrade to First Class · ${what}`);
}
// the two buttons under a picked flight (or trip): Book (or Buy at a desk), and Upgrade to First Class
function bookButtons(label) {
  const tk = TK();
  return `<button type="button" id="phone-book" style="${big}">${label}</button>
    <button type="button" id="phone-upgrade" style="${gold}">⬆ Upgrade · First Class +${tk.UPGRADE_PRICE} 🪙</button>
    <p style="color:#8e8e93;font-size:12px;margin:-4px 14px 10px;">First Class: the wide seats at the front of the aeroplane, for ${tk.UPGRADE_PRICE} coins more.</p>`;
}
// wire them up: legs = the flight(s) to book, done() after a booking goes through
function wireBook(content, legs, done) {
  const tk = TK();
  const bb = content.querySelector('#phone-book'), ub = content.querySelector('#phone-upgrade');
  if (bb) bb.addEventListener('click', () => { if (legs() && tk.book(legs())) done(); });
  if (ub) ub.addEventListener('click', () => {
    const L = legs(); if (!L) return;
    const no = tk.whyNot(L); if (no) { toast(no, 5000); return; }
    const arr = Array.isArray(L) ? L : [L];
    payUpgrade(arr[0].airlineName, `${arr.map((r) => r.no).join(' + ')} to ${arr[arr.length - 1].to}`, () => { if (tk.book(L, { first: true })) done(); });
  });
}
function rowHtml(r, on, i) {
  const tk = TK();
  return `<button type="button" class="ph-row${on ? ' on' : ''}" data-i="${i}">
    ${tk.held() ? '' : `<b>${esc(tk.fmt(r.depAbs))}</b> &nbsp;`}<b>${esc(r.no)}</b> ${esc(r.from)} → ${esc(r.to)}<br>
    <span>${esc(r.airlineName)} · gate ${esc(r.gate)} · leaves ${inMin(r.depAbs)} · lands ${esc(tk.fmt(r.arrAbs))}</span></button>`;
}

function paintWidget() {
  const w = root && root.querySelector('#phone-widget'); const tk = TK();
  if (!w || !tk) return;
  const k = tk.next();
  if (!k) { w.innerHTML = '<div style="padding:8px 12px;color:#aaa;font-size:13px;border-top:1px solid #333;">No flights booked</div>'; return; }
  w.innerHTML = `<div style="padding:10px 12px;background:#0a2a1a;color:#7fe39a;font:600 14px sans-serif;border-top:1px solid #1a5;">
    ✈ ${esc(k.no)} ${esc(k.from)} → ${esc(k.to)} · gate ${esc(k.gate)} · ${esc(tk.status(k))}, leaves ${inMin(k.depAbs)}</div>`;
}

function paint() {
  if (!root) return;
  const tk = TK();
  const content = root.querySelector('#phone-content');
  const tabs = root.querySelector('#phone-tabs');
  const title = root.querySelector('#phone-title');
  if (desk) app = 'airport';
  if (title) title.innerHTML = desk && tk ? `🎫 Ticket desk · ${esc(tk.city(desk))}` : app === 'home' ? '📱 Phone' : `<button type="button" id="phone-back" style="background:none;border:none;color:#0a84ff;font:600 15px sans-serif;cursor:pointer;padding:0 6px 0 0;">‹ Apps</button> ${EXTRA.has(app) ? EXTRA.get(app).title : app === 'pay' ? 'Phone Pay' : app === 'orders' ? '📦 Orders' : '✈️ Airport'}`;
  const back = root.querySelector('#phone-back');
  if (back) back.addEventListener('click', () => { app = 'home'; paint(); });
  paintWidget();
  tabs.style.display = app === 'airport' ? 'flex' : 'none';
  content.style.background = '';
  if (app === 'home') { paintHome(content); return; }
  if (EXTRA.has(app)) { EXTRA.get(app).paint(content, paint); return; }
  if (app === 'orders') {                                   // 📦 orders from the Four Seasons concierge, to the hotel mail room (fourseasons.js)
    const FSx = window.TCNM && window.TCNM.fourSeasons;
    if (FSx) FSx.paintPhone(content, paint); else content.innerHTML = '<p class="ph-empty">Orders are still loading…</p>';
    return;
  }
  if (app === 'pay') {
    const AP = window.TCNM && window.TCNM.applePay;
    if (AP) AP.paintApp(content, paint); else content.innerHTML = '<p class="ph-empty">Phone Pay is still loading…</p>';
    return;
  }
  if (!tk) { content.innerHTML = '<p class="ph-empty">Flights are still loading…</p>'; return; }
  tabs.innerHTML = [['departures', 'Departures'], ['search', 'Find a flight'], ['myflights', `My Flights (${tk.list().length})`], ...(desk ? [] : [['work', '💼 Work']])]
    .map(([t, nm]) => `<button type="button" class="ph-tab${tab === t ? ' on' : ''}" data-tab="${t}">${nm}</button>`).join('');
  tabs.querySelectorAll('.ph-tab').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; picked = null; paint(); }));

  if (tab === 'work') {                                    // 💼 work a shift at the airport (workmode.js)
    const W = window.TCNM && window.TCNM.work;
    if (W) W.paintPhone(content, paint); else content.innerHTML = '<p class="ph-empty">Work is still loading…</p>';
  } else if (tab === 'departures') {
    const from = desk || depFrom || hereId() || 'hub_austin';
    const rows = tk.timetable({ fromId: from, airline: depAirline || null });
    content.innerHTML = `<div style="padding:12px 12px 4px;">
        <label>Leaving from<select id="d-from" style="${sel}"${desk ? ' disabled' : ''}>${airportOptions(from, false)}</select></label>
        <label style="display:block;margin-top:8px;">Airline<select id="d-air" style="${sel}">${airlineOptions(depAirline)}</select></label>
        <p style="color:#8e8e93;font-size:12px;margin:8px 0 0;">${desk ? '"Where would you like to fly today?" ' : ''}Flights in the next game hour. Pick one, then ${desk ? 'Buy' : 'Book'}.${desk ? ' For a trip with a change of aeroplane use Find a flight.' : ''}</p></div>
      <div style="padding:8px 12px 0;">${rows.length ? rows.map((r, i) => rowHtml(r, picked && picked.id === r.id, i)).join('') : '<p class="ph-empty">No flights from here in the next hour on that airline.</p>'}</div>
      ${rows.length ? (picked ? bookButtons(`${desk ? 'Buy' : 'Book'} ${esc(picked.no)} to ${esc(picked.to)}`) : `<button type="button" id="phone-book" style="${big}">Pick a flight</button>`) : ''}`;
    content.querySelector('#d-from').addEventListener('change', (e) => { depFrom = e.target.value; picked = null; paint(); });
    content.querySelector('#d-air').addEventListener('change', (e) => { depAirline = e.target.value; picked = null; paint(); });
    content.querySelectorAll('.ph-row').forEach((b) => b.addEventListener('click', () => { picked = rows[+b.dataset.i]; paint(); }));
    wireBook(content, () => picked, () => { picked = null; tab = 'myflights'; paint(); });
  } else if (tab === 'search') {
    if (desk) sFrom = desk;
    if (!sFrom) sFrom = hereId() || 'hub_austin';
    content.innerHTML = `<div style="padding:12px;">
        <label>From<select id="s-from" style="${sel}">${airportOptions(sFrom, false)}</select></label>
        <label style="display:block;margin-top:8px;">To<select id="s-to" style="${sel}"><option value="">Choose…</option>${airportOptions(sTo, false)}</select></label>
        <label style="display:block;margin-top:8px;">Airline<select id="s-air" style="${sel}">${airlineOptions(sAirline)}</select></label>
      </div><div id="s-res" style="padding:0 12px;"></div>`;
    const fill = () => {
      const res = content.querySelector('#s-res');
      if (!sTo) { res.innerHTML = '<p class="ph-empty">Choose where you want to go.</p>'; return; }
      if (sTo === sFrom) { res.innerHTML = '<p class="ph-empty">You are already there!</p>'; return; }
      const direct = tk.timetable({ fromId: sFrom, toId: sTo, airline: sAirline || null });
      let html = '', items = [];
      if (direct.length) {
        html += '<h4 style="margin:4px 0 8px;color:#c7c7cc;">Direct</h4>' + direct.map((r) => { items.push([r]); return rowHtml(r, false, items.length - 1); }).join('');
      } else {
        const cx = tk.connections(sFrom, sTo);
        html += `<p class="ph-empty" style="padding:4px 0 8px;">${tk.hasRoute(sFrom, sTo) ? 'No direct flight on that airline in the next hour.' : `No airline flies ${esc(tk.city(sFrom))} to ${esc(tk.city(sTo))} direct.`} Connecting flights:</p>`;
        html += cx.length ? cx.map((c) => {
          items.push(c.legs);
          const [a, b] = c.legs;
          return `<button type="button" class="ph-row" data-i="${items.length - 1}">
            <b>${esc(tk.fmt(a.depAbs))} → ${esc(tk.fmt(b.arrAbs))}</b> · 1 stop in ${esc(c.viaCity)}<br>
            <span>${esc(a.no)} gate ${esc(a.gate)} to ${esc(a.to)}, lands ${esc(tk.fmt(a.arrAbs))}<br>
            walk to gate ${esc(b.gate)}: ${esc(b.no)} leaves ${esc(tk.fmt(b.depAbs))}</span></button>`;
        }).join('') : '<p class="ph-empty">No connections in the next hour either. Try later.</p>';
      }
      const key = (L) => L.map((r) => r.id).join('+');
      const pk = items.find((L) => key(L) === sPick) || null;
      res.innerHTML = html + (pk ? bookButtons(`${desk ? 'Buy' : 'Book'} ${esc(pk.map((r) => r.no).join(' + '))} to ${esc(pk[pk.length - 1].to)}`) : '<p style="color:#8e8e93;font-size:12px;">Tap a flight, then Book it (or Upgrade to First Class).</p>');
      res.querySelectorAll('.ph-row').forEach((b) => { if (pk && items[+b.dataset.i] === pk) b.classList.add('on'); b.addEventListener('click', () => { sPick = key(items[+b.dataset.i]); fill(); }); });
      wireBook(res, () => pk, () => { sPick = null; tab = 'myflights'; paint(); });
    };
    content.querySelector('#s-from').addEventListener('change', (e) => { sFrom = e.target.value; sPick = null; fill(); });
    content.querySelector('#s-to').addEventListener('change', (e) => { sTo = e.target.value; sPick = null; fill(); });
    content.querySelector('#s-air').addEventListener('change', (e) => { sAirline = e.target.value; sPick = null; fill(); });
    fill();
  } else {
    const list = tk.list();
    content.innerHTML = list.length ? list.map((k, i) => `
      <div style="margin:12px;border-radius:16px;overflow:hidden;background:#f4f4f6;color:#1c1c1e;font-family:sans-serif;">
        <div style="background:${k.cls === 'first' ? 'linear-gradient(135deg,#2b2112,#5a4317)' : '#1f4d7a'};color:#fff;padding:10px 14px;display:flex;justify-content:space-between;font:700 14px sans-serif;">
          <span>${esc(k.airlineName)}</span><span>BOARDING PASS${k.legs > 1 ? ` · leg ${k.leg} of ${k.legs}` : ''}</span></div>
        ${k.cls === 'first' ? `<div style="background:linear-gradient(90deg,#f5d77a,#c9971c);color:#2a1d00;padding:6px 14px;display:flex;justify-content:space-between;font:800 15px sans-serif;letter-spacing:1px;"><span>🥂 FIRST CLASS</span><span>SEAT ${esc(k.seat)}</span></div>` : ''}
        <div style="padding:12px 14px;display:flex;justify-content:space-between;align-items:center;">
          <div><div style="font:800 26px sans-serif;">${esc(k.fromCode)} → ${esc(k.toCode)}</div>
            <div style="font-size:13px;color:#555;">${esc(k.from)} to ${esc(k.to)}</div></div>
          <div style="text-align:right;"><div style="font:800 22px sans-serif;">${esc(k.no)}</div><div style="font-size:13px;color:#555;">${esc(tk.status(k))}</div></div></div>
        <div style="padding:0 14px 12px;display:flex;justify-content:space-between;font-size:13px;">
          <span>Gate <b style="font-size:18px;">${esc(k.gate)}</b></span><span>Boards <b>${esc(tk.fmt(k.depAbs - tk.BOARD_OPEN))}</b></span>
          <span>Leaves <b>${esc(tk.fmt(k.depAbs))}</b></span><span>Lands <b>${esc(tk.fmt(k.arrAbs))}</b></span></div>
        <div style="padding:8px 14px;border-top:2px dashed #ccc;display:flex;justify-content:space-between;align-items:center;">
          <span style="font:400 22px monospace;letter-spacing:-2px;color:#333;">▌▍▋▌▎▍▌▋▍▎▌▋▍▌</span>
          <span>${tk.canUpgrade(k.id) && k.leg === 1 ? `<button type="button" data-i="${i}" class="ph-up" style="background:linear-gradient(135deg,#f5d77a,#c9971c);color:#2a1d00;border:none;border-radius:8px;padding:6px 10px;cursor:pointer;font-weight:800;margin-right:6px;">⬆ Upgrade +${tk.UPGRADE_PRICE} 🪙</button>` : ''}<button type="button" data-i="${i}" class="ph-cancel" style="background:#c0392b;color:#fff;border:none;border-radius:8px;padding:6px 10px;cursor:pointer;">Cancel${k.legs > 1 ? ' trip' : ''}</button></span></div>
      </div>`).join('') + '<p style="color:#8e8e93;font-size:12px;padding:0 14px;">Show this at bag drop, security and the gate. Be at the gate before it leaves: the aeroplane will not wait.</p>'
      : '<p class="ph-empty">No flights booked. Use Departures or Find a flight.</p>';
    content.querySelectorAll('.ph-up').forEach((b) => b.addEventListener('click', () => {
      const k = list[+b.dataset.i]; if (!k) return;
      payUpgrade(k.airlineName, `${k.no} to ${k.to}${k.legs > 1 ? ' (whole trip)' : ''}`, () => { tk.upgrade(k.id); paint(); });
    }));
    content.querySelectorAll('.ph-cancel').forEach((b) => b.addEventListener('click', () => { const k = list[+b.dataset.i]; if (k) tk.cancel(k.id); paint(); }));
  }
}

// the home screen: the apps, a big clear icon each, and your next flight under them
const APPS = [
  { id: 'airport', name: 'Airport', icon: '✈️', bg: 'linear-gradient(160deg,#2f7de1,#0b3d91)' },
  { id: 'pay', name: 'Phone Pay', icon: 'PAY', bg: 'linear-gradient(160deg,#1c1c1e,#000)' },
  { id: 'work', name: 'Work', icon: '💼', bg: 'linear-gradient(160deg,#ff9f0a,#c25e00)' },
  { id: 'orders', name: 'Orders', icon: '📦', bg: 'linear-gradient(160deg,#3a3f4a,#17181b)' },
];
function paintHome(content) {
  const AP = window.TCNM && window.TCNM.applePay;
  const icon = (a) => a.icon === 'PAY'
    ? `<span style="display:inline-flex;align-items:center;gap:1px;font:600 17px -apple-system,'Segoe UI',sans-serif;color:#fff;">${appleSvg(17)}Pay</span>`
    : `<span style="font-size:34px;">${a.icon}</span>`;
  const tk = TK(), T = window.TCNM;
  const clock = tk ? (tk.held() ? '' : tk.fmt(tk.nowAbs())) : '';
  const coins = T && T.applePay ? `<div style="text-align:center;color:#ffd23b;font:600 14px sans-serif;margin-top:6px;">🪙 ${T.applePay.coins} coins</div>` : '';
  content.style.background = 'radial-gradient(120% 80% at 20% 0%,#2a4b8d 0%,#16213e 45%,#0b0f1c 100%)';
  content.innerHTML = `${clock ? `<div style="text-align:center;padding:26px 0 4px;font:200 54px -apple-system,'Segoe UI',sans-serif;letter-spacing:1px;">${esc(clock.replace(/\s?[AP]M$/i, ''))}</div><div style="text-align:center;color:#c7c7cc;font:500 14px sans-serif;">TCNM Railway time</div>` : ''}${coins}
    <div style="padding:22px 18px 8px;display:grid;grid-template-columns:repeat(3,1fr);gap:22px 10px;">
      ${APPS.map((a) => `<button type="button" class="ph-app" data-app="${a.id}">
        <span class="ph-ico" style="background:${a.bg};">${icon(a)}</span><span class="ph-nm">${a.name}</span></button>`).join('')}
    </div>
    <p style="color:#8e8e93;font-size:12px;text-align:center;margin:18px 16px 0;line-height:1.4;">Tap an app. ${AP && AP.log.length ? `Last payment: ${esc(AP.log[0].m)}.` : ''}</p>`;
  content.querySelectorAll('.ph-app').forEach((b) => b.addEventListener('click', () => openApp(b.dataset.app)));
}
const appleSvg = (h) => APPLE_SVG(h, '#fff');
function openApp(id) {
  if (!root) return false;
  desk = null;
  if (id === 'work') { app = 'airport'; tab = 'work'; }
  else if (EXTRA.has(id)) app = id;
  else { app = id === 'pay' ? 'pay' : id === 'orders' ? 'orders' : id === 'airport' ? 'airport' : 'home'; if (app === 'airport' && tab === 'work') tab = 'departures'; }
  picked = null; open = true; root.style.display = 'flex';
  paint();
  return true;
}

function closePhone() { open = false; desk = null; if (root) root.style.display = 'none'; for (const x of EXTRA.values()) if (x.close) x.close(); }
// open the panel on a tab; { desk: hubId } makes it that airport's ticket desk
function openFlights(o = {}) {
  if (!root) return false;
  desk = o.desk || null;
  if (desk) { depFrom = desk; sFrom = desk; }
  app = 'airport'; tab = o.tab || 'departures'; picked = null;
  open = true; root.style.display = 'flex';
  paint();
  return true;
}
function togglePhone() {
  open = !open;
  if (!root) return;
  if (open) { desk = null; app = 'home'; }   // the 📱 button is always your own phone, on its home screen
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
    <div style="width:min(440px,94vw);height:min(720px,92vh);background:#1c1c1e;border-radius:28px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 12px 40px #000;">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;background:#000;">
        <b id="phone-title">📱 Phone</b>
        <button type="button" id="phone-close" style="background:#333;color:#fff;border:none;border-radius:12px;padding:6px 10px;">Close</button>
      </div>
      <div id="phone-tabs" style="display:flex;background:#111;border-bottom:1px solid #333;"></div>
      <div id="phone-content" style="flex:1;overflow:auto;"></div>
      <div id="phone-widget"></div>
    </div>`;
  document.body.appendChild(root);
  const style = document.createElement('style');
  style.textContent = `
    #phone-tabs .ph-tab{flex:1;padding:11px 4px;background:transparent;border:none;color:#aaa;font:600 13px sans-serif;cursor:pointer;}
    #phone-tabs .ph-tab.on{color:#0a84ff;border-bottom:2px solid #0a84ff;}
    #phone-content label{font:600 13px sans-serif;color:#c7c7cc;}
    #phone-content .ph-row{display:block;width:100%;text-align:left;margin:0 0 8px;padding:12px;border-radius:14px;border:2px solid #333;background:#2c2c2e;color:#fff;font:600 15px sans-serif;cursor:pointer;line-height:1.35;}
    #phone-content .ph-row.on{border-color:#0a84ff;background:#123;}
    #phone-content .ph-row span{font-weight:500;color:#c7c7cc;font-size:13px;}
    #phone-content .ph-app{background:none;border:none;color:#fff;display:flex;flex-direction:column;align-items:center;gap:7px;cursor:pointer;font:500 13px sans-serif;}
    #phone-content .ph-ico{width:66px;height:66px;border-radius:16px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px #0008;}
    #phone-content .ph-app:hover .ph-ico{filter:brightness(1.15);}
    #phone-content .ph-empty{color:#c7c7cc;line-height:1.4;padding:12px;}
  `;
  document.head.appendChild(style);
  root.querySelector('#phone-close').addEventListener('click', closePhone);
  root.addEventListener('click', (e) => { if (e.target === root) closePhone(); });
  // keep the countdowns fresh while it is open
  setInterval(() => { if (!open) return; paintWidget(); if ((app === 'airport' && tab === 'myflights') || app === 'orders' || (EXTRA.has(app) && EXTRA.get(app).live)) paint(); }, 5000);
}

export function initPhone() {
  for (const x of [buildMapsApp({ close: () => closePhone(), toast }), buildTrainsApp({ toast }), buildMusicApp(), buildMissionsApp({ close: () => closePhone() })]) { EXTRA.set(x.id, x); APPS.push(x); }
  ensurePhone();
  window.__tcnm_togglePhone = togglePhone;
  window.__tcnm_closePhone = closePhone;
  window.__tcnm_openFlights = openFlights;
  window.__tcnm_openApp = openApp;
  window.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.code === 'Escape') { closePhone(); e.stopPropagation(); e.preventDefault(); }
    else e.stopPropagation();          // typing on the phone does not drive the game
  }, true);
}

// (older callers)
export function hasBookedTicket() { return (window.__tcnm_bookedFlights || []).length > 0; }
export function getTicket() { const tk = TK(); return tk ? tk.next() : null; }
export function clearTicket() { const tk = TK(); if (tk) for (const k of tk.list().slice()) tk.cancel(k.id); }
export function presentTicket() {
  const k = getTicket();
  if (!k) { toast('Book a flight on your phone first.', 4000); return false; }
  toast(`🎫 ${k.no} to ${k.to}, gate ${k.gate}${k.cls === 'first' ? `, First Class seat ${k.seat}` : ''}.`, 5000);
  return true;
}

// another file's app (same shape as EXTRA's entries): call any time, before or after initPhone
export function registerPhoneApp(x) {
  if (!x || EXTRA.has(x.id)) return;
  EXTRA.set(x.id, x); APPS.push(x);
}
