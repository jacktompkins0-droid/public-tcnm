// inflightshows.js — the four short shows the Snack & Show attendant can put on your seat-back screen. Each one is
// drawn live on a canvas (no video files): a little animated scene with real facts on captions, about 48 seconds
// long. The screen sits low in the middle of the view like the one on the seat in front; Esc or ✕ stops it.
//
//   SHOWS               [{ id, name, icon, blurb }]
//   playShow(show)      put it on the screen (stops any other)
//   stopShow()
//   setLiveShow(fn)     the painter for the live race show (main.js: racescreen.js)
//
// All family-friendly. Facts checked Dec 2026.

export const SHOWS = [
  { id: 'trains', name: 'Trains of the World', icon: '🚂', blurb: 'Steam, speed and mountain railways' },
  { id: 'fly', name: 'How Planes Fly', icon: '✈️', blurb: 'Lift, engines and life at 35,000 ft' },
  { id: 'pit', name: 'Pit Stop!', icon: '🏎️', blurb: 'Four new tyres in two seconds' },
  { id: 'sky', name: 'Night Sky', icon: '🌙', blurb: 'The Moon, the stars and the planets' },
  // the race at TX Speedway, live (racescreen.js draws it: the timing map up here, or the next race when nothing is on track)
  { id: 'f1live', name: 'LIVE: TX Speedway Race TV', icon: '🏁', blurb: 'The race at the Texas Speedway, live', live: true },
];
// main.js gives the live show its painter: (g, W, H) => draws one frame of the race screen
let liveDraw = null;
export function setLiveShow(fn) { liveDraw = fn; }

const FACTS = {
  trains: [
    'The Durango & Silverton has carried passengers behind steam engines since 1882.',
    'Japan\'s first Shinkansen bullet train started running in 1964.',
    'A Western Railroad "Big Boy" and its tender are about 40 metres long.',
    'Standard gauge track is 1,435 mm between the rails, all over the world.',
    'The Swiss Gotthard Base Tunnel is 57 km long, the longest railway tunnel on Earth.',
    'Thanks for travelling with us. Next stop: snacks!',
  ],
  fly: [
    'A wing is curved so air goes faster over the top. That makes lift.',
    'Airliners usually cruise at about 35,000 feet, that is over 10 km up.',
    'At cruise a jet goes about 900 km/h, faster than any train.',
    'A Boeing 747 is made of about six million parts.',
    'The air outside is about −50 °C up here. Cosy in the cabin though!',
    'The pilots and crew wish you a smooth flight.',
  ],
  pit: [
    'In a pit stop about 20 crew change all four tyres at once.',
    'Each wheel has one nut, spun off and on by a wheel gun.',
    'The fastest stop ever was 1.80 seconds, by Papaya Racing in 2023.',
    'The car is lifted by a front jack and a rear jack.',
    'A light turns green when all four wheels are on. GO GO GO!',
    'Lights out and away we go!',
  ],
  sky: [
    'The Moon is about 384,000 km away. Light from it takes just over a second to reach us.',
    'The Sun is a star. It is so big a million Earths would fit inside.',
    'Venus is the brightest planet in the night sky.',
    'Orion is easy to find: look for three stars in a row, his belt.',
    'From an aeroplane window at night you can see far more stars than in a city.',
    'Good night, and sweet dreams.',
  ],
};
const LEN = 48;          // seconds a show lasts

let el = null, raf = 0, keys = null;

export function stopShow() {
  if (raf) cancelAnimationFrame(raf); raf = 0;
  if (keys) window.removeEventListener('keydown', keys, true); keys = null;
  if (el) { el.remove(); el = null; }
}

