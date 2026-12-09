// musictracks.js — the songs in the phone's 🎵 Music app (phonemusic.js). All of them are TCNM Railway's own
// music, written for the game: two racing themes in the style of a big film score (driving strings, low brass,
// big drums, a ticking clock) and two solo piano pieces in the style of a racing driver's piano music. None of
// them copies a real recording or melody. Two Italian songs ("Scuderia") were added for the Ferrari Lounge.
//
// Pure data and maths, no browser: `node dev/test-music.mjs` checks every track.
// trackEvents(track) -> { beats, seconds, events: [{ t (beats), inst, m (midi note), d (beats), v (0..1) }] }
//
// How a song is written here: a chord list per bar ('Dm', 'Bb', 'A', 'E7', 'G#dim'), a melody per bar as a
// string of note:beats ("D5:1.5 E5:.5 r:1" where r is a rest), and section functions that lay the
// instruments over those bars.

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'C4' = 60, 'A4' = 69, 'Bb3', 'F#5'
export function midi(s) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(s);
  if (!m) throw new Error('bad note ' + s);
  return 12 * (+m[3] + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7], dim: [0, 3, 6] };
// 'Dm' -> { root: pitch class 2, iv: [0,3,7] }
export function chord(s) {
  const m = /^([A-G])(#|b)?(.*)$/.exec(s);
  if (!m || !QUAL[m[3]]) throw new Error('bad chord ' + s);
  return { root: (NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12, iv: QUAL[m[3]] };
}
// the chord's root at or just above a given midi note
const rootAt = (c, low) => low + ((c.root - low) % 12 + 12) % 12;
// a melody string -> [[beat, midi|null, dur]]
export function line(str) {
  let t = 0; const out = [];
  for (const tok of str.trim().split(/\s+/)) {
    const [n, d] = tok.split(':'); const dur = +d;
    if (!(dur > 0)) throw new Error('bad length in ' + tok);
    out.push([t, n === 'r' ? null : midi(n), dur]); t += dur;
  }
  return out;
}

// ---------- the songs ----------
// Each song is a list of sections; each section is { bars: [chord names], mel: [melody strings] | null, parts: [...] }
// and the parts say which instruments play and how.

const PROG_A = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A'];
const LIGHTS_THEME = [
  'D5:1.5 E5:.5 F5:1 A5:1', 'Bb5:2 A5:1 F5:1', 'A5:1.5 G5:.5 F5:1 C6:1', 'G5:3 r:1',
  'D5:1.5 E5:.5 F5:1 A5:1', 'D6:2 C6:1 Bb5:1', 'Bb5:1 A5:1 G5:1 Bb5:1', 'A5:3 r:1'
];
const LAP_PROG = ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B'];
const LAP_THEME = [
  'E5:1 B4:.5 E5:.5 G5:1 F#5:1', 'E5:2 r:.5 G5:.5 A5:1', 'B5:1.5 A5:.5 G5:1 D5:1', 'F#5:3 r:1',
  'E5:1 B4:.5 E5:.5 G5:1 B5:1', 'C6:2 B5:1 A5:1', 'A5:1 G5:1 F#5:1 E5:1', 'D#5:3 r:1'
];
const HARBOUR_A = ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'E'];
const HARBOUR_A_MEL = [
  'E5:1.5 D5:.5 C5:1 B4:1', 'C5:1.5 A4:.5 A4:2', 'G4:1 C5:1 E5:1 G5:1', 'F5:1.5 E5:.5 D5:2',
  'E5:1.5 D5:.5 C5:1 E5:1', 'A5:2 G5:1 F5:1', 'E5:1 G5:1 C5:1.5 D5:.5', 'B4:3 r:1'
];
const HARBOUR_B = ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'E'];
const HARBOUR_B_MEL = [
  'A5:1.5 G5:.5 F5:1 E5:1', 'D5:1 E5:1 F5:1 G5:1', 'G5:1.5 E5:.5 B4:2', 'C5:1 E5:1 A5:2',
  'A5:1 C6:1 B5:1 A5:1', 'G5:1.5 F5:.5 D5:2', 'E5:1 D5:1 C5:1 B4:1', 'G#4:2 B4:2'
];
const RAIN_A = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A'];
const RAIN_A_MEL = [
  'A5:3 F5:1', 'D5:2 F5:1 E5:1', 'C5:3 A4:1', 'E5:2 G5:2',
  'F5:1 E5:1 D5:1 A5:1', 'Bb5:2 A5:1 G5:1', 'G5:1.5 F5:.5 E5:1 D5:1', 'C#5:4'
];
const RAIN_B = ['Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'F', 'A'];
const RAIN_B_MEL = [
  'D6:2 C6:1 Bb5:1', 'C6:1.5 Bb5:.5 A5:1 G5:1', 'A5:2 E5:2', 'F5:1 A5:1 D6:2',
  'D6:1 C6:1 Bb5:1 G5:1', 'E5:1 G5:1 C6:2', 'A5:1.5 G5:.5 F5:1 C5:1', 'E5:2 C#5:2'
];

// Scuderia: our own Italian songs for the Ferrari Lounge (mandolin, accordion, guitar), not copies of any real tune
const SCU_A = ['Am', 'Dm', 'G', 'C', 'F', 'Dm', 'E', 'Am'];
const SCU_A_MEL = [
  'E5:.5 A5:.5 A5:.5 B5:.5 C6:1 B5:.5 A5:.5', 'F5:.5 A5:.5 D6:1 C6:.5 B5:.5 A5:1', 'G5:.5 B5:.5 D6:.5 B5:.5 G5:1 F5:.5 G5:.5', 'E5:1.5 D5:.5 C5:1 r:1',
  'A5:.5 C6:.5 F6:1 E6:.5 D6:.5 C6:1', 'D6:.5 C6:.5 B5:.5 A5:.5 F5:1 A5:1', 'G#5:.5 A5:.5 B5:.5 D6:.5 C6:1 B5:1', 'A5:3 r:1'
];
const SCU_B = ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'E'];
const SCU_B_MEL = [
  'G5:1 E5:.5 G5:.5 C6:2', 'B5:1 G5:.5 B5:.5 D6:2', 'C6:.5 B5:.5 A5:.5 G5:.5 A5:1 E5:1', 'G5:1.5 F5:.5 E5:2',
  'F5:.5 G5:.5 A5:.5 C6:.5 F6:1 E6:1', 'E6:.5 D6:.5 C6:.5 G5:.5 E5:1 G5:1', 'F5:.5 A5:.5 D6:.5 C6:.5 B5:.5 A5:.5 F5:1', 'E5:.5 G#5:.5 B5:.5 E6:.5 D6:1 B5:1'
];
const SERA = ['D', 'Bm', 'G', 'A', 'D', 'Bm', 'Em', 'A'];
const SERA_MEL = [
  'F#5:2 A5:1 F#5:1', 'D5:3 F#5:1', 'G5:1 B5:1 D6:1 B5:1', 'A5:3 r:1',
  'F#5:1.5 G5:.5 A5:1 D6:1', 'B5:2 A5:1 F#5:1', 'G5:1 F#5:1 E5:1 C#5:1', 'D5:3 r:1'
];

