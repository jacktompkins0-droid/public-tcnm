// appstore.js — the phone's 📲 App Store: one list of the free apps you can download, each from its own file.
//
// The Rosso Racing app (ferrarilounge.js) was the first and the App Store lived in that file; the Blue Pink Racing app (alpinesuite.js,
// 11 Dec 2026) is the second, so the store is shared now. A new downloadable app is one addStoreApp() call:
//
//   addStoreApp({ id, name, icon, bg, blurb, note, installed() -> bool, install(), open() })
//     id         the phone app's id once installed (registerPhoneApp in its own file)
//     blurb      one line under the name;  note: the small print under the row (optional)
//     installed  whether it is on the phone;  install: put it there (its file registers the phone app and says so)
//     open       open it (after it is installed)
//
// The App Store app itself is registered the first time an app is added, so it shows on the phone as before.
import { registerPhoneApp } from './phone.js';

const APPS = [];
let registered = false;
const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

export function storeApps() { return APPS.slice(); }

export function addStoreApp(app) {
  const i = APPS.findIndex((a) => a.id === app.id);
  if (i >= 0) APPS[i] = app; else APPS.push(app);
  if (registered) return;
  registered = true;
  registerPhoneApp({
    id: 'appstore', name: 'App Store', icon: '📲', bg: 'linear-gradient(160deg,#1a8cff,#0a4fd1)', title: '📲 App Store',
    paint(content, repaint) {
      const rows = APPS.map((a) => {
        const have = !!a.installed();
        return `<div style="display:flex;align-items:center;gap:12px;margin:14px 0 4px;padding:12px;border-radius:14px;background:#2c2c2e;">
          <span style="flex:none;width:56px;height:56px;border-radius:13px;background:${a.bg};display:flex;align-items:center;justify-content:center;font-size:30px;">${a.icon}</span>
          <div style="flex:1;min-width:0;"><b>${esc(a.name)}</b><br><span style="color:#c7c7cc;font-size:13px;">${esc(a.blurb)}</span></div>
          <button type="button" data-get="${esc(a.id)}" style="flex:none;padding:8px 16px;border-radius:16px;border:none;background:${have ? '#3a3a3c' : '#0a84ff'};color:#fff;font:700 14px sans-serif;cursor:pointer;">${have ? 'OPEN' : 'GET'}</button>
        </div>${a.note ? `<p style="color:#8e8e93;font-size:12px;margin:0 4px 6px;">${esc(a.note)}</p>` : ''}`;
      }).join('');
      content.innerHTML = `<div style="padding:14px 16px;"><div style="font:800 22px sans-serif;">Apps</div>${rows}</div>`;
      content.querySelectorAll('[data-get]').forEach((b) => b.addEventListener('click', () => {
        const a = APPS.find((x) => x.id === b.dataset.get); if (!a) return;
        if (!a.installed()) { a.install(); repaint(); } else if (a.open) a.open();
      }));
    },
  });
}