export function playShow(show) {
  stopShow();
  el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;bottom:7vh;transform:translateX(-50%);z-index:10002;width:min(560px,92vw);background:#0b0b0d;border-radius:14px;padding:10px 10px 8px;box-shadow:0 10px 40px #000c;border:3px solid #2a2a2e;font-family:-apple-system,"Segoe UI",sans-serif;color:#fff';
  el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin:0 2px 6px;font:600 13px inherit"><span>${show.icon} ${show.name}</span><button data-x style="background:#3a3a3c;color:#fff;border:0;border-radius:8px;padding:3px 9px;cursor:pointer">✕</button></div>
    <canvas width="540" height="270" style="width:100%;border-radius:8px;display:block;background:#000"></canvas>
    <div data-bar style="height:4px;background:#333;border-radius:2px;margin-top:7px"><div style="height:100%;width:0;background:#0a84ff;border-radius:2px"></div></div>`;
  document.body.appendChild(el);
  el.querySelector('[data-x]').onclick = stopShow;
  for (const ev of ['pointerdown', 'mousedown']) el.addEventListener(ev, (e) => e.stopPropagation());
  keys = (e) => { if (e.code === 'Escape') { stopShow(); e.stopPropagation(); e.preventDefault(); } };
  window.addEventListener('keydown', keys, true);
  const cv = el.querySelector('canvas'), g = cv.getContext('2d'), bar = el.querySelector('[data-bar] div');
  const t0 = performance.now();
  if (show.live) {                                   // the live race: no end, no captions of facts; drawn about 12 times a second
    el.querySelector('[data-bar]').style.display = 'none'; cv.width = 512; cv.height = 288;   // (16:9, the TV picture's shape)
    let last = -1;
    const live = () => {
      if (!el) return;
      const t = performance.now();
      if (t - last > 80) { last = t; if (liveDraw) liveDraw(g, cv.width, cv.height); else { g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); } }
      raf = requestAnimationFrame(live);
    };
    live();
    return;
  }
  const draw = DRAW[show.id] || DRAW.trains;
  const facts = FACTS[show.id] || FACTS.trains;
  const frame = () => {
    if (!el) return;
    const t = (performance.now() - t0) / 1000;
    if (t > LEN) { stopShow(); return; }
    g.save(); draw(g, t, cv.width, cv.height); g.restore();
    caption(g, facts[Math.min(facts.length - 1, Math.floor(t / (LEN / facts.length)))], cv.width, cv.height, t % (LEN / facts.length));
    bar.style.width = (t / LEN * 100).toFixed(1) + '%';
    raf = requestAnimationFrame(frame);
  };
  frame();
}

function caption(g, text, W, H, tin) {
  const a = Math.min(1, tin * 2);
  g.globalAlpha = a;
  g.font = '600 15px -apple-system,"Segoe UI",sans-serif';
  const words = text.split(' '), lines = [''];
  for (const w of words) { const t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (g.measureText(t).width > W - 60) lines.push(w); else lines[lines.length - 1] = t; }
  const h = lines.length * 20 + 12;
  g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(20, H - h - 10, W - 40, h);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, W / 2, H - h - 10 + 16 + i * 20));
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- the scenes
const hills = (g, W, H, off, y, amp, col, k) => {
  g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 6) g.lineTo(x, y - amp * (0.6 * Math.sin((x + off) * k) + 0.4 * Math.sin((x + off) * k * 2.3 + 1)));
  g.lineTo(W, H); g.fill();
};
const DRAW = {
  trains(g, t, W, H) {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#5aa7e8'); sky.addColorStop(1, '#cfe9ff');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(W * 0.82, 50, 22, 0, 7); g.fill();
    hills(g, W, H, t * 8, 150, 40, '#7a95b8', 0.012);
    hills(g, W, H, t * 22, 185, 28, '#4f8a3c', 0.02);
    // the line and a train running along it (the scenery moves, the train stays near the middle)
    g.fillStyle = '#6b4a2b'; g.fillRect(0, 214, W, 6);
    g.fillStyle = '#8b8f96'; g.fillRect(0, 211, W, 3);
    for (let x = -((t * 120) % 24); x < W; x += 24) { g.fillStyle = '#5a3d22'; g.fillRect(x, 216, 14, 5); }
    const bx = 140 + Math.sin(t * 0.4) * 20;
    // smoke
    for (let i = 0; i < 9; i++) { const k = (t * 1.6 + i / 9) % 1; g.fillStyle = `rgba(240,240,240,${0.55 * (1 - k)})`; g.beginPath(); g.arc(bx + 200 - k * 150, 150 - k * 60, 8 + k * 22, 0, 7); g.fill(); }
    // coaches
    for (let c = 0; c < 2; c++) { const x = bx + c * 88; g.fillStyle = '#7a1f1f'; g.fillRect(x, 170, 82, 36); g.fillStyle = '#f2d16b'; g.fillRect(x, 176, 82, 4); g.fillStyle = '#ffe9a8'; for (let w = 0; w < 5; w++) g.fillRect(x + 6 + w * 15, 184, 10, 10); g.fillStyle = '#222'; g.fillRect(x - 2, 166, 86, 5); }
    // the engine
    const ex = bx + 178;
    g.fillStyle = '#1b1c1f'; g.fillRect(ex, 176, 70, 30); g.fillRect(ex + 50, 158, 24, 48); g.fillRect(ex + 14, 160, 10, 18);
    g.fillStyle = '#c8102e'; g.fillRect(ex, 200, 74, 4);
    g.fillStyle = '#ffd23b'; g.beginPath(); g.arc(ex + 72, 186, 4, 0, 7); g.fill();
    for (const [x, r] of [[ex + 14, 9], [ex + 36, 9], [ex + 58, 9], [bx + 14, 6], [bx + 68, 6], [bx + 102, 6], [bx + 156, 6]]) { g.fillStyle = '#2d2f33'; g.beginPath(); g.arc(x, 210 - r + 6, r, 0, 7); g.fill(); g.strokeStyle = '#999'; g.lineWidth = 1.5; g.beginPath(); const a = t * 9; g.moveTo(x, 216 - r); g.lineTo(x + Math.cos(a) * r, 216 - r + Math.sin(a) * r); g.stroke(); }
  },
  fly(g, t, W, H) {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1d5fb8'); sky.addColorStop(1, '#8ec5ff');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // clouds rushing past below
    for (let i = 0; i < 14; i++) { const x = ((i * 97 - t * (40 + (i % 3) * 25)) % (W + 200) + W + 200) % (W + 200) - 100, y = 170 + (i % 4) * 20; g.fillStyle = 'rgba(255,255,255,.9)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 22, y - (k % 2) * 8, 18 + (k % 2) * 6, 0, 7); g.fill(); } }
    // the jet, bobbing
    const y = 105 + Math.sin(t * 0.9) * 6, x = W / 2 - 80;
    g.save(); g.translate(x, y); g.rotate(Math.sin(t * 0.9 + 1) * 0.03);
    g.fillStyle = '#f4f6f8'; g.beginPath(); g.ellipse(80, 0, 92, 13, 0, 0, 7); g.fill();
    g.fillStyle = '#1f4d7a'; g.fillRect(-6, -3, 170, 5);
    g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(-8, -4); g.lineTo(8, -46); g.lineTo(26, -46); g.lineTo(30, -4); g.fill();
    g.fillStyle = '#d6dadf'; g.beginPath(); g.moveTo(60, 4); g.lineTo(110, 4); g.lineTo(70, 40); g.lineTo(50, 40); g.fill();
    g.fillStyle = '#9aa1aa'; g.beginPath(); g.ellipse(78, 26, 16, 7, 0, 0, 7); g.fill();
    g.fillStyle = '#20252c'; for (let k = 0; k < 12; k++) g.fillRect(40 + k * 9, -5, 5, 4);
    g.fillRect(156, -7, 10, 5);
    g.restore();
    // lift arrows
    const a = 0.5 + 0.5 * Math.sin(t * 3);
    g.strokeStyle = `rgba(48,209,88,${a})`; g.lineWidth = 4;
    for (const dx of [40, 70, 100]) { g.beginPath(); g.moveTo(x + dx, y + 70); g.lineTo(x + dx, y + 48); g.moveTo(x + dx - 7, y + 55); g.lineTo(x + dx, y + 46); g.lineTo(x + dx + 7, y + 55); g.stroke(); }
  },
  pit(g, t, W, H) {
    g.fillStyle = '#2b2e33'; g.fillRect(0, 0, W, H);
    g.save(); g.translate(0, -34);                                   // (the pit lane sits clear of the caption)
    g.fillStyle = '#3c4047'; g.fillRect(0, 150, W, 160);
    g.fillStyle = '#e8e8e8'; for (let x = 0; x < W; x += 40) g.fillRect(x, 152, 20, 3);
    g.fillStyle = '#ffd23b'; g.fillRect(0, 238, W, 4);
    // a 12-second loop: the car comes in, stops, the crew change the tyres, the light goes green, it leaves
    const T = t % 12;
    const cx = T < 3 ? -200 + (T / 3) * (W / 2 + 120 - (-200)) * (1 - Math.pow(1 - T / 3, 2)) : T < 6 ? W / 2 - 80 + 0 : W / 2 - 80 + Math.pow(T - 6, 2) * 60;
    const x = Math.min(cx, W + 300);
    // the car (side view)
    g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(x, 200); g.lineTo(x + 30, 186); g.lineTo(x + 110, 184); g.lineTo(x + 130, 172); g.lineTo(x + 150, 172); g.lineTo(x + 160, 190); g.lineTo(x + 190, 196); g.lineTo(x + 190, 206); g.lineTo(x, 206); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(x + 50, 192, 50, 5);
    g.fillStyle = '#ffd23b'; g.beginPath(); g.arc(x + 118, 180, 7, 0, 7); g.fill();
    g.fillStyle = '#222'; g.fillRect(x + 175, 186, 22, 4); g.fillRect(x - 6, 178, 14, 18);
    const swap = T > 3.2 && T < 5.2;
    for (const wx of [x + 30, x + 160]) { g.fillStyle = swap && ((T * 4) | 0) % 2 ? '#555' : '#151515'; g.beginPath(); g.arc(wx, 208, 17, 0, 7); g.fill(); g.fillStyle = '#ffd23b'; g.beginPath(); g.arc(wx, 208, 5, 0, 7); g.fill(); }
    // the crew around the stopped car
    if (T > 2.6 && T < 6) for (const [px, s] of [[W / 2 - 60, 1], [W / 2 + 70, -1], [W / 2 - 100, 1], [W / 2 + 110, -1]]) {
      g.fillStyle = '#1f4d7a'; g.fillRect(px - 7, 196, 14, 30); g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(px, 190, 7, 0, 7); g.fill();
      g.fillStyle = '#222'; g.beginPath(); g.arc(px, 188, 8, Math.PI, 0); g.fill(); g.fillStyle = '#c8102e'; g.fillRect(px - 3 + s * 6, 206, 10 * s, 4);
    }
    g.restore();
    // the light and the timer
    const green = T > 5.2 && T < 8;
    g.fillStyle = '#111'; g.fillRect(W - 80, 20, 54, 90); g.fillStyle = green ? '#30d158' : (T > 2.6 ? '#ff453a' : '#331111'); g.beginPath(); g.arc(W - 53, 48, 15, 0, 7); g.fill();
    g.fillStyle = green ? '#30d158' : '#113311'; g.beginPath(); g.arc(W - 53, 86, 15, 0, 7); g.fill();
    const st = T < 3 ? 0 : Math.min(2.2, T - 3);
    g.fillStyle = '#ffd23b'; g.font = '800 34px monospace'; g.textAlign = 'left'; g.fillText(st.toFixed(2) + ' s', 24, 56);
  },
  sky(g, t, W, H) {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#050816'); sky.addColorStop(1, '#14204a');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // stars from a fixed pattern (the same every time), twinkling
    for (let i = 0; i < 140; i++) { const x = (i * 157.3) % W, y = (i * 83.7) % (H - 40), tw = 0.5 + 0.5 * Math.sin(t * 2 + i); g.fillStyle = `rgba(255,255,255,${0.35 + 0.6 * tw})`; g.fillRect(x, y, i % 9 ? 1.5 : 2.5, i % 9 ? 1.5 : 2.5); }
    // Orion's belt and shoulders
    const O = [[300, 70], [380, 64], [325, 120], [342, 116], [359, 112], [306, 180], [384, 176]];
    g.strokeStyle = 'rgba(120,170,255,.45)'; g.lineWidth = 1.5; g.beginPath(); for (const [a, b] of [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]]) { g.moveTo(...O[a]); g.lineTo(...O[b]); } g.stroke();
    for (const [x, y] of O) { g.fillStyle = '#dfe8ff'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    // the Moon rising, with craters
    const my = 150 - Math.min(1, t / 20) * 70;
    g.fillStyle = '#f4f1e4'; g.beginPath(); g.arc(120, my, 34, 0, 7); g.fill();
    g.fillStyle = '#d8d3c2'; for (const [dx, dy, r] of [[-10, -8, 7], [12, 6, 5], [4, -16, 4], [-14, 12, 4]]) { g.beginPath(); g.arc(120 + dx, my + dy, r, 0, 7); g.fill(); }
    // a shooting star now and then
    const s = (t % 9) / 9;
    if (s < 0.12) { const k = s / 0.12; g.strokeStyle = `rgba(255,255,255,${1 - k})`; g.lineWidth = 2; g.beginPath(); g.moveTo(420 - k * 160, 30 + k * 60); g.lineTo(450 - k * 160, 20 + k * 60); g.stroke(); }
    // Venus low down
    g.fillStyle = '#fff7d6'; g.beginPath(); g.arc(470, 200, 4, 0, 7); g.fill();
  },
};
