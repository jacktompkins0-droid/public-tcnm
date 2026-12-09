// node dev/test-music.mjs — checks every song in the phone's Music app (src/musictracks.js):
// every chord and note parses, each melody bar fills exactly 4 beats, notes sit in a sensible range,
// every instrument named exists in phonemusic.js, and each song is between 1 and 4 minutes.
import { TRACKS, trackEvents, line } from '../src/musictracks.js';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/phonemusic.js', import.meta.url), 'utf8');
const INST = new Set([...src.matchAll(/^  (\w+)\(m, t, d, v, out\)/gm)].map((m) => m[1]));
let bad = 0; const fail = (s) => { bad++; console.log('FAIL', s); };
const ids = new Set();
for (const tr of TRACKS) {
  if (ids.has(tr.id)) fail('duplicate id ' + tr.id); ids.add(tr.id);
  tr.sections.forEach((sec, si) => {
    if (sec.mel) {
      if (sec.mel.length !== sec.bars.length) fail(`${tr.id} section ${si}: ${sec.mel.length} melody bars for ${sec.bars.length} chords`);
      sec.mel.forEach((b, bi) => { const L = line(b), sum = L.reduce((a, x) => a + x[2], 0); if (Math.abs(sum - 4) > 1e-9) fail(`${tr.id} s${si} bar ${bi}: ${sum} beats`); });
    }
  });
  const { events, seconds } = trackEvents(tr);
  for (const e of events) {
    if (!INST.has(e.inst)) { fail(`${tr.id}: no instrument ${e.inst}`); break; }
    if (!(e.d > 0) || !(e.v > 0 && e.v <= 1)) { fail(`${tr.id}: bad note ${JSON.stringify(e)}`); break; }
    if (!['tick', 'boom', 'hit', 'kick', 'snare', 'hat'].includes(e.inst) && (e.m < 24 || e.m > 100)) { fail(`${tr.id}: note ${e.m} out of range (${e.inst})`); break; }
  }
  if (seconds < 60 || seconds > 240) fail(`${tr.id}: ${seconds.toFixed(0)} s long`);
  const per = {}; for (const e of events) per[e.inst] = (per[e.inst] || 0) + 1;
  console.log(`${tr.title.padEnd(22)} ${tr.style.padEnd(7)} ${tr.bpm} bpm  ${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}  ${events.length} notes`, JSON.stringify(per));
}
console.log(bad ? `${bad} problem(s)` : 'all songs OK');
process.exit(bad ? 1 : 0);
