// audio.js — synthesized horns and whistles via WebAudio
let ctx = null;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, type, start, dur, peak, filterFreq) {
  // Never schedule in the past. A suspended context (before the first user
  // gesture) and a freshly-resumed one both report a near-zero currentTime;
  // short notes would otherwise schedule at a NEGATIVE time (start+dur-0.25),
  // which throws a RangeError and kills the frame loop. Clamp the start and
  // shrink attack/release to fit short notes so every scheduled time is >= 0.
  start = Math.max(start, ctx.currentTime);
  const atk = Math.min(0.06, dur * 0.4);
  const rel = Math.min(0.25, dur * 0.4);
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + atk);
  gain.gain.setValueAtTime(peak, start + dur - rel);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  let node = gain;
  if (filterFreq) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    osc.connect(f); f.connect(gain);
  } else {
    osc.connect(gain);
  }
  node.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.1);
  return osc;
}

// big five-chime style diesel horn
export function dieselHorn() {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  for (const f of [277, 311, 370, 466]) tone(f, 'sawtooth', t, 1.6, 0.05, 900);
}

// the opening phrase of "Happy Birthday" on a bright toy-horn voice, with a
// couple of party-popper chirps on top. Played when you summon the Birthday
// Train and whenever you sound its horn (H).
export function birthdayHorn() {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  // "Hap-py Birth-day to you" — G G A G C B
  const notes = [
    [392.0, 0.26], [392.0, 0.24], [440.0, 0.42], [392.0, 0.42],
    [523.25, 0.42], [493.88, 0.7],
  ];
  let at = t + 0.02;
  for (const [f, d] of notes) {
    tone(f, 'triangle', at, d, 0.08, 1400);
    tone(f * 2, 'square', at, d * 0.6, 0.018, 2600); // sparkle harmonic
    at += d * 0.96;
  }
  // two little party-popper chirps to kick it off
  for (let i = 0; i < 2; i++) tone(1600 + i * 500, 'square', t + 0.01 + i * 0.07, 0.12, 0.05, 3000);
}

// the opening phrase of "Yankee Doodle" on a bright fife-like voice, with two
// snare-drum taps to kick it off. Played by the America-250 Liberty Bullet.
export function patrioticHorn() {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  // "Yan-kee Doo-dle went to town" — C C D E C E D
  const C = 523.25, D = 587.33, E = 659.25;
  const notes = [
    [C, 0.22], [C, 0.22], [D, 0.22], [E, 0.22],
    [C, 0.22], [E, 0.34], [D, 0.5],
  ];
  let at = t + 0.04;
  for (const [f, d] of notes) {
    tone(f, 'square', at, d, 0.055, 2200);     // fife reed
    tone(f * 0.5, 'triangle', at, d, 0.03, 1200); // body underneath
    at += d * 0.97;
  }
  // two quick snare taps before the melody
  for (let i = 0; i < 2; i++) tone(180 + i * 40, 'sawtooth', t + i * 0.12, 0.09, 0.05, 1600);
}

// two-note steam whistle with a little vibrato
export function steamWhistle() {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  for (const f of [587, 740]) {
    const osc = tone(f, 'sine', t, 1.8, 0.09, 0);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 7;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    lfo.start(t); lfo.stop(t + 2);
  }
}

// short happy blip for picking up a snack or feeding an animal
export function treatChime() {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  tone(880, 'sine', t, 0.1, 0.05, 0);
  tone(1320, 'sine', t + 0.09, 0.14, 0.04, 0);
}

// one strike of a grade-crossing bell. `gain` is 0..1, already scaled for how
// far away the crossing is. Never wakes the sound system by itself: bells only
// ring once the player has made some other sound (clicked, honked…).
export function crossingBell(gain = 1) {
  if (!ctx || ctx.state !== 'running' || gain <= 0.01) return;
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.085 * gain, t + 0.005);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  out.connect(ctx.destination);
  // a struck-bell spectrum: strike tone plus a few inharmonic partials
  for (const [f, a] of [[1060, 1], [1590, 0.5], [2650, 0.34], [3580, 0.14]]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const og = ctx.createGain();
    og.gain.value = a;
    o.connect(og); og.connect(out);
    o.start(t);
    o.stop(t + 0.42);
  }
}

// a short burst of filtered noise: the body of a knock or a click
let _noise = null;
function thud(gain, freq, q, dur, when = 0) {
  if (!ctx || ctx.state !== 'running' || gain <= 0.005) return;
  if (!_noise) { _noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate); const d = _noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + when, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = _noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(ctx.destination);
  src.start(t); src.stop(t + dur + 0.02);
}
// couplers knocking as the slack runs in or out (gain 0..1 from how hard). Like the crossing bell, it never
// wakes the sound system by itself.
export function couplerClank(gain = 1) {
  thud(0.16 * gain, 240, 1.2, 0.22);
  thud(0.07 * gain, 1900, 5, 0.09);
}
// the two axles of a truck over a rail joint: click-click (gain 0..1 from the speed)
export function railClack(gain = 1) {
  thud(0.05 * gain, 520, 2.5, 0.07);
  thud(0.045 * gain, 480, 2.5, 0.07, 0.09);
}
