// dev/airport/run-side.mjs — the rides and the press-E things round the big airports (see side.js).
//
//   node dev/airport/session.mjs start
//   node dev/airport/run-side.mjs [--pics <dir>] [--out report.json]
//   node dev/airport/session.mjs stop
//
// Exit code 1 if anything failed or the page logged an error.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect, sleep } from '../perf/cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1]; };
const pics = arg('pics', null), outFile = arg('out', null);
const DEBUG = +(process.env.TCNM_DEBUG_PORT || 9525);

const list = await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json();
const t = list.find((x) => x.type === 'page' && x.url.includes(':8925'));
if (!t) throw new Error('no game page: run `node dev/airport/session.mjs start` first');
const p = await connect(t.webSocketDebuggerUrl);
const ev = (js) => p.eval(js, { timeout: 1200000 });
await ev(fs.readFileSync(path.join(here, 'lib.js'), 'utf8'));
await ev(fs.readFileSync(path.join(here, 'side.js'), 'utf8'));
await ev(`(AT.tidy(), TCNM.weatherFx.setSky('day'), 1)`);
if (pics) fs.mkdirSync(pics, { recursive: true });

const kinds = await ev('AT.sList()');
console.log('things at the big airports:', Object.entries(kinds).map(([k, n]) => `${k} ×${n}`).join(', '));

// [what, the call, picture name]
const RIDES = [
  ['Houston Skyway (Galveston airport)', `AT.sRide('skyway', '', 0)`, 'side-skyway'],
  ['Houston Skyway, back', `AT.sRide('skyway', '', 1)`, null],
  ['Galveston island ferry', `AT.sRide('islandferry', '', 0)`, 'side-island-ferry'],
  ['Galveston undersea subway', `AT.sRide('airportsubway', '', 0)`, 'side-undersea-subway'],
  ['Alpine Tram from Telluride', `AT.sRide('tram', '', 0)`, 'side-alpine-tram'],
  ['Alpine Tram, back', `AT.sRide('tram', '', 1)`, null],
  ['sky lift', `AT.sRide('skylift', '', 0)`, null],
  ['baggage stairs', `AT.sRide('bagstairs', '', 0)`, null],
];
const PRESS = ['controller', 'info', 'sleeppod', 'lounge10', 'lounge20', 'vending', 'carvend', 'legovend', 'cafe', 'news', 'gift', 'toys', 'lego', 'arcade', 'play', 'minif1', 'modellayout', 'f1', 'scuderia', 'souvenir'];

const fails = [], report = [];
const show = (what, r) => {
  const bad = r.fail && r.fail.length;
  console.log(`${bad ? 'FAIL' : ' ok '}  ${what}`);
  for (const k of ['prompt', 'modeAfterE', 'rideGameSec', 'moved', 'instant', 'stoppedAboard', 'offPrompt', 'from', 'to', 'at', 'opened', 'coins']) if (r[k] != null && r[k] !== false && r[k] !== 0) console.log(`        ${k}: ${typeof r[k] === 'string' ? r[k] : JSON.stringify(r[k])}`);
  for (const s of r.said || []) console.log(`        said: ${s}`);
  for (const f of r.fail || []) { console.log(`        FAIL: ${f}`); fails.push(`${what}: ${f}`); }
  report.push({ what, ...r });
};
for (const [what, js, shot] of RIDES) {
  let r; try { r = await ev(js); } catch (e) { r = { fail: ['the step itself failed: ' + e.message] }; }
  show(what, r);
  if (pics && shot) {
    await ev('AT.selfie(TCNM.rig.yaw + 0.6, 12, 5)').catch(() => {});
    await sleep(250);
    const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(pics, shot + '.png'), Buffer.from(data, 'base64'));
  }
}
for (const kind of process.argv.includes('--rides-only') ? [] : PRESS) {
  let r; try { r = await ev(`AT.sPress(${JSON.stringify(kind)}, '', 0)`); } catch (e) { r = { fail: ['the step itself failed: ' + e.message] }; }
  show('press E: ' + kind, r);
}
const errs = await ev('AT.errors()');
console.log(`\n${fails.length} failed, ${errs.length} page error(s)`);
for (const f of fails) console.log('  - ' + f);
for (const e of errs) console.log('  page error: ' + e);
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ when: new Date().toISOString(), report, fails, errors: errs }, null, 1));
p.close();
process.exit(fails.length || errs.length ? 1 : 0);
