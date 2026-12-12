// phonemusic.js — 🎵 Music, an app on the player's phone (phone.js). It plays TCNM Railway's own songs
// (musictracks.js): two racing themes in a big film-score style and two solo piano pieces. Every sound is made
// live with WebAudio (no audio files): a little piano, strings, brass, drums and a ticking clock.
//
//   Now playing   the song, a bar you can tap to jump along it, ⏮ ⏯ ⏭, repeat, volume (kept between visits)
//   Songs         tap one to play it; when a song ends the next one starts (or the same one, with repeat on)
//   Mini player   while music plays and the phone is shut, a small ♪ pill above the phone button: tap ⏸ to stop
//
// The music keeps playing when you close the phone, like a real music app.
// Test hooks: window.__tcnm_music (and TCNM.music) { play(id|index), pause(), toggle(), next(), prev(), seek(s),
// state(), tracks }. Node test for the songs: dev/test-music.mjs. Noise and the hall echo use a seeded random.
import { ensureAudio } from './audio.js';
import { TRACKS, trackEvents } from './musictracks.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (s) => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SONGS = TRACKS.map((t) => ({ ...t, ...trackEvents(t) }));
// real MP3 from Drive: Fight to the Flag
SONGS.push({
  id: 'fight-to-the-flag',
  title: 'Fight to the Flag',
  artist: 'TCNM Railway',
  style: 'racing',
  bpm: 120,
  seconds: 180,
  events: [],
  file: 'assets/music/fight-to-the-flag.mp3',
});

// ---------- the synth ----------
let ctx = null, master = null, verb = null, noiseBuf = null;
function setup() {
  ctx = ensureAudio();
  if (!ctx || master) return ctx;
  build();
  return ctx;
}
function build() {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.2;
  master = ctx.createGain(); master.gain.value = vol();
  master.connect(comp); comp.connect(ctx.destination);
  // a concert-hall echo from seeded noise
  const rnd = seeded(2026), len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, 3); }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  verb = ctx.createGain(); verb.gain.value = 0.32;
  verb.connect(conv); conv.connect(master);
  const nl = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, nl, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0), r2 = seeded(77); for (let i = 0; i < nl; i++) nd[i] = r2() * 2 - 1;
}
function vol() { const v = parseFloat(localStorage.getItem('tcnm_music_vol')); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.7; }

// each play gets its own bus, so stopping is one fade and every note already queued goes silent with it
let bus = null;
function newBus() {
  const b = ctx.createGain(); b.gain.value = 1;
  const wet = ctx.createGain(); wet.gain.value = 1;
  b.connect(master); b.connect(wet); wet.connect(verb);
  return b;
}
function killBus() {
  if (!bus) return;
  const b = bus; bus = null;
  const now = ctx.currentTime;
  b.gain.cancelScheduledValues(now); b.gain.setValueAtTime(b.gain.value, now); b.gain.linearRampToValueAtTime(0, now + 0.08);
  setTimeout(() => { try { b.disconnect(); } catch (e) { /* gone */ } }, 300);
}

function osc(type, f, t, stop, det) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; if (det) o.detune.value = det;
  o.start(t); o.stop(stop); return o;
}
function lp(f, q) { const x = ctx.createBiquadFilter(); x.type = 'lowpass'; x.frequency.value = f; if (q) x.Q.value = q; return x; }
function noise(t, stop) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t, (t * 0.37) % 1.5); s.stop(stop); return s; }
function env(g, t, peak, atk, d, rel) {   // rise to peak, hold for d, fade over rel
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + atk);
  g.gain.setValueAtTime(peak, Math.max(t + atk, t + d));
  g.gain.setTargetAtTime(0, Math.max(t + atk, t + d), rel / 3);
}

