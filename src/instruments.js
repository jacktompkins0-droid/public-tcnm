// instruments.js — a real airplane "six-pack" instrument panel for manual flight.
// Six round gauges in the classic T (ASI · Attitude · Altimeter / Turn · Heading
// · VSI) plus a throttle quadrant, G-meter, and a stall light. Pure SVG, updated
// every frame by moving needles & the artificial-horizon card (no DOM rebuilds).
//
// Public API:
//   initInstruments()            — build the panel inside #hud (hidden at first)
//   configInstruments(cfg)       — set per-plane scale (name, hard, cruise m/s)
//   setInstrumentsVisible(bool)  — show/hide (only while you're hand-flying)
//   updateInstruments(state)     — drive all the needles from the flight state

const SVGNS = 'http://www.w3.org/2000/svg';
const MS_TO_KT = 1.94384;
const MS_TO_FPM = 196.85;

// gauge geometry: a point at `deg` on a circle, 0° = straight up, + = clockwise
function polar(cx, cy, r, deg) {
  const a = (deg - 90) * Math.PI / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}
function el(tag, attrs) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
// SVG arc path between two gauge-angles (for the coloured speed arcs)
function arcPath(cx, cy, r, d0, d1) {
  const [x0, y0] = polar(cx, cy, r, d0);
  const [x1, y1] = polar(cx, cy, r, d1);
  const large = (d1 - d0) > 180 ? 1 : 0;
  return `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`;
}

let refs = null;     // cached element references
let cfg = { cruiseKt: 110, stallKt: 47, vneKt: 143, hard: false, name: '' };

// build one round instrument: bezel + black face + caption; returns the <svg>
// and the inner <g> face group that specific gauges draw into.
function gauge(caption) {
  const svg = el('svg', { viewBox: '0 0 100 100', class: 'inst-g' });
  svg.appendChild(el('circle', { cx: 50, cy: 50, r: 49, fill: '#05070b' }));            // bezel rim
  svg.appendChild(el('circle', { cx: 50, cy: 50, r: 47, fill: 'none', stroke: '#2a3340', 'stroke-width': 2 }));
  svg.appendChild(el('circle', { cx: 50, cy: 50, r: 44, fill: '#0c1016' }));            // face
  const face = el('g', {});
  svg.appendChild(face);
  const cap = el('text', { x: 50, y: 80, fill: '#7d8aa0', 'font-size': 7, 'font-weight': 700,
    'text-anchor': 'middle', 'letter-spacing': 0.5 });
  cap.textContent = caption;
  svg.appendChild(cap);
  return { svg, face };
}

// a centred needle (drawn pointing up); rotate it by setting transform
function needle(color, len, w, tailLen) {
  const g = el('g', {});
  if (tailLen) g.appendChild(el('line', { x1: 50, y1: 50, x2: 50, y2: 50 + tailLen, stroke: color, 'stroke-width': w }));
  g.appendChild(el('line', { x1: 50, y1: 50, x2: 50, y2: 50 - len, stroke: color, 'stroke-width': w, 'stroke-linecap': 'round' }));
  g.appendChild(el('circle', { cx: 50, cy: 50, r: 3, fill: color }));
  return g;
}

// tick marks + numbers around a dial, mapping value→angle via val2deg
function ticks(face, max, step, minor, val2deg, scale) {
  for (let v = 0; v <= max + 1e-6; v += minor) {
    const major = Math.abs(v % step) < 1e-6;
    const [x0, y0] = polar(50, 50, 41, val2deg(v));
    const [x1, y1] = polar(50, 50, major ? 35 : 38, val2deg(v));
    face.appendChild(el('line', { x1: x0, y1: y0, x2: x1, y2: y1,
      stroke: '#cdd6e4', 'stroke-width': major ? 1.6 : 0.8 }));
    if (major) {
      const [tx, ty] = polar(50, 50, 28, val2deg(v));
      const t = el('text', { x: tx, y: ty + 2.6, fill: '#e6ecf6', 'font-size': 7,
        'font-weight': 700, 'text-anchor': 'middle' });
      t.textContent = Math.round(v * (scale || 1));
      face.appendChild(t);
    }
  }
}

