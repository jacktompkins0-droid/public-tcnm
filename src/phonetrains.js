// phonetrains.js — 🚆 Trains, an app on the player's phone (phone.js): train times for the whole game, line by line.
//   Main lines   every train heading for stations (yours from the S board first, then the ones always running), its next
//                four stops, the time and "in 3 min"
//   Durango & Silverton   what the dispatcher has each steam train doing (the D board)
//   Frontier Railroad       the next hour's departures (alaskaops.js forecast) once Alaska has been visited
// The search box keeps only the trains that stop at, or are called, what you type ("silverton", "talkeetna",
// "amtrak"). It refreshes every 5 seconds while open. Data: window.TCNM.trainTimes() in main.js.
// Typing in the search box never drives the game (data-nogamekeys, see hud.js).

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const has = (text, words) => { const t = ' ' + norm(text); return words.every((w) => t.includes(' ' + w)); };
const mins = (sec) => (sec < 45 ? 'now' : sec < 90 ? 'in 1 min' : `in ${Math.round(sec / 60)} min`);

export function buildTrainsApp() {
  let shell = null, q = null, body = null, lastData = null;

  function head(t, sub) {
    return `<div style="margin:14px 12px 6px;font:700 15px -apple-system,'Segoe UI',sans-serif;color:#fff;">${t}${sub ? `<span style="font-weight:500;color:#8e8e93;font-size:12px;"> · ${sub}</span>` : ''}</div>`;
  }
  const card = (inner, color) => `<div style="margin:0 12px 8px;padding:10px 12px;border-radius:14px;background:#2c2c2e;border-left:5px solid ${color || '#0a84ff'};">${inner}</div>`;

  function render() {
    if (!body) return;
    const T = window.TCNM;
    let d = null;
    try { d = T && T.trainTimes ? T.trainTimes() : null; } catch (e) { d = null; }
    lastData = d;
    if (!d) { body.innerHTML = '<p class="ph-empty">Train times are still loading…</p>'; return; }
    const words = norm(q.value).split(' ').filter(Boolean);
    let html = `<div style="text-align:center;color:#c7c7cc;font:500 13px sans-serif;margin-top:4px;">Railway time ${esc(d.clock)}</div>`;
    let shown = 0;

    // main lines
    const main = d.main.filter((t) => !words.length || has(t.name, words) || t.stops.some((s) => has(s.name, words)));
    html += head('🚆 Main lines', `${d.main.length} train${d.main.length === 1 ? '' : 's'} running`);
    if (!d.main.length) html += '<p class="ph-empty" style="margin:0 12px;">No trains are on the way to a station right now. Spawn one at a yellow pad, or press N for the automatic trains.</p>';
    for (const t of main) {
      shown++;
      const stops = t.stops.length
        ? t.stops.map((s) => `<div style="display:flex;justify-content:space-between;gap:8px;font:500 13px sans-serif;color:${words.length && has(s.name, words) ? '#ffd60a' : '#e5e5ea'};padding:2px 0;">
            <span>${esc(s.name)}</span><span style="white-space:nowrap;color:#c7c7cc;">${esc(s.when)} · <b style="color:#30d158;">${esc(s.eta)}</b></span></div>`).join('')
        : '<div style="font:500 13px sans-serif;color:#8e8e93;">No stops ahead on this line.</div>';
      html += card(`<div style="font:700 14px sans-serif;margin-bottom:4px;">${esc(t.name)}${t.mine ? ' <span style="font-weight:600;color:#ffd60a;font-size:12px;">· yours</span>' : ''}</div>${stops}`, t.color);
    }
    if (d.main.length && !main.length) html += '<p class="ph-empty" style="margin:0 12px;">No main-line train stops there in the next few stations.</p>';

    // Durango & Silverton
    if (d.ds) {
      const when = { morning: 'morning', day: 'daytime', evening: 'evening', night: 'night' }[d.ds.phase] || '';
      const rows = d.ds.trains.filter((t) => !words.length || has(t.name, words) || has(t.text, words) || has('durango silverton steam', words));
      html += head('🚂 Durango & Silverton', `${when}, day ${d.ds.day}`);
      if (!rows.length) html += '<p class="ph-empty" style="margin:0 12px;">Nothing there for that search.</p>';
      for (const t of rows) { shown++; html += card(`<div style="font:700 14px sans-serif;">${esc(t.name)}</div><div style="font:500 13px sans-serif;color:#c7c7cc;margin-top:2px;">${esc(t.text)}</div>`, '#f2c12e'); }
    }

    // Alaska
    html += head('🏔 Frontier Railroad', d.alaskaBuilt ? 'next hour' : '');
    if (!d.alaskaBuilt) html += '<p class="ph-empty" style="margin:0 12px;">Visit Alaska once (G, then Frontier Railroad) and its timetable shows here.</p>';
    else {
      const rows = d.alaska.filter((r) => !words.length || has(r.train, words) || has(r.from, words) || has(r.to, words) || has(r.terminus || '', words));
      if (!rows.length) html += `<p class="ph-empty" style="margin:0 12px;">${words.length ? 'No Alaska departures for that search.' : 'No departures in the next hour.'}</p>`;
      for (const r of rows.slice(0, 14)) {
        shown++;
        html += card(`<div style="display:flex;justify-content:space-between;gap:8px;font:700 14px sans-serif;"><span>${esc(r.train)}</span><b style="color:#30d158;white-space:nowrap;">${mins(r.inSec)}</b></div>
          <div style="font:500 13px sans-serif;color:#c7c7cc;margin-top:2px;">${esc(r.from)} → ${esc(r.to)}${r.terminus && r.terminus !== r.to ? ` (to ${esc(r.terminus)})` : ''}</div>`, '#0d5ea8');
      }
    }
    html += '<p style="color:#8e8e93;font-size:12px;margin:10px 14px 14px;line-height:1.4;">Times are railway time and change as the trains run. The S board and the D board in the game show the same.</p>';
    body.innerHTML = html;
    body.dataset.shown = String(shown);
  }

  function makeShell() {
    shell = document.createElement('div');
    shell.innerHTML = `<div style="padding:10px 12px 0;"><input id="tt-q" type="search" data-nogamekeys autocomplete="off" spellcheck="false" maxlength="40" placeholder="🔎 Station or train"
      style="width:100%;box-sizing:border-box;padding:10px 14px;border-radius:12px;border:1px solid #3a3a3c;background:#2c2c2e;color:#fff;font:500 15px -apple-system,'Segoe UI',sans-serif;outline:none;"></div>
      <div id="tt-body"></div>`;
    q = shell.querySelector('#tt-q'); body = shell.querySelector('#tt-body');
    q.addEventListener('input', render);
    q.addEventListener('search', render);
  }

  return {
    id: 'trains', name: 'Trains', icon: '🚆', title: '🚆 Train times', live: true,
    bg: 'linear-gradient(160deg,#30d158,#0a7a35)',
    paint(content) {
      if (!shell) makeShell();
      if (!content.contains(shell)) { content.innerHTML = ''; content.appendChild(shell); }
      render();
    },
    close() { if (q) q.value = ''; if (shell && shell.parentNode) shell.parentNode.removeChild(shell); },
    _test: { data: () => lastData },
  };
}