const INST = {
  piano(m, t, d, v, out) {
    const f = hz(m), g = ctx.createGain(), fl = lp(Math.min(12000, f * 9));
    fl.frequency.setTargetAtTime(Math.min(8000, f * 3), t, 0.4);
    const tau = 0.35 + 1.4 * Math.max(0, (84 - m) / 48);        // low notes ring longer
    const peak = v * 0.26;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.setTargetAtTime(peak * 0.25, t + 0.004, tau);
    g.gain.setTargetAtTime(0, t + d, 0.12);
    const stop = t + d + 0.7;
    const a = osc('triangle', f, t, stop), b = osc('sine', f * 2, t, stop, 3), c = osc('sine', f, t, stop, -6);
    const gb = ctx.createGain(); gb.gain.value = 0.35; const gc = ctx.createGain(); gc.gain.value = 0.6;
    a.connect(fl); b.connect(gb); gb.connect(fl); c.connect(gc); gc.connect(fl); fl.connect(g); g.connect(out);
  },
  ost(m, t, d, v, out) {
    const g = ctx.createGain(), fl = lp(900 + v * 1400, 2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.075, t + 0.008); g.gain.setTargetAtTime(0, t + 0.01, 0.07);
    osc('sawtooth', hz(m), t, t + d + 0.3).connect(fl); fl.connect(g); g.connect(out);
  },
  bass(m, t, d, v, out) {
    const g = ctx.createGain(), fl = lp(420, 1);
    env(g, t, v * 0.16, 0.01, d * 0.85, 0.12);
    const stop = t + d + 0.3;
    osc('sawtooth', hz(m), t, stop).connect(fl); osc('sine', hz(m), t, stop).connect(fl); fl.connect(g); g.connect(out);
  },
  pad(m, t, d, v, out) {
    const g = ctx.createGain(), fl = lp(950);
    env(g, t, v * 0.05, Math.min(0.7, d * 0.3), d, 0.9);
    const stop = t + d + 1.2;
    osc('sawtooth', hz(m), t, stop, -8).connect(fl); osc('sawtooth', hz(m), t, stop, 8).connect(fl); fl.connect(g); g.connect(out);
  },
  strings(m, t, d, v, out) {
    const g = ctx.createGain(), fl = lp(2600);
    env(g, t, v * 0.07, 0.12, d, 0.35);
    const stop = t + d + 0.6, lfo = osc('sine', 5.5, t, stop), lg = ctx.createGain(); lg.gain.value = 5;
    lfo.connect(lg);
    for (const det of [-6, 6]) { const o = osc('sawtooth', hz(m), t, stop, det); lg.connect(o.detune); o.connect(fl); }
    fl.connect(g); g.connect(out);
  },
  brass(m, t, d, v, out) {
    const g = ctx.createGain(), fl = lp(300, 1.5);
    fl.frequency.setValueAtTime(300, t); fl.frequency.linearRampToValueAtTime(600 + 2000 * v, t + 0.09); fl.frequency.setTargetAtTime(1300, t + 0.1, 0.3);
    env(g, t, v * 0.1, 0.07, d * 0.95, 0.25);
    const stop = t + d + 0.5;
    osc('sawtooth', hz(m), t, stop, -5).connect(fl); osc('sawtooth', hz(m), t, stop, 5).connect(fl); fl.connect(g); g.connect(out);
  },
  boom(m, t, d, v, out) {
    const g = ctx.createGain(), o = osc('sine', 110, t, t + d + 0.2);
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.75, t + 0.005); g.gain.setTargetAtTime(0, t + 0.01, 0.22);
    o.connect(g); g.connect(out);
    const ng = ctx.createGain(), fl = lp(180);
    ng.gain.setValueAtTime(v * 0.5, t); ng.gain.setTargetAtTime(0, t, 0.05);
    noise(t, t + 0.4).connect(fl); fl.connect(ng); ng.connect(out);
  },
  hit(m, t, d, v, out) {
    const ng = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.7;
    ng.gain.setValueAtTime(v * 0.45, t); ng.gain.setTargetAtTime(0, t, 0.06 + d * 0.1);
    noise(t, t + d + 0.4).connect(bp); bp.connect(ng); ng.connect(out);
    const g = ctx.createGain(); g.gain.setValueAtTime(v * 0.25, t); g.gain.setTargetAtTime(0, t, 0.05);
    osc('triangle', 185, t, t + 0.3).connect(g); g.connect(out);
  },
  tick(m, t, d, v, out) {
    const g = ctx.createGain(), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200;
    g.gain.setValueAtTime(v * 0.22, t); g.gain.setTargetAtTime(0, t, 0.012);
    noise(t, t + 0.1).connect(hp); hp.connect(g); g.connect(out);
  },
  rise(m, t, d, v, out) {
    const g = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(4500, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.12, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.05);
    noise(t, t + d + 0.1).connect(bp); bp.connect(g); g.connect(out);
  },
  // the Italian band (the racing team songs): a mandolin that trembles on long notes, an accordion, a plucked guitar
  mando(m, t, d, v, out) {
    const f = hz(m), g = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(6000, f * 2.5); bp.Q.value = 0.8;
    const stop = t + d + 0.4, picks = d > 0.32 ? Math.min(48, Math.floor(d / 0.07)) : 1, peak = v * 0.16;
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < picks; i++) { const at = t + i * 0.07; g.gain.setValueAtTime(peak * (i ? 0.75 : 1), at); g.gain.setTargetAtTime(peak * 0.15, at + 0.004, 0.045); }
    g.gain.setTargetAtTime(0, t + Math.max(d, picks * 0.07), 0.08);
    osc('triangle', f, t, stop, -4).connect(bp); osc('sawtooth', f, t, stop, 4).connect(bp); osc('triangle', f * 2, t, stop).connect(bp);
    bp.connect(g); g.connect(out);
  },
  accordion(m, t, d, v, out) {
    const f = hz(m), g = ctx.createGain(), fl = lp(2400, 0.7);
    env(g, t, v * 0.06, 0.04, d * 0.95, 0.12);
    const stop = t + d + 0.4, lfo = osc('sine', 5.8, t, stop), lg = ctx.createGain(); lg.gain.value = v * 0.012;
    lfo.connect(lg); lg.connect(g.gain);
    osc('sawtooth', f, t, stop, -7).connect(fl); osc('square', f, t, stop, 7).connect(fl); osc('square', f / 2, t, stop).connect(fl);
    fl.connect(g); g.connect(out);
  },
  gtr(m, t, d, v, out) {
    const f = hz(m), g = ctx.createGain(), fl = lp(f * 6, 1);
    fl.frequency.setTargetAtTime(f * 2, t, 0.15);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.2, t + 0.004); g.gain.setTargetAtTime(0, t + 0.005, 0.28);
    const stop = t + d + 0.6; osc('triangle', f, t, stop).connect(fl); osc('sawtooth', f, t, stop, 3).connect(fl);
    fl.connect(g); g.connect(out);
  },
  // the band (the Turn 15 Fan Fest's night acts): a drum kit, a pedal steel that slides into its notes, a synth lead, an organ
  kick(m, t, d, v, out) {
    const g = ctx.createGain(), o = osc('sine', 150, t, t + 0.5);
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.8, t + 0.003); g.gain.setTargetAtTime(0, t + 0.01, 0.09);
    o.connect(g); g.connect(out);
  },
  snare(m, t, d, v, out) {
    const ng = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.6;
    ng.gain.setValueAtTime(v * 0.42, t); ng.gain.setTargetAtTime(0, t, 0.05 + d * 0.08);
    noise(t, t + 0.5).connect(bp); bp.connect(ng); ng.connect(out);
    const g = ctx.createGain(); g.gain.setValueAtTime(v * 0.3, t); g.gain.setTargetAtTime(0, t, 0.035);
    const o = osc('triangle', 210, t, t + 0.25); o.frequency.exponentialRampToValueAtTime(150, t + 0.08); o.connect(g); g.connect(out);
  },
  hat(m, t, d, v, out) {
    const g = ctx.createGain(), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7500;
    g.gain.setValueAtTime(v * 0.16, t); g.gain.setTargetAtTime(0, t, 0.012 + d * 0.12);
    noise(t, t + 0.25).connect(hp); hp.connect(g); g.connect(out);
  },
  steel(m, t, d, v, out) {
    const f = hz(m), g = ctx.createGain(), fl = lp(2800, 0.8), stop = t + d + 0.8;
    env(g, t, v * 0.12, 0.06, d, 0.5);
    const lfo = osc('sine', 5.2, t, stop), lg = ctx.createGain(); lg.gain.value = 9; lfo.connect(lg);
    for (const [type, mul, det] of [['sine', 1, 0], ['triangle', 1, 4], ['sine', 2, 0]]) {
      const o = osc(type, f * mul, t, stop, det); o.detune.setValueAtTime(-150, t); o.detune.linearRampToValueAtTime(det, t + 0.14);   // the bar slides up into the note
      lg.connect(o.detune); const og = ctx.createGain(); og.gain.value = mul > 1 ? 0.25 : 0.6; o.connect(og); og.connect(fl);
    }
    fl.connect(g); g.connect(out);
  },
  lead(m, t, d, v, out) {
    const f = hz(m), g = ctx.createGain(), fl = lp(3200, 1.2), stop = t + d + 0.4;
    env(g, t, v * 0.075, 0.012, d * 0.92, 0.12);
    const lfo = osc('sine', 5.5, t, stop), lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(d > 0.6 ? 12 : 0, t + 0.4); lfo.connect(lg);
    for (const [type, det] of [['sawtooth', -7], ['sawtooth', 7], ['square', 0]]) { const o = osc(type, f, t, stop, det); lg.connect(o.detune); o.connect(fl); }
    fl.connect(g); g.connect(out);
  },
  organ(m, t, d, v, out) {
    const f = hz(m), g = ctx.createGain(), fl = lp(3000), stop = t + d + 0.4;
    env(g, t, v * 0.09, 0.03, d, 0.15);
    for (const [mul, a] of [[0.5, 0.5], [1, 0.8], [2, 0.4], [3, 0.2]]) { const og = ctx.createGain(); og.gain.value = a; osc('sine', f * mul, t, stop).connect(og); og.connect(fl); }
    fl.connect(g); g.connect(out);
  },
};

