// racescreen.js — the live TX Speedway race on any flat screen drawn in 2D: the 📺 Race TV app on the phone, the aeroplane
// seat-back screen (inflightshows.js, the "LIVE: TX Speedway Race TV" show), the hotel room TV and the lounge screen at the Four
// Seasons, and the dining room screens at the Rosso Racing Lounge (the owner's ask, 9 Dec 2026: "watch the race from my
// phone in game", "airplane screens", "TVs in hotel rooms or the restaurant TVs").
//
// The picture is racefeed.js's one TV camera (the same BATTLE CAM / ONBOARD / TRACKSIDE as the grandstands), read back
// from its render target once per drawn frame and shared by every screen. On top: a TV tower (lap, top five), a flag
// banner (SAFETY CAR, VSC, RED FLAG) and the caption. Far from TX Speedway (on an aeroplane, say) the circuit's land is not
// loaded, so the screen shows LIVE TIMING instead: the track map with every car and the Safety Car as dots, from the
// same race. With no race on track it shows the race feed's card (the next race).
//
//   createRaceScreens({ feed, renderer, getRace, near })
//     paint(g, W, H, opts)   draw the screen into a 2D canvas (opts.title: the channel name in the corner)
//     want()                 call every frame a screen showing it is in view (keeps the feed drawing)
//     live()                 a race is on track
//     video()                the camera picture can be shown here (near TX Speedway) rather than the timing map
//     phoneApp               the 📺 Race TV phone app (registered by main.js with registerPhoneApp)
//     update(dt)             main.js, every frame: keeps the phone app's screen moving while it is open
const W0 = 512, H0 = 288, FPS = 12;

