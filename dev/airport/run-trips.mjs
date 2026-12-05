// dev/airport/run-trips.mjs — the scripted airport trips: curb, ticket, bag drop, security, gate, flight, baggage claim.
//
//   node dev/airport/session.mjs start
//   node dev/airport/run-trips.mjs [--only austin-sa,connect] [--pics <dir>] [--out report.json]
//   node dev/airport/session.mjs stop
//
// Every step is done as a player does it: walking on the game's own floors and walls, pressing E on the prompt the
// game shows, clicking the phone's own buttons (see lib.js and trips.js). A step that is not as it should be is listed
// under FAIL; the exit code is 1 if any step failed or the page logged an error.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect, sleep } from '../perf/cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1]; };
const only = arg('only', null), pics = arg('pics', null), outFile = arg('out', null), sky = arg('sky', 'day');   // --sky auto: the clock runs
const DEBUG = +(process.env.TCNM_DEBUG_PORT || 9525);

// camera for a picture: offsets from the player in the airport's own frame (x toward the curb, z along the building)
const view = (id, cam, look) => `AT.vHub(${id.startsWith('AT.') ? id : JSON.stringify(id)}, ${JSON.stringify(cam)}, ${JSON.stringify(look)})`;
const H = { gal: 'hub_houston', aus: 'hub_austin', sa: 'hub_sa', tel: 'hub_telluride', asp: 'hub_aspen' };
const NEAR = [[4, 2.3, 3.5], [-3, 1.3, -1]];           // beside the player, looking airside (inside the building)
const CLAIM = [[6, 3, 5], [-2, 1.2, -2]], CURB = [[8, 3, 5], [-6, 2, -1]];
const SEC = [[7, 3.4, -5], [-2, 1.2, 1]];              // over the queue, looking at the lanes
const s = JSON.stringify;