// ---------- the player ----------
const S = { idx: 0, playing: false, repeat: false, t0: 0, offset: 0, next: 0, timer: 0, live: null };
// a live set (the Turn 15 stage at night): { ids, k } plays its songs in turn while you stand near the stage
const liveNextIdx = () => { const L = S.live; L.k = (L.k + 1) % L.ids.length; return SONGS.findIndex((x) => x.id === L.ids[L.k]); };
let fileAudio = null;
const song = () => SONGS[S.idx];
const spb = () => 60 / song().bpm;                       // seconds per beat
function pos() {
  if (fileAudio && S.playing) return fileAudio.currentTime || 0;
  return S.playing && ctx ? Math.min(song().seconds, ctx.currentTime - S.t0) : S.offset;
}

function pump() {                                         // queue the next quarter second of notes
  if (fileAudio && S.playing) {
    if (fileAudio.ended) { if (S.repeat) start(S.idx, 0); else start((S.idx + 1) % SONGS.length, 0); }
    if (fileAudio.duration && song().seconds === 180) song().seconds = fileAudio.duration;
    return;
  }
  if (!S.playing || !bus) return;
  const sg = song(), k = spb(), until = ctx.currentTime + 0.3;
  while (S.next < sg.events.length) {
    const e = sg.events[S.next], at = S.t0 + e.t * k;
    if (at > until) break;
    S.next++;
    if (at < ctx.currentTime - 0.02) continue;            // already gone by (after a seek)
    try { INST[e.inst](e.m, Math.max(at, ctx.currentTime), e.d * k, e.v, bus); } catch (err) { /* one note never stops the song */ }
  }
  if (ctx.currentTime - S.t0 >= sg.seconds) {             // the song is over
    if (S.live) { const L = S.live; start(liveNextIdx(), 0); S.live = L; } else if (S.repeat) start(S.idx, 0); else start((S.idx + 1) % SONGS.length, 0);
  }
}

