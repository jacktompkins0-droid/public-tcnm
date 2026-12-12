// musictracks.js — the songs in the phone's 🎵 Music app (phonemusic.js). All of them are TCNM Railway's own
// music, written for the game: two racing themes in the style of a big film score (driving strings, low brass,
// big drums, a ticking clock) and two solo piano pieces in the style of a racing driver's piano music. None of
// them copies a real recording or melody. Two Italian songs ("racing team") were added for the Rosso Racing Lounge.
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

// racing team: our own Italian songs for the Rosso Racing Lounge (mandolin, accordion, guitar), not copies of any real tune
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

// The Turn 15 Fan Fest's night acts (cota-turn15-fest.js), made-up performers playing our own songs in three styles:
// a Texas country band (shuffle drums, strummed guitar, a pedal steel), a pop act who writes songs about the drivers
// (four-on-the-floor drums, a synth lead) and a film-score orchestra. None of it copies a real song or recording.
const LONESTAR_V = ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'];
const LONESTAR_V_MEL = [
  'B4:1 D5:1 G5:1.5 E5:.5', 'E5:1 G5:1 E5:1 C5:1', 'D5:1.5 B4:.5 G4:1 B4:1', 'A4:2 F#4:1 A4:1',
  'B4:1 D5:1 G5:1 A5:1', 'G5:1 E5:1 C5:1.5 E5:.5', 'D5:1 F#5:1 A5:1 F#5:1', 'G5:3 r:1'
];
const LONESTAR_C = ['C', 'G', 'D', 'Em', 'C', 'G', 'D', 'G'];
const LONESTAR_C_MEL = [
  'E5:1.5 G5:.5 C6:2', 'B5:1 G5:1 D5:2', 'A5:1.5 F#5:.5 D5:1 A5:1', 'G5:2 E5:2',
  'E5:1 G5:1 C6:1 E6:1', 'D6:2 B5:1 G5:1', 'A5:1 B5:1 A5:1 F#5:1', 'G5:3 r:1'
];
const HILLNIGHT_V = ['Am', 'F', 'C', 'G', 'Am', 'F', 'E', 'E'];
const HILLNIGHT_V_MEL = [
  'E5:2 C5:1 A4:1', 'C5:1.5 D5:.5 C5:2', 'E5:1 G5:1 E5:1 C5:1', 'D5:3 B4:1',
  'C5:1 E5:1 A5:2', 'A5:1 G5:1 F5:1 C5:1', 'B4:1.5 G#4:.5 B4:1 E5:1', 'E5:4'
];
const HILLNIGHT_C = ['F', 'G', 'C', 'Am', 'F', 'G', 'E', 'Am'];
const HILLNIGHT_C_MEL = [
  'A5:2 F5:1 C5:1', 'B5:2 G5:1 D5:1', 'C6:1.5 B5:.5 G5:2', 'A5:2 E5:2',
  'F5:1 A5:1 C6:1 A5:1', 'G5:1 B5:1 D6:2', 'B5:1 G#5:1 E5:1 D5:1', 'C5:1 B4:1 A4:2'
];
const RED16_V = ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'];
const RED16_V_MEL = [
  'A5:.5 A5:.5 C6:.5 A5:.5 G5:1 E5:1', 'F5:.5 F5:.5 A5:.5 F5:.5 E5:1 C5:1', 'E5:.5 G5:.5 C6:1 B5:.5 G5:.5 E5:1', 'D5:.5 G5:.5 B5:1 A5:1 G5:1',
  'A5:.5 A5:.5 C6:.5 A5:.5 G5:1 E5:1', 'F5:.5 A5:.5 C6:1 D6:1 C6:1', 'E6:1 D6:.5 C6:.5 G5:1 E5:1', 'D5:1 G5:1 B5:1 r:1'
];
const RED16_C = ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'];
const RED16_C_MEL = [
  'C6:1 A5:.5 C6:.5 F6:1 C6:1', 'D6:1 B5:.5 D6:.5 G6:1 D6:1', 'B5:1 G5:1 E5:1 G5:1', 'A5:2 E6:2',
  'F6:.5 E6:.5 C6:1 A5:1 C6:1', 'D6:.5 C6:.5 B5:1 G5:1 B5:1', 'C6:1 E6:1 G6:1 E6:1', 'C6:3 r:1'
];
const PAPAYA_V = ['D', 'A', 'Bm', 'G', 'D', 'A', 'Bm', 'A'];
const PAPAYA_V_MEL = [
  'F#5:.5 A5:.5 D6:1 C#6:.5 A5:.5 F#5:1', 'E5:.5 A5:.5 C#6:1 B5:.5 A5:.5 E5:1', 'D5:.5 F#5:.5 B5:1 A5:.5 F#5:.5 D5:1', 'G5:1 B5:1 D6:1 B5:1',
  'F#5:.5 A5:.5 D6:1 E6:1 F#6:1', 'E6:1 C#6:1 A5:1 E5:1', 'F#5:1 B5:1 D6:.5 C#6:.5 B5:1', 'A5:2 r:2'
];
const PAPAYA_C = ['G', 'A', 'F#m', 'Bm', 'G', 'A', 'D', 'D'];
const PAPAYA_C_MEL = [
  'B5:1 D6:1 G6:2', 'A5:1 C#6:1 E6:2', 'F#6:1 E6:1 C#6:1 A5:1', 'B5:2 F#5:2',
  'G5:.5 B5:.5 D6:1 G6:1 F#6:1', 'E6:1 C#6:1 A5:1 C#6:1', 'D6:1 F#6:1 A6:1 F#6:1', 'D6:3 r:1'
];
const T15_PROG = ['Cm', 'Ab', 'Eb', 'Bb', 'Cm', 'Ab', 'Fm', 'G'];
const T15_THEME = [
  'C5:1.5 D5:.5 Eb5:1 G5:1', 'Ab5:2 G5:1 Eb5:1', 'G5:1.5 F5:.5 Eb5:1 Bb5:1', 'F5:3 r:1',
  'C5:1.5 D5:.5 Eb5:1 G5:1', 'C6:2 Bb5:1 Ab5:1', 'Ab5:1 G5:1 F5:1 Ab5:1', 'G5:3 r:1'
];
const LIGHTS_PROG = ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'];
const LIGHTS_MEL = [
  'A5:2 G5:1 F5:1', 'E5:2 G5:2', 'F5:1 A5:1 D6:2', 'D6:1.5 C6:.5 Bb5:2',
  'A5:1 C6:1 F6:2', 'E6:2 C6:1 G5:1', 'F5:1 G5:1 Bb5:1 D6:1', 'C6:4'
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
    id: 'racing team', title: 'racing team', artist: 'Orchestra Rossa (TCNM Railway)', style: 'italian', bpm: 132,
    note: 'Our own happy Italian song for the Rosso Racing Lounge: mandolin, accordion and guitar.',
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
    id: 'sera-a-home base', title: 'Sera a home base', artist: 'Orchestra Rossa (TCNM Railway)', style: 'italian', bpm: 84,
    note: 'Our own slow Italian evening song: a mandolin over soft accordion.',
    sections: [
      { bars: ['D', 'A'], parts: ['mandoArp'] },
      { bars: SERA, mel: SERA_MEL, parts: ['mandoArp', 'mandoMel', 'accPad'] },
      { bars: SERA, mel: SERA_MEL, parts: ['mandoArp', 'accMel', 'gtrBass'] },
      { bars: SERA, mel: SERA_MEL, parts: ['mandoArp', 'mandoMel', 'mandoOct', 'accPad', 'gtrBass'] },
      { bars: ['D'], parts: ['italEnd'] },
    ],
  },
  // ---- the Turn 15 Fan Fest's night acts
  {
    id: 'lone-star-lap', title: 'Lone Star Lap', artist: 'Wade Callahan & the Hill Country Band', style: 'country', bpm: 104, act: 'country',
    note: 'A happy Texas shuffle: strummed guitar, a walking bass and a pedal steel. Live at Turn 15 at 7 PM.',
    sections: [
      { bars: ['G', 'C', 'D', 'G'], parts: ['strum', 'shuffle'] },
      { bars: LONESTAR_V, mel: LONESTAR_V_MEL, parts: ['strum', 'shuffle', 'walkBass', 'gtrMel'] },
      { bars: LONESTAR_C, mel: LONESTAR_C_MEL, parts: ['strum', 'shuffle', 'walkBass', 'steelMel'] },
      { bars: LONESTAR_V, mel: LONESTAR_V_MEL, parts: ['strum', 'shuffle', 'walkBass', 'steelMel', 'gtrMel'] },
      { bars: LONESTAR_C, mel: LONESTAR_C_MEL, parts: ['strum', 'shuffle', 'walkBass', 'steelMel', 'gtrOct', 'organ'] },
      { bars: LONESTAR_C, mel: LONESTAR_C_MEL, parts: ['strum', 'shuffle', 'walkBass', 'steelMel', 'gtrMel', 'organ'] },
      { bars: ['G'], parts: ['bandEnd'] },
    ],
  },
  {
    id: 'hill-country-night', title: 'Hill Country Night', artist: 'Wade Callahan & the Hill Country Band', style: 'country', bpm: 70, act: 'country',
    note: 'A slow, soulful country song under the stars, with a crying pedal steel.',
    sections: [
      { bars: ['Am', 'F'], parts: ['strumSlow'] },
      { bars: HILLNIGHT_V, mel: HILLNIGHT_V_MEL, parts: ['strumSlow', 'slowBeat', 'walkBass', 'gtrMel'] },
      { bars: HILLNIGHT_C, mel: HILLNIGHT_C_MEL, parts: ['strumSlow', 'slowBeat', 'walkBass', 'steelMel', 'organ'] },
      { bars: HILLNIGHT_V, mel: HILLNIGHT_V_MEL, parts: ['strumSlow', 'slowBeat', 'walkBass', 'steelMel'] },
      { bars: HILLNIGHT_C, mel: HILLNIGHT_C_MEL, parts: ['strumSlow', 'slowBeat', 'walkBass', 'steelMel', 'gtrOct', 'organ'] },
      { bars: ['Am'], parts: ['bandEnd'] },
    ],
  },
  {
    id: 'sixteen-in-red', title: 'Sixteen in Red', artist: 'Benny Box-Box', style: 'driverpop', bpm: 118, act: 'driverpop',
    note: 'A bouncy pop song about the red number 16 car. Benny writes a song for a driver every week. Live at 8 PM.',
    sections: [
      { bars: ['Am', 'F', 'C', 'G'], parts: ['pluckArp', 'popHat'] },
      { bars: RED16_V, mel: RED16_V_MEL, parts: ['popBeat', 'synthBass', 'pluckArp', 'leadMel'] },
      { bars: RED16_C, mel: RED16_C_MEL, parts: ['popBeat', 'synthBass', 'pad', 'leadMel', 'leadOct'] },
      { bars: ['F', 'G', 'Am', 'G'], parts: ['popHat', 'pad', 'rise'] },
      { bars: RED16_V, mel: RED16_V_MEL, parts: ['popBeat', 'synthBass', 'pluckArp', 'leadMel'] },
      { bars: RED16_C, mel: RED16_C_MEL, parts: ['popBeat', 'synthBass', 'pad', 'pluckArp', 'leadMel', 'leadOct'] },
      { bars: RED16_C, mel: RED16_C_MEL, parts: ['popBeat', 'synthBass', 'pad', 'pluckArp', 'leadMel', 'leadOct'] },
      { bars: ['C'], parts: ['popEnd'] },
    ],
  },
  {
    id: 'papaya-sunrise', title: 'Papaya Sunrise', artist: 'Benny Box-Box', style: 'driverpop', bpm: 124, act: 'driverpop',
    note: 'A sunny pop song about the orange cars, made for singing along in the crowd.',
    sections: [
      { bars: ['D', 'A', 'Bm', 'G'], parts: ['pluckArp', 'popHat'] },
      { bars: PAPAYA_V, mel: PAPAYA_V_MEL, parts: ['popBeat', 'synthBass', 'pluckArp', 'leadMel'] },
      { bars: PAPAYA_C, mel: PAPAYA_C_MEL, parts: ['popBeat', 'synthBass', 'pad', 'leadMel', 'leadOct'] },
      { bars: PAPAYA_V, mel: PAPAYA_V_MEL, parts: ['popBeat', 'synthBass', 'pluckArp', 'pad', 'leadMel'] },
      { bars: PAPAYA_C, mel: PAPAYA_C_MEL, parts: ['popBeat', 'synthBass', 'pad', 'pluckArp', 'leadMel', 'leadOct'] },
      { bars: PAPAYA_C, mel: PAPAYA_C_MEL, parts: ['popBeat', 'synthBass', 'pad', 'pluckArp', 'leadMel', 'leadOct'] },
      { bars: ['D'], parts: ['popEnd'] },
    ],
  },
  {
    id: 'turn-fifteen', title: 'Turn Fifteen', artist: 'The Apex Symphony Orchestra', style: 'score', bpm: 120, act: 'score',
    note: 'A big film-score piece for the hairpin: a ticking clock, driving strings, drums and brass. Live at 9 PM.',
    sections: [
      { bars: ['Cm', 'Cm', 'Ab', 'Ab'], parts: ['tick', 'drone', 'boom1'] },
      { bars: T15_PROG, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom2'] },
      { bars: T15_PROG, mel: T15_THEME, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom2', 'strings'] },
      { bars: T15_PROG, mel: T15_THEME, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom4', 'brass', 'rise'] },
      { bars: T15_PROG, mel: T15_THEME, parts: ['tick', 'ostinato', 'bass', 'pad', 'boom4', 'brass', 'strings', 'hit24'] },
      { bars: ['Cm', 'Cm'], parts: ['endHit'] },
    ],
  },
  {
    id: 'under-the-lights', title: 'Under the Lights', artist: 'The Apex Symphony Orchestra', style: 'score', bpm: 76, act: 'score',
    note: 'A slow, warm piece for strings and piano that grows into a big finish, for the end of the night.',
    sections: [
      { bars: ['F', 'C', 'Dm', 'Bb'], parts: ['pianoArp', 'softPad'] },
      { bars: LIGHTS_PROG, mel: LIGHTS_MEL, parts: ['pianoArp', 'softPad', 'pianoMel'] },
      { bars: LIGHTS_PROG, mel: LIGHTS_MEL, parts: ['pianoArp', 'pad', 'strings', 'boom1'] },
      { bars: LIGHTS_PROG, mel: LIGHTS_MEL, parts: ['pianoArp', 'pad', 'strings', 'brass', 'boom2'] },
      { bars: ['F'], parts: ['endHit'] },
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
      // the band parts (the Turn 15 night acts): drums, strummed guitar, walking bass, synth bass and plucks
      if (P.has('shuffle')) { add(t0, 'kick', 0, 0.3, 0.8); add(t0 + 2, 'kick', 0, 0.3, 0.7); add(t0 + 1, 'snare', 0, 0.2, 0.55); add(t0 + 3, 'snare', 0, 0.2, 0.6); for (let k = 0; k < 4; k++) { add(t0 + k, 'hat', 0, 0.08, 0.45); add(t0 + k + 2 / 3, 'hat', 0, 0.06, 0.3); } }
      if (P.has('slowBeat')) { add(t0, 'kick', 0, 0.4, 0.7); add(t0 + 2.5, 'kick', 0, 0.3, 0.5); add(t0 + 2, 'snare', 0, 0.3, 0.45); for (let k = 0; k < 8; k++) add(t0 + k * 0.5, 'hat', 0, 0.06, k % 2 ? 0.18 : 0.3); }
      if (P.has('popBeat')) { for (let k = 0; k < 4; k++) { add(t0 + k, 'kick', 0, 0.3, 0.85); add(t0 + k + 0.5, 'hat', 0, 0.1, 0.45); } add(t0 + 1, 'snare', 0, 0.25, 0.7); add(t0 + 3, 'snare', 0, 0.25, 0.7); }
      if (P.has('popHat')) for (let k = 0; k < 8; k++) add(t0 + k * 0.5, 'hat', 0, 0.06, k % 2 ? 0.4 : 0.2);
      if (P.has('strum') || P.has('strumSlow')) {          // down, down-up, up-down-up: six strokes a bar (slow: four)
        const ns = chordNotes(c, 52, 5), hits = P.has('strum') ? [[0, 1, 0.5], [1, 1, 0.4], [1.5, -1, 0.3], [2.5, -1, 0.3], [3, 1, 0.4], [3.5, -1, 0.3]] : [[0, 1, 0.45], [1.5, -1, 0.25], [2, 1, 0.35], [3, 1, 0.3]];
        for (const [b, dir, v] of hits) (dir > 0 ? ns : [...ns].reverse()).forEach((m, i) => add(t0 + b + i * 0.025, 'gtr', m, 0.9, v * 0.55));
      }
      if (P.has('walkBass')) { const r = rootAt(c, 36), f = r + 7 > 47 ? r - 5 : r + 7; add(t0, 'bass', r, 1, 0.75); add(t0 + 1, 'bass', f, 1, 0.55); add(t0 + 2, 'bass', r + 12 > 50 ? r : r + 12, 1, 0.6); add(t0 + 3, 'bass', f, 1, 0.55); }
      if (P.has('organ')) for (const m of chordNotes(c, 55, 3)) add(t0, 'organ', m, 4, 0.22);
      if (P.has('synthBass')) { const r = rootAt(c, 33); for (let k = 0; k < 8; k++) add(t0 + k * 0.5, 'bass', k % 4 === 3 ? r + 12 : r, 0.4, k % 2 ? 0.5 : 0.7); }
      if (P.has('pluckArp')) { const ns = chordNotes(c, 60, 4), pat = [0, 1, 2, 3, 2, 1, 2, 3]; for (let k = 0; k < 8; k++) add(t0 + k * 0.5, 'ost', ns[pat[k]], 0.35, 0.45); }
      if (P.has('bandEnd') && bi === 0) { chordNotes(c, 47, 6).forEach((m, i) => add(t0 + i * 0.03, 'gtr', m, 4, 0.5)); add(t0, 'kick', 0, 0.5, 0.9); add(t0, 'snare', 0, 0.8, 0.6); add(t0, 'bass', rootAt(c, 36), 4, 0.8); add(t0, 'steel', rootAt(c, 67), 4, 0.5); }
      if (P.has('popEnd') && bi === 0) { add(t0, 'kick', 0, 0.5, 0.9); for (const m of chordNotes(c, 55, 4)) add(t0, 'pad', m, 4, 0.45); add(t0, 'lead', rootAt(c, 72), 3, 0.5); add(t0, 'bass', rootAt(c, 33), 3, 0.8); }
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
        if (P.has('gtrMel')) add(t0 + bt, 'gtr', m - 12, d, 0.75);
        if (P.has('gtrOct')) add(t0 + bt, 'gtr', m, d, 0.4);
        if (P.has('steelMel')) add(t0 + bt, 'steel', m, d, 0.6);
        if (P.has('leadMel')) add(t0 + bt, 'lead', m, d, 0.6);
        if (P.has('leadOct')) add(t0 + bt, 'lead', m - 12, d, 0.3);
      }
    });
    bar0 += sec.bars.length;
  }
  ev.sort((a, b) => a.t - b.t);
  const beats = bar0 * 4 + 2;                  // two beats of ring-out at the end
  return { beats, seconds: beats * 60 / track.bpm, events: ev };
}
