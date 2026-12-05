// dev/airport/reload-test.mjs — what closing and reopening the game does to a ticket and a suitcase.
//
//   node dev/airport/session.mjs start
//   node dev/airport/reload-test.mjs [--pics <dir>]
//   node dev/airport/session.mjs stop
//
// The rule (src/tickets.js): tickets are not saved. A reload drops them cleanly; a suitcase that was checked in
// stays at that airport's bag drop and the desk hands it back; a suitcase on a claim belt is still on the belt.
// 1. San Antonio: buy a ticket, check the suitcase in, reload. Expect: no ticket, suitcase still checked at San
//    Antonio, security refuses you, the desk gives the suitcase back.
// 2. Buy again, fly to Austin, reload with the suitcase on the belt. Expect: it is still on the belt and you can take it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { connect, sleep } from '../perf/cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1]; };
const pics = arg('pics', null);
const DEBUG = +(process.env.TCNM_DEBUG_PORT || 9525);
if (pics) fs.mkdirSync(pics, { recursive: true });

let p = null;
async function attach() {
  const list = await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json();
  const t = list.find((x) => x.type === 'page' && x.url.includes(':8925'));
  if (!t) throw new Error('no game page: run `node dev/airport/session.mjs start` first');
  p = await connect(t.webSocketDebuggerUrl);
  for (const f of ['lib.js', 'trips.js']) await ev(fs.readFileSync(path.join(here, f), 'utf8'));
  await ev(`(AT.tidy(), TCNM.weatherFx.setSky('day'), 1)`);
}
const ev = (js) => p.eval(js, { timeout: 1200000 });
async function reload() {
  p.close();
  execFileSync('node', [path.join(here, 'session.mjs'), 'reload'], { stdio: 'ignore', timeout: 300000 });
  await attach();
}
const fails = [];
async function step(what, js, check) {
  let r; try { r = await ev(js); } catch (e) { r = { fail: ['the step itself failed: ' + e.message] }; }
  const extra = check ? check(r) : [];
  const bad = [...(r.fail || []), ...extra];
  console.log(`${bad.length ? 'FAIL' : ' ok '}  ${what}`);
  for (const k of ['tickets', 'suitcase', 'screened', 'pressed', 'prompt']) if (r[k] != null) console.log(`        ${k}: ${typeof r[k] === 'string' ? r[k] : JSON.stringify(r[k])}`);
  for (const t of r.toasts || []) console.log(`        said: ${t}`);
  for (const f of bad) { console.log(`        FAIL: ${f}`); fails.push(`${what}: ${f}`); }
  return r;
}
async function shot(name, view) {
  if (!pics) return;
  await ev(view).catch(() => {});
  await sleep(250);
  const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(pics, name + '.png'), Buffer.from(data, 'base64'));
}
const NEAR = (id) => `AT.vHub('${id}', [4, 2.3, 3.5], [-3, 1.3, -1])`;

await attach();
console.log('=== 1. reload with a ticket and a checked suitcase ===');
await step('arrive at San Antonio', `AT.tArrive('hub_sa')`);
await step('get a suitcase', `AT.tSuitcase('hub_sa')`);
await step('book San Antonio to Austin', `AT.tPhoneBook('hub_sa', 'hub_austin', 20)`);
await step('put the phone away', 'AT.tPhoneClose()');
await step('bag drop', `AT.tBagDrop('hub_sa')`);
await step('before the reload', 'AT.tState()', (r) => (r.tickets.length === 1 && r.suitcase.state === 'checked' ? [] : ['expected one ticket and a checked suitcase before the reload']));
await reload();
await step('after the reload', 'AT.tState()', (r) => [
  ...(r.tickets.length ? ['a ticket is still held after the reload (tickets are not meant to be saved)'] : []),
  ...(r.suitcase.state === 'checked' && r.suitcase.hub === 'hub_sa' ? [] : [`the checked suitcase is ${r.suitcase.state} at ${r.suitcase.hub} after the reload`]),
  ...(r.screened ? ['you are "through security" after a reload'] : []),
]);
await step('with no ticket now: desk, security and gate refuse', `(TCNM.bigAirportsFx.byId.hub_sa.lanes, AT.place(TCNM.bigAirportsFx.byId.hub_sa.terminalFront.x, TCNM.bigAirportsFx.byId.hub_sa.terminalFront.z), AT.frames(20), (() => { const c = TCNM.suitcase, s0 = { ...c }; c.state = 'none'; const r = AT.tNoTicket('hub_sa'); Object.assign(c, s0); return r; })())`);
await step('the desk hands the suitcase back', `AT.tBagBack('hub_sa')`);
await shot('reload-1-suitcase-handed-back', NEAR('hub_sa'));

console.log('=== 2. reload with the suitcase on the claim belt ===');
await step('book San Antonio to Austin again', `AT.tPhoneBook('hub_sa', 'hub_austin')`);
await step('put the phone away', 'AT.tPhoneClose()');
await step('bag drop', `AT.tBagDrop('hub_sa')`);
await step('security', `AT.tSecurity('hub_sa')`);
await step('gate', `AT.tGate('hub_sa')`);
await step('fly', 'AT.tFly()');
await step('before the reload', 'AT.tState()', (r) => (r.suitcase.state === 'belt' && r.suitcase.hub === 'hub_austin' ? [] : ['expected the suitcase on a belt at Austin']));
await reload();
await step('after the reload', 'AT.tState()', (r) => (r.suitcase.state === 'belt' && r.suitcase.hub === 'hub_austin' && !r.tickets.length ? [] : [`after the reload the suitcase is ${r.suitcase.state} at ${r.suitcase.hub}`]));
await step('walk in from the curb to baggage claim', `(TCNM.bigAirportsFx.byId.hub_austin.lanes, AT.place(TCNM.bigAirportsFx.byId.hub_austin.terminalFront.x, TCNM.bigAirportsFx.byId.hub_austin.terminalFront.z), AT.frames(20), AT.tClaim('hub_austin'))`);
await shot('reload-2-suitcase-still-on-the-belt', `AT.vHub('hub_austin', [6, 3, 5], [-2, 1.2, -2])`);
await step('take the suitcase', `AT.tGrab('hub_austin')`);

const errs = await ev('AT.errors()');
console.log(`\n${fails.length} failed step(s), ${errs.length} page error(s)`);
for (const f of fails) console.log('  - ' + f);
for (const e of errs) console.log('  page error: ' + e);
p.close();
process.exit(fails.length || errs.length ? 1 : 0);