function start(i, from) {
  if (!setup()) return false;
  killBus();
  if (fileAudio) { fileAudio.pause(); fileAudio = null; }
  S.idx = ((i % SONGS.length) + SONGS.length) % SONGS.length;
  const sg = song();
  if (sg.file) {
    // play the MP3
    fileAudio = new Audio(sg.file);
    fileAudio.volume = vol();
    const off = Math.max(0, from || 0);
    fileAudio.currentTime = off;
    fileAudio.play().catch(() => {});
    S.offset = off; S.t0 = 0; S.playing = true; S.next = 0;
    if (!S.timer) S.timer = setInterval(() => { pump(); refresh(); }, 100);
    refresh();
    return true;
  }
  const off = Math.max(0, Math.min(sg.seconds - 0.5, from || 0)), beat = off / spb();
  S.offset = off; S.t0 = ctx.currentTime + 0.08 - off; S.playing = true;
  S.next = 0; while (S.next < sg.events.length && sg.events[S.next].t < beat - 1e-6) S.next++;
  bus = newBus();
  if (!S.timer) S.timer = setInterval(() => { pump(); refresh(); }, 100);
  pump(); refresh();
  return true;
}
function pause() {
  if (!S.playing) return;
  S.offset = pos(); S.playing = false;
  if (fileAudio) { fileAudio.pause(); }
  killBus(); refresh();
}