const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createRaceScreens({ feed, renderer, getRace, near = () => true }) {
  // the feed's picture, copied out of its render target (once per drawn frame, for every screen)
  const buf = new Uint8Array(W0 * H0 * 4);
  const vc = document.createElement('canvas'); vc.width = W0; vc.height = H0;
  const vg = vc.getContext('2d'), img = vg.createImageData(W0, H0);
  let readFrame = -1, haveVideo = false;
  function grab() {
    if (!feed.target || !feed.frames) return false;
    if (feed.frames === readFrame) return haveVideo;
    readFrame = feed.frames;
    try { renderer.readRenderTargetPixels(feed.target, 0, 0, W0, H0, buf); } catch (e) { haveVideo = false; return false; }
    // (the render target's rows run bottom to top: turn it the right way up as it is copied)
    const row = W0 * 4;
    for (let y = 0; y < H0; y++) img.data.set(buf.subarray((H0 - 1 - y) * row, (H0 - y) * row), y * row);
    vg.putImageData(img, 0, 0);
    haveVideo = true;
    return true;
  }

  // the track map, in the race's own track coordinates (worked out once per race object)
  let mapFor = null, mapPts = null, box = null;
  function trackMap(R) {
    if (mapFor === R) return;
    mapFor = R; mapPts = [];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    const at = R.at || null;
    if (!at) { mapPts = null; return; }
    for (let i = 0; i <= 240; i++) { const p = at((i / 240) * R.L, 0); mapPts.push([p.x, p.z]); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    box = { x0, x1, z0, z1 };
  }

  const scr = {
    live: () => feed.live(),
    want: () => feed.want(),
    video: () => !!near(),
    paint(g, W, H, opts = {}) {
      const R = getRace();
      if (!feed.live() || !R) {                                       // off air: the feed's card (the next race)
        const card = feed.texture && feed.texture.image;
        if (card && card.width) g.drawImage(card, 0, 0, W, H); else { g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H); }
        return 'card';
      }
      feed.want();
      const k = H / H0;
      let mode = 'map';
      if (near() && grab()) { g.drawImage(vc, 0, 0, W, H); mode = 'video'; } else drawMap(g, W, H, R, k);
      drawTower(g, W, H, R, k, mode);
      drawFlag(g, W, H, R, k);
      // the caption strip: what the camera is on (or LIVE TIMING), and the channel in the corner
      const cap = mode === 'video' ? feed.caption().replace(/^📺\s*/, '') : 'LIVE TIMING · the race at TX Speedway';
      g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(0, H - 26 * k, W, 26 * k);
      g.fillStyle = '#fff'; g.font = `600 ${Math.round(14 * k)}px "Segoe UI", sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(cap, 10 * k, H - 13 * k, W - 150 * k);
      g.textAlign = 'right'; g.fillStyle = '#ffd23b'; g.fillText(opts.title || 'TX Speedway RACE TV', W - 10 * k, H - 13 * k);
      g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      return mode;
    },
  };

  function drawMap(g, W, H, R, k) {
    trackMap(R);
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#10141d'); gr.addColorStop(1, '#1a2130'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (!mapPts) return;
    // fit the circuit in the left part of the screen (the tower is on the right)
    const L = 16 * k, T = 34 * k, Wm = W - 150 * k - L * 2, Hm = H - T - 40 * k;
    const sx = Wm / (box.x1 - box.x0), sz = Hm / (box.z1 - box.z0), s = Math.min(sx, sz);
    const ox = L + (Wm - (box.x1 - box.x0) * s) / 2, oz = T + (Hm - (box.z1 - box.z0) * s) / 2;
    const P = (x, z) => [ox + (x - box.x0) * s, oz + (z - box.z0) * s];
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = '#4b5263'; g.lineWidth = 9 * k; g.beginPath();
    mapPts.forEach(([x, z], i) => { const [a, b] = P(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.closePath(); g.stroke();
    g.strokeStyle = '#e7e9ee'; g.lineWidth = 1.6 * k; g.stroke();
    // the start line
    { const [a, b] = P(mapPts[0][0], mapPts[0][1]); g.fillStyle = '#fff'; g.fillRect(a - 3 * k, b - 6 * k, 6 * k, 12 * k); }
    // the cars (the back of the field first, so the leaders sit on top), then the Safety Car
    const list = R.cars.filter((c) => !c.gone && !c.gar && c.state !== 'garage').slice().sort((a, b) => (b.pos || 99) - (a.pos || 99));
    g.font = `700 ${Math.round(10 * k)}px "Segoe UI", sans-serif`; g.textAlign = 'center';
    for (const c of list) {
      const [a, b] = P(c.x, c.z);
      g.fillStyle = hex(c.colors ? c.colors[0] : 0xffffff); g.beginPath(); g.arc(a, b, (c.pos && c.pos <= 3 ? 5.5 : 4.5) * k, 0, 7); g.fill();
      g.strokeStyle = c.out ? '#ff453a' : '#0b0d12'; g.lineWidth = 1.4 * k; g.stroke();
      if (c.pos && c.pos <= 3) { g.fillStyle = '#fff'; g.fillText(c.code, a, b - 8 * k); }
    }
    const sc = R.sc;
    if (sc && (sc.state === 'out' || sc.state === 'in' || sc.state === 'wait')) {
      const [a, b] = P(sc.x, sc.z); g.fillStyle = '#ffb21e'; g.fillRect(a - 6 * k, b - 4 * k, 12 * k, 8 * k);
      g.fillStyle = '#111'; g.font = `800 ${Math.round(7 * k)}px "Segoe UI", sans-serif`; g.fillText('SC', a, b + 2.5 * k);
    }
    g.textAlign = 'left';
  }

  // the TV tower: the lap, then the top five (a stripe of team colour, the code, the gap)
  function drawTower(g, W, H, R, k, mode) {
    const x = W - 140 * k, y = 10 * k, w = 130 * k, rh = 19 * k;
    const ord = (R.order ? R.order() : R.cars).filter((c) => c.pos).slice(0, 5);
    g.fillStyle = 'rgba(11,13,18,0.82)'; g.fillRect(x, y, w, rh * (ord.length + 1) + 6 * k);
    g.fillStyle = '#c8102e'; g.fillRect(x, y, w, rh);
    g.fillStyle = '#fff'; g.font = `800 ${Math.round(12 * k)}px "Segoe UI", sans-serif`; g.textBaseline = 'middle';
    const lapTxt = R.state === 'race' || R.state === 'finish' ? `LAP ${Math.max(1, Math.min(R.laps || 1, (R.lap || 0) + 1))}/${R.laps || '?'}` : R.state === 'grid' || R.state === 'lights' ? 'ON THE GRID' : 'LIVE';
    g.fillText(lapTxt, x + 8 * k, y + rh / 2);
    g.fillStyle = mode === 'video' ? '#ff453a' : '#30d158'; g.beginPath(); g.arc(x + w - 10 * k, y + rh / 2, 4 * k, 0, 7); g.fill();
    ord.forEach((c, i) => {
      const yy = y + rh * (i + 1) + 3 * k + rh / 2;
      g.fillStyle = '#9fb0cc'; g.font = `700 ${Math.round(11 * k)}px "Segoe UI", sans-serif`; g.textAlign = 'right'; g.fillText(String(c.pos), x + 18 * k, yy);
      g.fillStyle = hex(c.colors ? c.colors[0] : 0xffffff); g.fillRect(x + 23 * k, yy - 6 * k, 3 * k, 12 * k);
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `800 ${Math.round(12 * k)}px "Segoe UI", sans-serif`; g.fillText(c.code, x + 30 * k, yy);
      g.fillStyle = '#c7cbd3'; g.textAlign = 'right'; g.font = `${Math.round(11 * k)}px "Segoe UI", sans-serif`;
      g.fillText(c.out ? 'OUT' : c.inPit ? 'PIT' : i === 0 ? 'LEADER' : c.gap != null ? '+' + c.gap.toFixed(1) : '', x + w - 7 * k, yy);
    });
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  }

  // the flag: a banner across the top when the race is neutralised or stopped
  function drawFlag(g, W, H, R, k) {
    const f = R.red ? ['RED FLAG · THE RACE IS STOPPED', '#d70015', '#fff'] : R.flag === 'sc' ? ['🚨 SAFETY CAR', '#ffcc00', '#111'] : R.flag === 'vsc' || R.vsc > 0 ? ['VIRTUAL SAFETY CAR', '#ffcc00', '#111'] : null;
    if (!f) return;
    const w = Math.min(W - 170 * k, 300 * k), x = 10 * k, y = 10 * k;
    g.fillStyle = f[1]; g.fillRect(x, y, w, 24 * k);
    g.fillStyle = f[2]; g.font = `800 ${Math.round(14 * k)}px "Segoe UI", sans-serif`; g.textBaseline = 'middle'; g.fillText(f[0], x + 10 * k, y + 12 * k, w - 20 * k);
    g.textBaseline = 'alphabetic';
  }

  // ---- the phone app: the screen at the top, then the whole order and the latest race messages
  let phoneCv = null, drawT = 0;
  scr.phoneApp = {
    id: 'racetv', name: 'Race TV', icon: '📺', bg: 'linear-gradient(160deg,#c8102e,#1d2230)', title: '📺 TX Speedway Race TV', live: true,
    paint(content) {
      const R = getRace(), on = feed.live() && R;
      const ord = on ? (R.order ? R.order() : R.cars).filter((c) => c.pos) : [];
      const msgs = on ? R.events.slice(-4).reverse() : [];
      content.innerHTML = `<div style="padding:10px 12px 14px">
        <canvas data-race width="${W0}" height="${H0}" style="width:100%;border-radius:12px;display:block;background:#000"></canvas>
        <div style="color:#8e8e93;font-size:11px;margin:6px 2px 8px">${on ? (scr.video() ? 'Live pictures from the TV cameras at TX Speedway.' : 'Live timing: you are too far from TX Speedway for the TV pictures.') : 'Nothing on track right now. The screen comes on when the cars go out.'}</div>
        ${msgs.length ? `<div style="background:#1c1c1e;border-radius:12px;padding:8px 10px;margin-bottom:8px;font-size:13px;line-height:1.35">${msgs.map((m, i) => `<div style="${i ? 'color:#8e8e93;margin-top:4px' : 'font-weight:600'}">${esc(m.text)}</div>`).join('')}</div>` : ''}
        ${ord.length ? `<div style="background:#1c1c1e;border-radius:12px;overflow:hidden">${ord.map((c, i) => `<div style="display:flex;align-items:center;gap:8px;padding:5px 10px;font-size:13px;${i % 2 ? 'background:#232326' : ''}"><span style="width:18px;text-align:right;color:#8e8e93">${c.pos}</span><span style="width:4px;height:14px;border-radius:2px;background:${hex(c.colors ? c.colors[0] : 0xffffff)}"></span><b style="width:40px">${esc(c.code)}</b><span style="flex:1;color:#c7c7cc;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${esc(c.team || '')}</span><span style="color:${c.out ? '#ff453a' : '#e5e5ea'}">${c.out ? 'OUT' : c.inPit ? 'PIT' : i === 0 ? 'LEADER' : c.gap != null ? '+' + c.gap.toFixed(1) : ''}</span></div>`).join('')}</div>` : ''}
      </div>`;
      phoneCv = content.querySelector('[data-race]');
      drawT = 0; scr.update(0);
    },
    close() { phoneCv = null; },
  };
  // the phone screen is drawn here, every frame it is open (the phone itself repaints the list every 5 s)
  scr.update = (dt) => {
    if (!phoneCv) return;
    if (!phoneCv.isConnected || !phoneCv.offsetParent) { if (!phoneCv.isConnected) phoneCv = null; return; }
    if (feed.live()) feed.want();
    if ((drawT -= dt) > 0) return;
    drawT = 1 / FPS;
    scr.paint(phoneCv.getContext('2d'), phoneCv.width, phoneCv.height, { title: 'TX Speedway RACE TV' });
  };
  scr.phoneCanvas = () => phoneCv;                                  // (tests)
  return scr;
}