export function initInstruments() {
  if (refs) return;
  const style = document.createElement('style');
  style.textContent = `
    #inst-panel { position: fixed; left: 50%; bottom: 8px; transform: translateX(-50%);
      transform-origin: bottom center; z-index: 4; pointer-events: none; display: none; }
    #inst-frame { display: flex; align-items: stretch; gap: 8px;
      background: linear-gradient(#1a2230, #0c1119); border: 2px solid #05070b;
      border-radius: 14px; padding: 10px 12px 8px; box-shadow: 0 8px 28px rgba(0,0,0,0.55),
      inset 0 1px 0 rgba(255,255,255,0.05); }
    #inst-frame .col { display: flex; flex-direction: column; gap: 6px; justify-content: center; }
    .inst-g { width: 96px; height: 96px; display: block; }
    #inst-title { position: absolute; top: -16px; left: 0; right: 0; text-align: center;
      font: 700 11px "Segoe UI", Verdana, sans-serif; color: #f2c12e; letter-spacing: 1px;
      text-shadow: 0 1px 3px #000; }
    .inst-side { width: 64px; }
    #thr-track { fill: #05070b; stroke: #2a3340; stroke-width: 1.5; }
    #stall-light { font: 800 12px "Segoe UI", Verdana, sans-serif; text-align: center;
      color: #3a2326; background: #2a1418; border: 1.5px solid #4a2026; border-radius: 6px;
      padding: 4px 0; letter-spacing: 1px; transition: none; }
    #stall-light.on { color: #fff; background: #d4231b; border-color: #ff6a5a;
      box-shadow: 0 0 12px #ff3b30; }
    .ann { font: 700 9px "Segoe UI", Verdana, sans-serif; color: #4b5566;
      border: 1px solid #2a3340; border-radius: 5px; padding: 2px 0; text-align: center; }
    .ann.on { color: #0c1119; background: #37c46a; border-color: #37c46a; }
    .ann.amber.on { background: #f2a31a; border-color: #f2a31a; }
  `;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = 'inst-panel';
  panel.innerHTML = '<div id="inst-title"></div>';
  const frame = document.createElement('div');
  frame.id = 'inst-frame';
  panel.appendChild(frame);

  // ---- left side column: throttle quadrant + G-meter ----
  const leftCol = document.createElement('div');
  leftCol.className = 'col inst-side';
  const thrSvg = el('svg', { viewBox: '0 0 64 96', class: 'inst-side', style: 'height:60px' });
  thrSvg.appendChild(el('rect', { id: 'thr-track', x: 26, y: 6, width: 12, height: 84, rx: 5 }));
  const thrFill = el('rect', { x: 27, y: 88, width: 10, height: 1, rx: 4, fill: '#37c46a' });
  thrSvg.appendChild(thrFill);
  const thrTxt = el('text', { x: 32, y: 99, fill: '#cdd6e4', 'font-size': 9, 'font-weight': 700, 'text-anchor': 'middle' });
  thrTxt.textContent = 'THR';
  // (label sits below via the column) — actually keep inside
  const thrLbl = document.createElement('div');
  thrLbl.className = 'ann';
  thrLbl.id = 'thr-lbl';
  thrLbl.textContent = 'THR 0%';
  const gLbl = document.createElement('div');
  gLbl.className = 'ann';
  gLbl.id = 'g-lbl';
  gLbl.textContent = '1.0 G';
  leftCol.appendChild(thrSvg);
  leftCol.appendChild(thrLbl);
  leftCol.appendChild(gLbl);
  frame.appendChild(leftCol);

  // ---- the six-pack: two rows of three ----
  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid; grid-template-columns:repeat(3,auto); gap:6px;';
  frame.appendChild(grid);

  // 1) Airspeed indicator (face rebuilt per-plane in configInstruments)
  const asi = gauge('AIRSPEED  KT');
  const asiArcs = el('g', {});           // coloured speed arcs (set later)
  const asiTicks = el('g', {});          // numbered ticks (set later)
  asi.face.appendChild(asiArcs);
  asi.face.appendChild(asiTicks);
  const asiNeedle = needle('#ffffff', 33, 2.4, 9);
  asi.svg.appendChild(asiNeedle);
  const asiNum = el('text', { x: 50, y: 64, fill: '#9fb0c8', 'font-size': 8, 'font-weight': 700, 'text-anchor': 'middle' });
  asi.svg.appendChild(asiNum);

  // 2) Attitude indicator (artificial horizon)
  const ai = gauge('ATTITUDE');
  const clip = el('clipPath', { id: 'ai-clip' });
  clip.appendChild(el('circle', { cx: 50, cy: 50, r: 43 }));
  ai.svg.appendChild(clip);
  const aiWrap = el('g', { 'clip-path': 'url(#ai-clip)' });
  const aiCard = el('g', {});                 // rotates (roll) + translates (pitch)
  aiCard.appendChild(el('rect', { x: -60, y: -110, width: 220, height: 160, fill: '#2f7fd6' })); // sky
  aiCard.appendChild(el('rect', { x: -60, y: 50, width: 220, height: 160, fill: '#7a5230' }));   // ground
  aiCard.appendChild(el('line', { x1: -60, y1: 50, x2: 160, y2: 50, stroke: '#fff', 'stroke-width': 1.5 })); // horizon
  // pitch ladder: rungs every 10°, ~1.2px per degree
  for (let p = -30; p <= 30; p += 10) {
    if (p === 0) continue;
    const y = 50 - p * 1.2;
    const w = (p % 20 === 0) ? 14 : 8;
    aiCard.appendChild(el('line', { x1: 50 - w, y1: y, x2: 50 + w, y2: y, stroke: '#fff', 'stroke-width': 0.8 }));
    if (p % 20 === 0) {
      const tt = el('text', { x: 50 + w + 3, y: y + 2, fill: '#fff', 'font-size': 5, 'text-anchor': 'start' });
      tt.textContent = Math.abs(p);
      aiCard.appendChild(tt);
    }
  }
  aiWrap.appendChild(aiCard);
  ai.svg.appendChild(aiWrap);
  // fixed aircraft symbol (yellow) over the moving card
  const wing = el('g', {});
  wing.appendChild(el('line', { x1: 30, y1: 52, x2: 44, y2: 52, stroke: '#f2c12e', 'stroke-width': 2.4 }));
  wing.appendChild(el('line', { x1: 56, y1: 52, x2: 70, y2: 52, stroke: '#f2c12e', 'stroke-width': 2.4 }));
  wing.appendChild(el('circle', { cx: 50, cy: 52, r: 1.8, fill: '#f2c12e' }));
  wing.appendChild(el('line', { x1: 44, y1: 52, x2: 47, y2: 56, stroke: '#f2c12e', 'stroke-width': 2.4 }));
  wing.appendChild(el('line', { x1: 56, y1: 52, x2: 53, y2: 56, stroke: '#f2c12e', 'stroke-width': 2.4 }));
  ai.svg.appendChild(wing);
  // roll arc + bank pointer at the top
  ai.svg.appendChild(el('path', { d: arcPath(50, 50, 40, -60, 60), fill: 'none', stroke: '#cdd6e4', 'stroke-width': 1 }));
  for (const bd of [-60, -30, -10, 10, 30, 60]) {
    const [bx0, by0] = polar(50, 50, 40, bd);
    const [bx1, by1] = polar(50, 50, 37, bd);
    ai.svg.appendChild(el('line', { x1: bx0, y1: by0, x2: bx1, y2: by1, stroke: '#cdd6e4', 'stroke-width': 1 }));
  }
  const aiRoll = el('path', { d: 'M 50 9 l -3 5 l 6 0 z', fill: '#f2c12e' });  // pointer (rotates with roll)
  ai.svg.appendChild(aiRoll);

  // 3) Altimeter — digital feet + a hundreds needle
  const alt = gauge('ALT  FT-AGL');
  ticks(alt.face, 10, 1, 1, v => (v % 10) * 36, 1);  // 0..9 like a clock
  const altNeedle = needle('#ffffff', 30, 2, 8);
  alt.svg.appendChild(altNeedle);
  const altNum = el('text', { x: 50, y: 47, fill: '#eaf2ff', 'font-size': 11, 'font-weight': 800,
    'text-anchor': 'middle' });
  altNum.textContent = '0';
  // a small framed digital readout
  alt.svg.appendChild(el('rect', { x: 33, y: 39, width: 34, height: 11, rx: 2, fill: '#05070b', stroke: '#2a3340', 'stroke-width': 0.6 }));
  alt.svg.appendChild(altNum);

  // 4) Turn coordinator — banking aircraft + slip ball
  const tc = gauge('TURN');
  const tcPlane = el('g', {});
  tcPlane.appendChild(el('line', { x1: 22, y1: 46, x2: 78, y2: 46, stroke: '#eaf2ff', 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
  tcPlane.appendChild(el('line', { x1: 50, y1: 38, x2: 50, y2: 52, stroke: '#eaf2ff', 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
  tc.svg.appendChild(tcPlane);
  // L / R standard-rate marks
  for (const sx of [-1, 1]) {
    const [mx, my] = polar(50, 46, 30, sx * 90);
    tc.face.appendChild(el('line', { x1: mx, y1: my - 4, x2: mx, y2: my + 4, stroke: '#cdd6e4', 'stroke-width': 1.4 }));
  }
  // inclinometer (slip/skid ball)
  tc.svg.appendChild(el('path', { d: 'M 38 70 a 12 12 0 0 1 24 0', fill: 'none', stroke: '#2a3340', 'stroke-width': 4 }));
  const slipBall = el('circle', { cx: 50, cy: 71, r: 3.2, fill: '#eaf2ff' });
  tc.svg.appendChild(slipBall);

  // 5) Heading indicator — rotating compass card under a fixed lubber line
  const hi = gauge('HEADING');
  const hiCard = el('g', {});
  for (let h = 0; h < 360; h += 10) {
    const major = h % 30 === 0;
    const [x0, y0] = polar(50, 50, 41, h);
    const [x1, y1] = polar(50, 50, major ? 34 : 38, h);
    hiCard.appendChild(el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: '#cdd6e4', 'stroke-width': major ? 1.4 : 0.7 }));
    if (major) {
      const [tx, ty] = polar(50, 50, 27, h);
      const lbl = ({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' })[h] || (h / 10);
      const t = el('text', { x: tx, y: ty + 2.5, fill: (h % 90 === 0) ? '#f2c12e' : '#e6ecf6',
        'font-size': h % 90 === 0 ? 8 : 6, 'font-weight': 700, 'text-anchor': 'middle' });
      t.textContent = lbl;
      hiCard.appendChild(t);
    }
  }
  hi.svg.appendChild(hiCard);
  hi.svg.appendChild(el('path', { d: 'M 50 7 l -3 6 l 6 0 z', fill: '#f2c12e' })); // lubber line (fixed)
  // little fixed plane in the middle
  hi.svg.appendChild(el('line', { x1: 50, y1: 42, x2: 50, y2: 58, stroke: '#9fb0c8', 'stroke-width': 1.6 }));
  hi.svg.appendChild(el('line', { x1: 43, y1: 50, x2: 57, y2: 50, stroke: '#9fb0c8', 'stroke-width': 1.6 }));

  // 6) Vertical speed indicator — needle, 0 at 9 o'clock
  const vsi = gauge('VERT SPD');
  const v2d = fpm => -90 + (fpm / 2000) * 90;     // -2000→-180(down), 0→-90(left), +2000→0(up)
  for (let f = -2000; f <= 2000; f += 500) {
    const [x0, y0] = polar(50, 50, 41, v2d(f));
    const [x1, y1] = polar(50, 50, f % 1000 === 0 ? 34 : 38, v2d(f));
    vsi.face.appendChild(el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: '#cdd6e4', 'stroke-width': f % 1000 === 0 ? 1.4 : 0.7 }));
    if (f % 1000 === 0) {
      const [tx, ty] = polar(50, 50, 27, v2d(f));
      const t = el('text', { x: tx, y: ty + 2.5, fill: '#e6ecf6', 'font-size': 7, 'font-weight': 700, 'text-anchor': 'middle' });
      t.textContent = Math.abs(f / 1000);
      vsi.face.appendChild(t);
    }
  }
  const uText = el('text', { x: 70, y: 30, fill: '#7d8aa0', 'font-size': 6, 'text-anchor': 'middle' });
  uText.textContent = 'UP';
  vsi.face.appendChild(uText);
  const vsiNeedle = needle('#ffffff', 32, 2, 8);
  vsi.svg.appendChild(vsiNeedle);

  grid.appendChild(asi.svg); grid.appendChild(ai.svg); grid.appendChild(alt.svg);
  grid.appendChild(tc.svg); grid.appendChild(hi.svg); grid.appendChild(vsi.svg);

  // ---- right side column: stall light + flap/gear annunciators ----
  const rightCol = document.createElement('div');
  rightCol.className = 'col inst-side';
  const stall = document.createElement('div');
  stall.id = 'stall-light';
  stall.textContent = 'STALL';
  const flapAnn = document.createElement('div');
  flapAnn.className = 'ann amber';
  flapAnn.id = 'flap-ann';
  flapAnn.textContent = 'FLAPS';
  const gearAnn = document.createElement('div');
  gearAnn.className = 'ann';
  gearAnn.id = 'gear-ann';
  gearAnn.textContent = 'GEAR';
  rightCol.appendChild(stall);
  rightCol.appendChild(flapAnn);
  rightCol.appendChild(gearAnn);
  frame.appendChild(rightCol);

  document.getElementById('hud').appendChild(panel);

  refs = {
    panel, title: panel.querySelector('#inst-title'),
    asiNeedle, asiArcs, asiTicks, asiNum,
    aiCard, aiRoll, altNeedle, altNum,
    tcPlane, slipBall, hiCard, vsiNeedle, v2d,
    thrFill, thrLbl, gLbl, stall, flapAnn, gearAnn,
  };

  // scale the whole panel down on narrow screens
  const fit = () => {
    const w = frame.getBoundingClientRect().width || 640;
    const s = Math.min(1, (window.innerWidth - 16) / w);
    panel.style.transform = `translateX(-50%) scale(${s})`;
  };
  window.addEventListener('resize', fit);
  setTimeout(fit, 0);
}

// per-plane scaling: rebuild the airspeed face for this plane's speed envelope
export function configInstruments({ name, hard, cruise }) {
  if (!refs) return;
  const cruiseKt = (cruise || 56) * MS_TO_KT;
  cfg = { name, hard, cruiseKt, stallKt: cruiseKt * 0.44, vneKt: cruiseKt * 1.32 };
  refs.title.textContent = `${name || 'AIRCRAFT'}${hard ? '  ·  HARD' : ''}`;

  // dial spans -135°..+135° (270° sweep) over 0..dialMax kt
  const dialMax = Math.ceil(cfg.vneKt / 20) * 20;
  const kt2deg = kt => -135 + 270 * (Math.max(0, Math.min(dialMax, kt)) / dialMax);
  refs.kt2deg = kt2deg;

  // coloured arcs: white (flap range) · green (normal) · yellow (caution) · red line (Vne)
  while (refs.asiArcs.firstChild) refs.asiArcs.removeChild(refs.asiArcs.firstChild);
  const arc = (d0, d1, color, w, r) => refs.asiArcs.appendChild(el('path',
    { d: arcPath(50, 50, r || 40, d0, d1), fill: 'none', stroke: color, 'stroke-width': w || 3, 'stroke-linecap': 'butt' }));
  arc(kt2deg(cfg.stallKt * 0.85), kt2deg(cfg.cruiseKt * 0.62), '#eaeaea', 2.4, 36); // white flap arc (inner)
  arc(kt2deg(cfg.stallKt), kt2deg(cfg.cruiseKt), '#37c46a', 3);                       // green normal
  arc(kt2deg(cfg.cruiseKt), kt2deg(cfg.vneKt), '#f2a31a', 3);                         // yellow caution
  const [rx0, ry0] = polar(50, 50, 41, kt2deg(cfg.vneKt));
  const [rx1, ry1] = polar(50, 50, 33, kt2deg(cfg.vneKt));
  refs.asiArcs.appendChild(el('line', { x1: rx0, y1: ry0, x2: rx1, y2: ry1, stroke: '#ff3b30', 'stroke-width': 2 })); // Vne

  // numbered ticks
  while (refs.asiTicks.firstChild) refs.asiTicks.removeChild(refs.asiTicks.firstChild);
  const step = dialMax > 160 ? 40 : 20;
  for (let kt = 0; kt <= dialMax + 1e-6; kt += step / 2) {
    const major = Math.abs(kt % step) < 1e-6;
    const [x0, y0] = polar(50, 50, 33, kt2deg(kt));
    const [x1, y1] = polar(50, 50, major ? 27 : 30, kt2deg(kt));
    refs.asiTicks.appendChild(el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: '#cdd6e4', 'stroke-width': major ? 1.4 : 0.7 }));
    if (major) {
      const [tx, ty] = polar(50, 50, 21, kt2deg(kt));
      const t = el('text', { x: tx, y: ty + 2.4, fill: '#e6ecf6', 'font-size': 6.5, 'font-weight': 700, 'text-anchor': 'middle' });
      t.textContent = kt;
      refs.asiTicks.appendChild(t);
    }
  }
}

export function setInstrumentsVisible(v) {
  if (refs) refs.panel.style.display = v ? 'block' : 'none';
}

// state: { speed(m/s), altFt, vs(m/s), headingRad, pitchRad, rollRad,
//          aoa, g, throttle, stall, flaps, gearDown }
export function updateInstruments(s) {
  if (!refs) return;
  const kt = (s.speed || 0) * MS_TO_KT;
  const fpm = (s.vs || 0) * MS_TO_FPM;
  const pitchDeg = (s.pitchRad || 0) * 180 / Math.PI;
  const rollDeg = (s.rollRad || 0) * 180 / Math.PI;
  const hdg = ((s.headingRad || 0) * 180 / Math.PI) % 360;

  // airspeed
  if (refs.kt2deg) refs.asiNeedle.setAttribute('transform', `rotate(${refs.kt2deg(kt)} 50 50)`);
  refs.asiNum.textContent = Math.round(kt) + ' kt';

  // attitude: roll = +left bank tilts horizon right; pitch up sinks the horizon
  refs.aiCard.setAttribute('transform', `rotate(${rollDeg} 50 50) translate(0 ${pitchDeg * 1.2})`);
  refs.aiRoll.setAttribute('transform', `rotate(${-rollDeg} 50 50)`);

  // altimeter
  const altFt = Math.max(0, s.altFt || 0);
  refs.altNeedle.setAttribute('transform', `rotate(${(altFt % 1000) / 1000 * 360} 50 50)`);
  refs.altNum.textContent = Math.round(altFt);

  // turn coordinator: bank the little plane; ball stays ~centred (coordinated)
  refs.tcPlane.setAttribute('transform', `rotate(${-rollDeg} 50 46)`);
  refs.slipBall.setAttribute('cx', 50 + Math.max(-7, Math.min(7, (s.slip || 0) * 40)));

  // heading card rotates so the current heading sits under the lubber line
  refs.hiCard.setAttribute('transform', `rotate(${-hdg} 50 50)`);

  // VSI
  refs.vsiNeedle.setAttribute('transform', `rotate(${refs.v2d(Math.max(-2000, Math.min(2000, fpm)))} 50 50)`);

  // throttle bar (fills upward) + G + annunciators
  const thr = Math.max(0, Math.min(1, s.throttle || 0));
  const h = 2 + 84 * thr;
  refs.thrFill.setAttribute('y', 90 - h);
  refs.thrFill.setAttribute('height', h);
  refs.thrFill.setAttribute('fill', thr > 0.92 ? '#f2a31a' : '#37c46a');
  refs.thrLbl.textContent = 'THR ' + Math.round(thr * 100) + '%';
  refs.gLbl.textContent = (s.g == null ? 1 : s.g).toFixed(1) + ' G';
  refs.gLbl.classList.toggle('on', (s.g || 1) > 2.2 || (s.g || 1) < 0);
  refs.stall.classList.toggle('on', !!s.stall);
  refs.flapAnn.classList.toggle('on', !!s.flaps);
  refs.gearAnn.classList.toggle('on', s.gearDown !== false);
}