const API = {
  tracks: SONGS.map((s) => ({ id: s.id, title: s.title, artist: s.artist, seconds: s.seconds })),
  play(which) {
    S.live = null;
    const i = which == null ? S.idx : typeof which === 'number' ? which : SONGS.findIndex((s) => s.id === which);
    if (i < 0) return false;
    return start(i, which == null ? S.offset : 0);
  },
  pause,
  // live(ids, who): the songs a stage is playing now, heard while you are near it. It starts only if you are not
  // already playing music of your own, and live(null) stops only music it started. Returns true while it plays.
  live(ids, who) {
    if (!ids || !ids.length) { if (S.live) { S.live = null; pause(); } return false; }
    if (S.live && S.live.key === ids.join()) return S.playing;
    if (S.playing && !S.live) return false;                // your own song keeps playing
    const k = Math.abs([...ids.join()].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 0)) % ids.length;
    const i = SONGS.findIndex((x) => x.id === ids[k]); if (i < 0) return false;
    const ok = start(i, 0); S.live = { ids, k, who, key: ids.join() }; refresh(); return ok;
  },
  toggle() { return S.playing ? (pause(), false) : API.play(); },
  next() { S.live = null; return start(S.idx + 1, 0); },
  prev() { S.live = null;  return pos() > 3 && S.playing ? start(S.idx, 0) : start(S.idx - 1, 0); },
  seek(s) { if (S.playing) start(S.idx, s); else { S.offset = Math.max(0, Math.min(song().seconds, s)); refresh(); } },
  setVolume(v) { v = Math.min(1, Math.max(0, v)); localStorage.setItem('tcnm_music_vol', String(v)); if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.03); if (fileAudio) fileAudio.volume = v; },
  setRepeat(on) { S.repeat = !!on; refresh(); },
  // for tests: play a whole song (or its first `secs`) into an OfflineAudioContext and give back the AudioBuffer
  async renderOffline(id, secs) {
    const sg = SONGS.find((x) => x.id === id) || SONGS[0], len = Math.min(sg.seconds + 2, secs || 1e9);
    const keep = [ctx, master, verb, noiseBuf];
    const off = new OfflineAudioContext(2, Math.ceil(44100 * len), 44100);
    ctx = off; master = null; build(); master.gain.value = 0.7;
    const b = newBus(), k = 60 / sg.bpm;
    for (const e of sg.events) if (e.t * k < len) INST[e.inst](e.m, e.t * k + 0.01, e.d * k, e.v, b);
    [ctx, master, verb, noiseBuf] = keep;
    return off.startRendering();
  },
  state() { const s = song(); return { id: s.id, title: s.title, playing: S.playing, pos: pos(), seconds: s.seconds, repeat: S.repeat, volume: vol(), queued: S.next, events: s.events.length, live: S.live ? S.live.who : null }; },
};

// ---------- what you see ----------
let shell = null, mini = null;
const ART = { racing: 'linear-gradient(150deg,#e10600 0%,#7a0000 55%,#111 100%)', piano: 'linear-gradient(150deg,#5e8bd6 0%,#22336b 60%,#0c1020 100%)', italian: 'linear-gradient(120deg,#009246 0%,#009246 33%,#f4f5f0 33%,#f4f5f0 66%,#ce2b37 66%)' };
const ICON = { racing: '🏁', piano: '🎹', italian: '🏎️', country: '🤠', driverpop: '🎧', score: '🎻' };
Object.assign(ART, { country: 'linear-gradient(150deg,#c98a3a 0%,#6b3a1e 60%,#1c120a 100%)', driverpop: 'linear-gradient(150deg,#ff4fb0 0%,#7a3fb0 55%,#14102a 100%)', score: 'linear-gradient(150deg,#d4af37 0%,#3a2a10 60%,#0c0a06 100%)' });

