// phonemissions.js — 🎯 Missions, an app on the player's phone (phone.js). It shows the mission board (missions.js,
// window.TCNM.missions): the mission you are on (with Stop), the mission menu (timetable run, delivery run, race day,
// taxi shift, photo hunt and the secret agent slot), today's three daily challenges, the goals with the special trains
// they win, and the last missions finished. Repainted every 5 s while open, and at once when something changes.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export function buildMissionsApp({ close } = {}) {
  let off = null, host = null, repaintFn = null;
  const btn = (act, label, color, extra = '') => `<button type="button" data-mb="${act}" ${extra} style="margin-top:8px;padding:9px 12px;border:none;border-radius:11px;background:${color || '#0a84ff'};color:#fff;font:700 14px sans-serif;cursor:pointer;">${label}</button>`;
  const head = (t, sub) => `<div style="margin:16px 12px 6px;font:700 15px -apple-system,'Segoe UI',sans-serif;color:#fff;">${t}${sub ? `<span style="font-weight:500;color:#8e8e93;font-size:12px;"> · ${sub}</span>` : ''}</div>`;
  const card = (inner, color) => `<div style="margin:0 12px 8px;padding:10px 12px;border-radius:14px;background:#2c2c2e;border-left:5px solid ${color || '#0a84ff'};font:500 14px sans-serif;line-height:1.35;">${inner}</div>`;
  const bar = (have, n, color) => `<div style="margin-top:6px;height:7px;border-radius:4px;background:#3a3a3c;overflow:hidden;"><div style="height:100%;width:${Math.min(100, Math.round(100 * have / n))}%;background:${color};"></div></div>`;

  function render(content) {
    const M = window.TCNM && window.TCNM.missions;
    if (!M) { content.innerHTML = '<p class="ph-empty">Missions are still loading…</p>'; return; }
    const A = M.active;
    let h = `<div style="text-align:center;color:#c7c7cc;font:500 13px sans-serif;margin-top:8px;">${M.done} missions done · ${M.earned} 🪙 earned</div>`;

    // the mission you are on
    if (A) {
      const K = M.kinds[A.kind];
      let more = '';
      if (A.kind === 'photo') more = '<br>' + A.spots.map((s) => `${s.got ? '✅' : '⬜'} ${esc(s.name)}`).join('<br>');
      if (A.kind === 'fare') more = `<br>Fare ${A.fares + 1} of ${A.of}: ${A.step === 'pick' ? 'pick up the waving passenger' : 'drop them at the light'}`;
      if (A.kind === 'race') more = `<br>Get in a kart at ${esc(A.place)} and press R for a race.`;
      if (A.kind === 'timetable') more = `<br>Get a train to ${esc(A.to.name)}. Follow the green light.`;
      h += head('▶️ On a mission');
      h += card(`<b>${K.icon} ${esc(A.title)}</b><span style="color:#c7c7cc;font-size:13px;">${more}</span><br>
        ${A.kind === 'race' ? btn('go:' + esc(A.place), '🌀 Go there', '#5e5ce6') + ' ' : ''}${A.kind === 'photo' ? btn('maps', '🗺️ Open Maps', '#5e5ce6') + ' ' : ''}${btn('quit', 'Stop mission', '#ff453a')}`, hex(K.color));
    }

    // the mission menu
    h += head('🎯 Pick a mission', A ? 'finish the one you are on first' : 'one at a time');
    for (const id of ['timetable', 'delivery', 'race', 'fare', 'photo']) {
      const K = M.kinds[id];
      let buttons = '';
      if (!A) {
        if (id === 'race') buttons = M.races.map((r) => btn(`start:race:${r.id}`, `Start at ${esc(r.name)}`, '#ff375f')).join(' ');
        else buttons = btn(`start:${id}`, 'Start', '#30a14e');
      }
      h += card(`<b>${K.icon} ${K.name}</b><br><span style="color:#c7c7cc;font-size:13px;">${esc(K.blurb)}</span>${buttons ? '<br>' + buttons : ''}`, hex(K.color));
    }
    // the secret agent slot
    {
      const K = M.kinds.agent, ag = M.agent;
      let inner = `<b>${K.icon} ${esc(ag && ag.title ? ag.title : K.name)}</b><br><span style="color:#c7c7cc;font-size:13px;">${esc(ag && ag.blurb ? ag.blurb : K.blurb)}</span>`;
      if (!ag) inner += '<br><span style="color:#bf5af2;font:700 13px sans-serif;">Coming soon!</span>';
      else if (!A) {
        const levels = ag.levels && ag.levels.length ? ag.levels : [{ id: 1, name: 'Start' }];
        inner += levels.map((l) => `<div style="margin-top:8px;">${btn(`start:agent:${esc(l.id)}`, esc(l.name), l.open === false ? '#48484a' : '#8e44ad', l.open === false ? 'disabled' : '')}${l.desc ? `<div style="color:#8e8e93;font-size:12px;margin-top:3px;">${esc(l.desc)}</div>` : ''}</div>`).join('');
      }
      h += card(inner, hex(K.color));
    }

    // daily challenges
    const D = M.daily;
    h += head('📅 Today\'s challenges', M.dailyAllPaid ? 'all done! 🌟' : 'all 3 = +50 bonus');
    for (const d of D) {
      h += card(`${d.paid ? '✅' : '⬜'} ${esc(d.text)} <span style="float:right;color:#ffd23b;">+${d.coins}🪙</span>
        <div style="color:#8e8e93;font-size:12px;">${Math.floor(d.have * 10) / 10} / ${d.n}</div>${bar(d.have, d.n, d.paid ? '#30d158' : '#ffd60a')}`, d.paid ? '#30d158' : '#ffd60a');
    }

    // goals and special trains
    h += head('🏅 Goals', 'coins and special trains');
    for (const g of M.goals) {
      const have = M.counts[g.id] || 0, paid = M.tiersPaid[g.id] || 0;
      const next = g.tiers[paid];
      const trainTier = g.tiers.find((t) => t[2]);
      const trainName = trainTier ? M.trains[trainTier[2]] : '';
      const trainWon = trainTier && paid > g.tiers.indexOf(trainTier);
      let line = next ? `${Math.floor(have * 10) / 10} / ${next[0]} → +${next[1]}🪙${next[2] ? ` + 🚂 ${esc(M.trains[next[2]])}` : ''}` : 'All tiers done! 🏆';
      h += card(`<b>${g.icon} ${esc(g.name)}</b> <span style="float:right;">${'🥉🥈🥇'.slice(0, paid * 2) || ''}</span>
        <div style="color:#c7c7cc;font-size:13px;">${line}</div>${next ? bar(have, next[0], '#0a84ff') : ''}
        ${trainName ? `<div style="font-size:12px;margin-top:4px;color:${trainWon ? '#30d158' : '#8e8e93'};">${trainWon ? '✅ Won' : '🔒 Special train'}: ${esc(trainName)}</div>` : ''}`, next ? '#0a84ff' : '#30d158');
    }

    if (M.history.length) {
      h += head('🕘 Finished lately');
      h += card(M.history.slice(0, 6).map((x) => `${M.kinds[x.kind] ? M.kinds[x.kind].icon : '🎯'} ${esc(x.title)} <span style="float:right;color:#ffd23b;">+${x.coins}🪙</span>`).join('<br>'), '#636366');
    }
    h += '<div style="height:14px"></div>';
    content.innerHTML = h;
    content.querySelectorAll('[data-mb]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const a = b.getAttribute('data-mb');
      if (a === 'quit') M.quit();
      else if (a === 'maps') { if (window.__tcnm_openApp) window.__tcnm_openApp('maps'); return; }
      else if (a.startsWith('go:')) { M.teleport(a.slice(3)); if (close) close(); return; }
      else if (a.startsWith('start:')) {
        const [, kind, opt] = a.split(':');
        const ok = M.start(kind, kind === 'race' ? { venue: opt } : kind === 'agent' ? { level: isNaN(+opt) ? opt : +opt } : {});
        if (ok && close) { close(); return; }
      }
      render(content);
    }));
  }

  return {
    id: 'missions', name: 'Missions', icon: '🎯', title: '🎯 Missions', live: true,
    bg: 'linear-gradient(160deg,#ff375f,#a3122f)',
    paint(content, repaint) {
      host = content; repaintFn = repaint;
      const M = window.TCNM && window.TCNM.missions;
      if (M && !off) off = M.onChange(() => { if (host && host.isConnected) render(host); });
      render(content);
    },
    close() { host = null; },
  };
}