export const TRACKS = [
  {
    id: 'lights-out', title: 'Lights Out', artist: 'TCNM Railway Orchestra', style: 'racing', bpm: 112,
    note: 'Our own racing theme: a ticking clock, driving strings, big drums and low brass.',
    sections: [
      { bars: ['Dm', 'Dm', 'Bb', 'Bb'], parts: ['tick', 'drone', 'boom1'] },
      { bars: PROG_A, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom2'] },
      { bars: PROG_A, mel: LIGHTS_THEME, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom2', 'brass'] },
      { bars: ['Bb', 'F', 'C', 'A'], mel: ['D5:4', 'C5:4', 'E5:4', 'C#5:4'], parts: ['tick', 'pianoArp', 'pad', 'pianoMel'] },
      { bars: PROG_A, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom2', 'rise'] },
      { bars: PROG_A, mel: LIGHTS_THEME, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom4', 'brass', 'strings', 'hit24'] },
      { bars: ['Dm', 'Dm'], parts: ['endHit'] },
    ],
  },
  {
    id: 'last-lap', title: 'Last Lap', artist: 'TCNM Railway Orchestra', style: 'racing', bpm: 136,
    note: 'Our own fast racing theme for the final lap: drums on every beat and a big brass tune.',
    sections: [
      { bars: ['Em', 'Em', 'C', 'C'], parts: ['tick16', 'boom4', 'drone'] },
      { bars: LAP_PROG, parts: ['tick', 'ostinato', 'bass', 'boom4', 'hit24'] },
      { bars: LAP_PROG, mel: LAP_THEME, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom4', 'hit24', 'brass'] },
      { bars: ['C', 'D', 'Em', 'B'], parts: ['tick16', 'pad', 'rise'] },
      { bars: LAP_PROG, mel: LAP_THEME, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom4', 'hit24', 'brass', 'strings'] },
      { bars: LAP_PROG, mel: LAP_THEME, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom4', 'hit24', 'brass', 'strings'] },
      { bars: ['Em', 'Em'], parts: ['endHit'] },
    ],
  },
  {
    id: 'harbour-morning', title: 'Harbour Morning', artist: 'TCNM Railway, solo piano', style: 'piano', bpm: 72,
    note: 'Our own gentle piano piece, like an early walk by the boats before a race.',
    sections: [
      { bars: ['Am', 'F'], parts: ['pianoArp'] },
      { bars: HARBOUR_A, mel: HARBOUR_A_MEL, parts: ['pianoArp', 'pianoMel'] },
      { bars: HARBOUR_B, mel: HARBOUR_B_MEL, parts: ['pianoArp', 'pianoMel'] },
      { bars: HARBOUR_A, mel: HARBOUR_A_MEL, parts: ['pianoArp', 'pianoMel', 'pianoOct'] },
      { bars: ['Am', 'F', 'Am'], mel: ['E5:4', 'C5:4', 'A4:4'], parts: ['pianoArp', 'pianoMel'] },
      { bars: ['Am'], parts: ['pianoEnd'] },
    ],
  },
  {
    id: 'rain-at-the-hairpin', title: 'Rain at the Hairpin', artist: 'TCNM Railway, solo piano', style: 'piano', bpm: 64,
    note: 'Our own slow piano piece for a rainy day at the track.',
    sections: [
      { bars: ['Dm', 'Bb'], parts: ['pianoArp'] },
      { bars: RAIN_A, mel: RAIN_A_MEL, parts: ['pianoArp', 'pianoMel'] },
      { bars: RAIN_B, mel: RAIN_B_MEL, parts: ['pianoArp', 'pianoMel', 'softPad'] },
      { bars: RAIN_A, mel: RAIN_A_MEL, parts: ['pianoArp', 'pianoMel'] },
      { bars: ['Dm'], parts: ['pianoEnd'] },
    ],
  },
  {
    id: 'scuderia', title: 'Scuderia', artist: 'Orchestra Rossa (TCNM Railway)', style: 'italian', bpm: 132,
    note: 'Our own happy Italian song for the Ferrari Lounge: mandolin, accordion and guitar.',
    sections: [
      { bars: ['Am', 'Dm', 'E', 'Am'], parts: ['oompah'] },
      { bars: SCU_A, mel: SCU_A_MEL, parts: ['oompah', 'accMel'] },
      { bars: SCU_B, mel: SCU_B_MEL, parts: ['oompah', 'mandoMel'] },
      { bars: SCU_A, mel: SCU_A_MEL, parts: ['oompah', 'mandoMel', 'accPad'] },
      { bars: SCU_B, mel: SCU_B_MEL, parts: ['oompah', 'accMel', 'mandoArp'] },
      { bars: SCU_A, mel: SCU_A_MEL, parts: ['oompah', 'mandoMel', 'accMel', 'strings'] },
      { bars: ['Am'], parts: ['italEnd'] },
    ],
  },
  {
    id: 'sera-a-maranello', title: 'Sera a Maranello', artist: 'Orchestra Rossa (TCNM Railway)', style: 'italian', bpm: 84,
    note: 'Our own slow Italian evening song: a mandolin over soft accordion.',
    sections: [
      { bars: ['D', 'A'], parts: ['mandoArp'] },
      { bars: SERA, mel: SERA_MEL, parts: ['mandoArp', 'mandoMel', 'accPad'] },
      { bars: SERA, mel: SERA_MEL, parts: ['mandoArp', 'accMel', 'gtrBass'] },
      { bars: SERA, mel: SERA_MEL, parts: ['mandoArp', 'mandoMel', 'mandoOct', 'accPad', 'gtrBass'] },
      { bars: ['D'], parts: ['italEnd'] },
    ],
  }
];

// ---------- turning a song into notes ----------
function chordNotes(c, low, count) {         // the chord stacked upward from its root at/above `low`
  const r = rootAt(c, low), out = [];
  for (let i = 0; out.length < count; i++) out.push(r + c.iv[i % c.iv.length] + 12 * Math.floor(i / c.iv.length));
  return out;
}

export function trackEvents(track) {
  const ev = [];
  const add = (t, inst, m, d, v) => ev.push({ t, inst, m, d, v });
  let bar0 = 0;
  for (const sec of track.sections) {
    const P = new Set(sec.parts);
    sec.bars.forEach((name, bi) => {
      const c = chord(name), t0 = (bar0 + bi) * 4;
      const n = sec.bars.length, lift = bi / Math.max(1, n - 1);       // 0 → 1 across the section
      if (P.has('tick')) for (let k = 0; k < 8; k++) add(t0 + k * 0.5, 'tick', 0, 0.1, k % 2 ? 0.35 : 0.6);
      if (P.has('tick16')) for (let k = 0; k < 16; k++) add(t0 + k * 0.25, 'tick', 0, 0.06, k % 4 ? 0.3 : 0.6);
      if (P.has('drone')) { add(t0, 'pad', rootAt(c, 38), 4, 0.5); add(t0, 'pad', rootAt(c, 38) + 7, 4, 0.35); }
      if (P.has('boom1')) add(t0, 'boom', 0, 2, 0.9);
      if (P.has('boom2')) { add(t0, 'boom', 0, 1.5, 0.9); add(t0 + 2, 'boom', 0, 1.5, 0.7); }
      if (P.has('boom4')) for (let k = 0; k < 4; k++) add(t0 + k, 'boom', 0, 0.9, k % 2 ? 0.65 : 0.9);
      if (P.has('hit24')) { add(t0 + 1, 'hit', 0, 0.3, 0.55); add(t0 + 3, 'hit', 0, 0.3, 0.55); }
      if (P.has('ostinato')) {                 // driving sixteenths: root, fifth, octave, third
        const r = rootAt(c, 50), pat = [0, 7, 12, 7, 0, 7, 12, c.iv[1] + 12];
        for (let k = 0; k < 16; k++) add(t0 + k * 0.25, 'ost', r + pat[k % 8], 0.22, k % 4 === 0 ? 0.75 : 0.5);
      }
      if (P.has('bass')) { const r = rootAt(c, 31); add(t0, 'bass', r, 1.5, 0.8); add(t0 + 1.5, 'bass', r, 0.5, 0.6); add(t0 + 2, 'bass', r + 12, 1, 0.6); add(t0 + 3, 'bass', r, 1, 0.7); }
      if (P.has('pad')) for (const m of chordNotes(c, 50, 4)) add(t0, 'pad', m, 4, 0.4);
      if (P.has('softPad')) for (const m of chordNotes(c, 55, 3)) add(t0, 'pad', m, 4, 0.18);
      if (P.has('rise')) add(t0, 'rise', rootAt(c, 62), 4, 0.25 + 0.5 * lift);
      if (P.has('pianoArp')) {                 // left hand: root, fifth, tenth, fifth, octave, fifth, tenth, fifth
        const r = rootAt(c, 40), third = c.iv[1], pat = [0, 7, 12 + third, 7, 12, 7, 12 + third, 19];
        for (let k = 0; k < 8; k++) add(t0 + k * 0.5, 'piano', r + pat[k], k === 0 ? 2.5 : 1.2, k === 0 ? 0.55 : 0.32);
      }
      if (P.has('pianoEnd')) { chordNotes(c, 45, 5).forEach((m, i) => add(t0 + i * 0.12, 'piano', m, 6, 0.45)); add(t0, 'piano', rootAt(c, 33), 6, 0.5); }
      if (P.has('endHit')) {
        if (bi === 0) { add(t0, 'boom', 0, 3, 1); add(t0, 'hit', 0, 0.6, 0.8); for (const m of chordNotes(c, 38, 6)) { add(t0, 'brass', m, 6, 0.5); add(t0, 'pad', m + 12, 7, 0.4); } }
      }
      if (P.has('oompah')) {                  // guitar bass on 1 and 3, accordion chord on 2 and 4
        const r = rootAt(c, 40); add(t0, 'gtr', r, 1, 0.7); add(t0 + 2, 'gtr', r + 7 > 52 ? r - 5 : r + 7, 1, 0.6);
        for (const b of [1, 3]) for (const m of chordNotes(c, 57, 3)) add(t0 + b, 'accordion', m, 0.55, 0.3);
      }
      if (P.has('gtrBass')) { const r = rootAt(c, 40); add(t0, 'gtr', r, 2, 0.6); add(t0 + 2, 'gtr', r + 7 > 52 ? r - 5 : r + 7, 2, 0.5); }
      if (P.has('accPad')) for (const m of chordNotes(c, 52, 3)) add(t0, 'accordion', m, 4, 0.18);
      if (P.has('mandoArp')) { const ns = chordNotes(c, 55, 4), pat = [0, 1, 2, 3, 2, 1, 2, 1]; for (let k = 0; k < 8; k++) add(t0 + k * 0.5, 'mando', ns[pat[k]], 0.3, k === 0 ? 0.42 : 0.28); }
      if (P.has('italEnd') && bi === 0) { chordNotes(c, 50, 4).forEach((m) => add(t0, 'accordion', m, 3, 0.35)); add(t0, 'gtr', rootAt(c, 40), 3, 0.7); add(t0, 'mando', rootAt(c, 69), 3, 0.5); }
      const mel = sec.mel && sec.mel[bi] ? line(sec.mel[bi]) : null;
      if (mel) for (const [bt, m, d] of mel) {
        if (m == null) continue;
        if (P.has('brass')) add(t0 + bt, 'brass', m - 12, d, 0.7);
        if (P.has('strings')) add(t0 + bt, 'strings', m, d, 0.45);
        if (P.has('pianoMel')) add(t0 + bt, 'piano', m, Math.max(d, 1), 0.62);
        if (P.has('accMel')) add(t0 + bt, 'accordion', m, d, 0.5);
        if (P.has('mandoMel')) add(t0 + bt, 'mando', m, d, 0.6);
        if (P.has('mandoOct')) add(t0 + bt, 'mando', m + 12, d, 0.25);
        if (P.has('pianoOct')) add(t0 + bt, 'piano', m + 12, Math.max(d, 1), 0.3);
      }
    });
    bar0 += sec.bars.length;
  }
  ev.sort((a, b) => a.t - b.t);
  const beats = bar0 * 4 + 2;                  // two beats of ring-out at the end
  return { beats, seconds: beats * 60 / track.bpm, events: ev };
}