function makeShell() {
  shell = document.createElement('div');
  shell.innerHTML = `
    <div style="margin:14px 12px 10px;padding:14px;border-radius:18px;background:#2c2c2e;display:flex;gap:14px;align-items:center;">
      <div id="mu-art" style="width:84px;height:84px;border-radius:14px;flex:none;display:flex;align-items:center;justify-content:center;font-size:40px;box-shadow:0 3px 10px #0008;"></div>
      <div style="min-width:0;flex:1;">
        <div style="font:500 12px sans-serif;color:#8e8e93;">NOW PLAYING</div>
        <div id="mu-title" style="font:700 18px -apple-system,'Segoe UI',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
        <div id="mu-artist" style="font:500 13px sans-serif;color:#c7c7cc;"></div>
      </div>
    </div>
    <div style="margin:0 16px;">
      <div id="mu-bar" style="height:8px;border-radius:4px;background:#3a3a3c;cursor:pointer;position:relative;"><div id="mu-fill" style="height:100%;border-radius:4px;background:#fa2d48;width:0%;"></div></div>
      <div style="display:flex;justify-content:space-between;font:500 12px sans-serif;color:#8e8e93;margin-top:4px;"><span id="mu-pos">0:00</span><span id="mu-len">0:00</span></div>
    </div>
    <div style="display:flex;justify-content:center;align-items:center;gap:26px;margin:6px 0 4px;">
      <button type="button" class="mu-btn" id="mu-prev" title="Back">⏮</button>
      <button type="button" class="mu-btn mu-big" id="mu-play" title="Play or pause">▶</button>
      <button type="button" class="mu-btn" id="mu-next" title="Next">⏭</button>
    </div>
    <div style="display:flex;align-items:center;gap:10px;margin:4px 18px 6px;">
      <span>🔈</span><input id="mu-vol" type="range" min="0" max="100" style="flex:1;accent-color:#fa2d48;"><span>🔊</span>
      <button type="button" id="mu-rep" style="margin-left:6px;border:none;border-radius:10px;padding:6px 10px;font:600 13px sans-serif;cursor:pointer;">🔁 Repeat</button>
    </div>
    <div id="mu-list"></div>
    <p style="color:#8e8e93;font-size:12px;padding:4px 16px 14px;line-height:1.4;">Every song here is TCNM Railway's own music, made for the game. The music keeps playing when you close the phone.</p>`;
  const st = document.createElement('style');
  st.textContent = `.mu-btn{background:none;border:none;color:#fff;font-size:28px;cursor:pointer;padding:4px;}
    .mu-big{width:62px;height:62px;border-radius:31px;background:#fa2d48;font-size:26px;}
    .mu-song{display:flex;align-items:center;gap:12px;width:calc(100% - 24px);margin:0 12px 8px;padding:10px;border-radius:14px;border:2px solid #333;background:#2c2c2e;color:#fff;cursor:pointer;text-align:left;}
    .mu-song.on{border-color:#fa2d48;background:#3a1418;}
    .mu-song .mu-ic{width:44px;height:44px;border-radius:10px;flex:none;display:flex;align-items:center;justify-content:center;font-size:22px;}`;
  shell.appendChild(st);
  const groups = [['racing', '🏁 Racing themes'], ['piano', '🎹 Piano'], ['italian', '🇮🇹 racing team: Italian music from the Rosso Racing Lounge'],
    ['country', '🤠 Wade Callahan & the Hill Country Band · live at the Turn 15 stage, 7 PM'], ['driverpop', '🎧 Benny Box-Box, songs about the drivers · Turn 15 stage, 8 PM'],
    ['score', '🎻 The Apex Symphony Orchestra · Turn 15 stage, 9 PM']];
  shell.querySelector('#mu-list').innerHTML = groups.map(([k, h]) => `<div style="margin:14px 14px 8px;font:700 15px -apple-system,'Segoe UI',sans-serif;">${h}</div>` +
    SONGS.map((s, i) => s.style !== k ? '' : `<button type="button" class="mu-song" data-i="${i}">
      <span class="mu-ic" style="background:${ART[s.style]};">${ICON[s.style]}</span>
      <span style="flex:1;min-width:0;"><b style="font:700 15px sans-serif;">${esc(s.title)}</b> <span style="color:#8e8e93;font:500 12px sans-serif;">${fmt(s.seconds)}</span><br>
      <span style="color:#c7c7cc;font:500 12px sans-serif;">${esc(s.note)}</span></span></button>`).join('')).join('');
  shell.querySelectorAll('.mu-song').forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.i;
    if (i === S.idx && S.playing) pause(); else start(i, 0);
  }));
  shell.querySelector('#mu-play').addEventListener('click', () => API.toggle());
  shell.querySelector('#mu-next').addEventListener('click', () => API.next());
  shell.querySelector('#mu-prev').addEventListener('click', () => API.prev());
  shell.querySelector('#mu-rep').addEventListener('click', () => API.setRepeat(!S.repeat));
  const vr = shell.querySelector('#mu-vol'); vr.value = Math.round(vol() * 100);
  vr.addEventListener('input', () => API.setVolume(vr.value / 100));
  shell.querySelector('#mu-bar').addEventListener('click', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    API.seek(((e.clientX - r.left) / r.width) * song().seconds);
  });
}