// one ordinary trip: no ticket is refused, buy (phone or desk), bag drop, security, gate, fly, claim
function trip(name, from, to, how) {
  return { name, steps: [
    [`arrive at the curb of ${from}`, `AT.tArrive(${s(from)})`],
    ['get a suitcase at the souvenir shop', `AT.tSuitcase(${s(from)})`],
    ['with no ticket: desk, security and gate', `AT.tNoTicket(${s(from)})`, `${name}-1-no-ticket-at-gate`, view(from, ...NEAR)],
    how === 'desk'
      ? ['buy a ticket at the check-in desk', `AT.tDeskBook(${s(from)}, ${s(to)})`, `${name}-2-ticket-desk`, view(from, ...NEAR)]
      : ['book on the phone', `AT.tPhoneBook(${s(from)}, ${s(to)})`, `${name}-2-boarding-pass`, view(from, ...NEAR)],
    ['the boarding pass', `AT.tPass()`, `${name}-2b-boarding-pass`, null],
    ['put the phone away', 'AT.tPhoneClose()'],
    ['bag drop', `AT.tBagDrop(${s(from)})`, `${name}-3-bag-drop`, view(from, ...NEAR)],
    ['security', `AT.tSecurity(${s(from)})`, `${name}-4-security`, view(from, ...SEC)],
    ['walk to the gate and wait for boarding', `AT.tGate(${s(from)})`, `${name}-5-gate`, view(from, ...NEAR)],
    ['walk down the jet bridge, sit, fly, walk off', 'AT.tBridgeFly()', `${name}-6-arrived`, view(to, ...NEAR)],
    ['baggage claim', `AT.tClaim(${s(to)})`, `${name}-7-baggage-claim`, view(to, ...CLAIM)],
    ['take the suitcase and walk out', `AT.tGrab(${s(to)})`, `${name}-8-out-at-the-curb`, view(to, ...CURB)],
  ] };
}
// a connecting trip (the two mountain airports have no flight to each other): the suitcase is checked through,
// you stay airside at the airport where you change, and the second aeroplane waits for you
const VIA = 'AT.lastTickets[0].to';
const connecting = (name, from, to) => ({ name, steps: [
  [`arrive at the curb of ${from}`, `AT.tArrive(${s(from)})`],
  ['get a suitcase at the souvenir shop', `AT.tSuitcase(${s(from)})`],
  ['book the connecting trip on the phone', `AT.tPhoneBook(${s(from)}, ${s(to)})`, `${name}-1-two-boarding-passes`, null],
  ['put the phone away', 'AT.tPhoneClose()'],
  ['bag drop', `AT.tBagDrop(${s(from)})`],
  ['security', `AT.tSecurity(${s(from)})`],
  ['walk to the gate and wait for boarding', `AT.tGate(${s(from)})`],
  ['board and fly the first flight', 'AT.tFly()'],
  ['at the airport where you change', `AT.tConnect(${VIA})`, `${name}-2-changing-aeroplanes`, view(VIA, ...NEAR)],
  ['walk to the next gate and wait for boarding', `AT.tGate(${VIA})`, `${name}-3-second-gate`, view(VIA, ...NEAR)],
  ['board and fly the second flight', 'AT.tFly()', `${name}-4-arrived`, view(to, ...NEAR)],
  ['baggage claim', `AT.tClaim(${s(to)})`, `${name}-5-baggage-claim`, view(to, ...CLAIM)],
  ['take the suitcase and walk out', `AT.tGrab(${s(to)})`],
] });
// Austin to New York and back. New York has one gate and no bag drop or claim hall.
const NYCAM = 'AT.selfie(TCNM.rig.yaw + 0.5, 9, 3.5)';
const newYork = { name: 'austin-newyork-austin', steps: [
  ['arrive at the curb of hub_austin', `AT.tArrive('hub_austin')`],
  ['get a suitcase at the souvenir shop', `AT.tSuitcase('hub_austin')`],
  ['book Austin to New York on the phone', `AT.tPhoneBook('hub_austin', 'ny')`, 'newyork-1-boarding-pass', null],
  ['put the phone away', 'AT.tPhoneClose()'],
  ['bag drop', `AT.tBagDrop('hub_austin')`],
  ['security', `AT.tSecurity('hub_austin')`],
  ['walk to the gate and wait for boarding', `AT.tGate('hub_austin')`, 'newyork-2-austin-gate', view(H.aus, ...NEAR)],
  ['walk down the jet bridge and fly to New York', 'AT.tBridgeFly()', 'newyork-3-arrived-in-new-york', NYCAM],
  ['in New York: on the ground, suitcase with you', 'AT.tNyArrived()'],
  ['New York with no ticket: security and the aeroplane', 'AT.tNyNoTicket()', 'newyork-4-no-ticket', NYCAM],
  ['a suitcase in hand (put there by the test)', `(() => { const c = TCNM.suitcase; c.items.push('city:AUSTIN'); c.state = 'carry'; c.hub = null; return { fail: [], suitcase: c.state }; })()`],
  ['book New York to Austin on the phone', `AT.tPhoneBook('ny', 'hub_austin')`],
  ['put the phone away', 'AT.tPhoneClose()'],
  ['New York security, suitcase in hand', 'AT.tNySecurity()'],
  ['the New York gate', 'AT.tNyGate()', 'newyork-5-new-york-gate', NYCAM],
  ['board and fly to Austin', 'AT.tFly()', 'newyork-6-back-in-austin', view(H.aus, ...NEAR)],
  ['baggage claim', `AT.tClaim('hub_austin')`, 'newyork-7-baggage-claim', view(H.aus, ...CLAIM)],
  ['take the suitcase and walk out', `AT.tGrab('hub_austin')`],
] };
// Galveston's far concourse: a ticket from a B gate, reached on foot through the link (no suitcase)
const bGate = { name: 'galveston-b-gate', steps: [
  ['arrive at the curb of hub_houston', `AT.tArrive('hub_houston')`],
  ['a ticket for a flight from a B gate', `AT.tBookGate('hub_houston', 'B')`],
  ['security', `AT.tSecurity('hub_houston')`],
  ['walk out to the B gate and wait for boarding', `AT.tGate('hub_houston')`, 'galveston-b-gate-1-at-the-gate', view(H.gal, ...NEAR)],
  ['board and fly', 'AT.tFly()', 'galveston-b-gate-2-arrived', view('AT.lastTickets[0].to', ...NEAR)],
] };
const TRIPS = [
  trip('austin-sa', H.aus, H.sa, 'phone'),
  trip('sa-galveston', H.sa, H.gal, 'desk'),
  trip('galveston-telluride', H.gal, H.tel, 'phone'),
  trip('telluride-austin', H.tel, H.aus, 'desk'),
  trip('aspen-galveston', H.asp, H.gal, 'phone'),
  trip('austin-aspen', H.aus, H.asp, 'desk'),
  connecting('connect-aspen-telluride', H.asp, H.tel),
  newYork,
  bGate,
];

async function page() {
  const list = await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json();
  const t = list.find((x) => x.type === 'page' && x.url.includes(':8925'));
  if (!t) throw new Error('no game page: run `node dev/airport/session.mjs start` first');
  return connect(t.webSocketDebuggerUrl);
}

const p = await page();
const ev = (js) => p.eval(js, { timeout: 1200000 });
await ev(fs.readFileSync(path.join(here, 'lib.js'), 'utf8'));
await ev(fs.readFileSync(path.join(here, 'trips.js'), 'utf8'));
await ev(`(AT.tidy(), TCNM.weatherFx.setSky(${JSON.stringify(sky)}), 1)`);
if (pics) fs.mkdirSync(pics, { recursive: true });

const report = [], fails = [];
for (const t of TRIPS) {
  if (only && !only.split(',').some((o) => t.name.includes(o))) continue;
  console.log(`\n=== ${t.name} ===`);
  const rows = [];
  for (const [what, js, shot, vw] of t.steps) {
    let r;
    try { r = await ev(js); } catch (e) { r = { fail: ['the step itself failed: ' + e.message] }; }
    rows.push({ what, ...r });
    const bad = r.fail && r.fail.length;
    console.log(`${bad ? 'FAIL' : ' ok '}  ${what}`);
    for (const w of r.walks || []) console.log(`        walked to ${w}`);
    for (const k of ['pressed', 'desk', 'title', 'gate', 'early', 'prompt', 'panel', 'plane', 'next', 'suitcase', 'tickets', 'pass', 'flightGameSec', 'highestOverGround', 'lowestOverGround', 'landedAt', 'at']) if (r[k]) console.log(`        ${k}: ${typeof r[k] === 'string' ? r[k] : JSON.stringify(r[k])}`);
    for (const tx of r.toasts || []) console.log(`        said: ${tx}`);
    for (const f of r.fail || []) { console.log(`        FAIL: ${f}`); fails.push(`${t.name} / ${what}: ${f}`); }
    if (pics && shot) {
      if (vw) await ev(vw).catch((e) => console.log('        (view failed: ' + e.message + ')'));
      await sleep(250);
      const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(pics, shot + '.png'), Buffer.from(data, 'base64'));
    }
    if (bad && /could not walk|did not board|no ticket after|wrong airport|not on a belt here|ticket was dropped/.test(r.fail.join(' '))) { console.log('        (the rest of this trip is skipped)'); break; }
  }
  report.push({ trip: t.name, steps: rows });
}
const errs = await ev('AT.errors()');
console.log(`\n${fails.length} failed step(s), ${errs.length} page error(s)`);
for (const f of fails) console.log('  - ' + f);
for (const e of errs) console.log('  page error: ' + e);
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ when: new Date().toISOString(), report, fails, errors: errs }, null, 1));
p.close();
process.exit(fails.length || errs.length ? 1 : 0);