function makeMini() {
  mini = document.createElement('div');
  mini.id = 'music-mini';
  mini.style.cssText = 'display:none;position:fixed;bottom:146px;right:16px;z-index:10000;align-items:center;gap:8px;padding:6px 6px 6px 14px;border-radius:22px;background:rgba(28,28,30,.92);color:#fff;font:600 14px sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.5);max-width:260px;';
  mini.innerHTML = `<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">♪ <span id="mm-t"></span></span>
    <button type="button" id="mm-p" title="Stop the music" style="border:none;border-radius:16px;width:32px;height:32px;background:#fa2d48;color:#fff;font-size:14px;cursor:pointer;flex:none;">⏸</button>`;
  mini.querySelector('#mm-p').addEventListener('click', (e) => { e.stopPropagation(); pause(); });
  document.body.appendChild(mini);
}

function refresh() {
  const sg = song();
  if (mini) {
    const phoneOpen = (document.getElementById('phone-overlay') || {}).style?.display === 'flex';
    mini.style.display = S.playing && !phoneOpen ? 'flex' : 'none';
    if (S.playing) mini.querySelector('#mm-t').textContent = S.live ? `🎤 LIVE · ${sg.title} · ${sg.artist}` : sg.title;
  }
  if (!shell || !shell.isConnected) return;
  const q = (s) => shell.querySelector(s);
  q('#mu-art').style.background = ART[sg.style]; q('#mu-art').textContent = ICON[sg.style];
  q('#mu-title').textContent = sg.title; q('#mu-artist').textContent = sg.artist;
  const p = pos();
  q('#mu-fill').style.width = `${(100 * p / sg.seconds).toFixed(1)}%`;
  q('#mu-pos').textContent = fmt(p); q('#mu-len').textContent = fmt(sg.seconds);
  q('#mu-play').textContent = S.playing ? '⏸' : '▶';
  const rep = q('#mu-rep'); rep.style.background = S.repeat ? '#fa2d48' : '#3a3a3c'; rep.style.color = '#fff';
  shell.querySelectorAll('.mu-song').forEach((b) => b.classList.toggle('on', +b.dataset.i === S.idx));
}

export function buildMusicApp() {
  window.__tcnm_music = API;
  if (window.TCNM) window.TCNM.music = API;
  makeMini();
  return {
    id: 'music', name: 'Music', icon: '🎵', title: '🎵 Music',
    bg: 'linear-gradient(160deg,#ff5a6e,#d1112d)',
    paint(content) {
      if (window.TCNM && !window.TCNM.music) window.TCNM.music = API;
      if (!shell) makeShell();
      if (!content.contains(shell)) { content.innerHTML = ''; content.appendChild(shell); }
      refresh();
    },
    close() { if (shell && shell.parentNode) shell.parentNode.removeChild(shell); refresh(); },
  };
}
