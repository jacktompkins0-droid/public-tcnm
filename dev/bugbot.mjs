// dev/bugbot.mjs — the bug bot: one command that checks the whole game for bugs and writes a report.
//
//   node dev/bugbot.mjs                 code scans + every node test + the game loaded headless (about 10 min)
//   node dev/bugbot.mjs --quick         code scans + node tests only (under a minute, no browser)
//   node dev/bugbot.mjs --overlap       also runs dev/overlap-check.mjs (2 more minutes)
//   node dev/bugbot.mjs --only <name>   in the game, visit only teleport places whose name contains <name>
//
// What it checks:
//   1. code scans (dev/bugbot/static.mjs): every file parses; every import points at a real file and a real export;
//      no name declared twice in one file; the owner's rules (no snakes, seeded random only); saves read but never
//      written; keys and element ids used by more than one file (listed for a person to look at).
//   2. every dev/test-*.mjs that runs in node with no browser (Alaska, COTA race and weekend, F1 collection, music,
//      tickets, Turbo Attacks, train physics and coupling).
//   3. the game in headless Chrome (dev/peek.mjs + dev/bugbot/smoke.js): every place in the G teleport menu, every
//      phone app, the walking keys, an Apple Pay purchase, saves parse, every train in the roster builds, a game
//      minute of frames. Any page error or console.error fails it.
//   4. (--overlap) the overlap check: solids inside each other, buildings on track, roads through buildings.
// The report is printed and written to dev/bugbot/report.md. Exit 1 if anything is a bug, 0 if only warnings.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as S from './bugbot/static.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const has = (f) => process.argv.includes('--' + f);
const arg = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);
const findings = [];
const add = (list) => { for (const f of list) findings.push(f); };

// 1. code scans
log('code scans');
const files = S.walk(path.join(root, 'src'));
add(S.checkSyntax(root, files));
add(S.checkImports(root, files));
add(S.checkDupTopLevel(root, files));
add(S.checkSnakes(root, files));
add(S.checkRandom(root, files, ['src/gfx/precip.js']));   // raindrops: nobody can tell one from another
add(S.checkSaves(root, files));
add(S.checkKeys(root, files));
add(S.checkDomIds(root, files));

// 2. node tests (the ones that need a browser start with a game load; they are covered by step 3)
const BROWSER = new Set(['test-phoneapps.mjs', 'test-tpsearch.mjs']);
const SLOW = new Set(['test-alaska-ops.mjs', 'test-alaska-port.mjs', 'test-alaska-whittier.mjs']);
const tests = fs.readdirSync(here).filter((f) => /^test-.*\.mjs$/.test(f) && !BROWSER.has(f) && !(has('quick') && SLOW.has(f))).sort();
for (const t of tests) {
  log('node test ' + t);
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(here, t)], { cwd: root, encoding: 'utf8', timeout: 15 * 60 * 1000 });
  const secs = Math.round((Date.now() - t0) / 1000);
  if (r.status !== 0) add([{ check: 'node-test', file: 'dev/' + t, line: 0, level: 'bug', msg: `failed (exit ${r.status}, ${secs}s): ` + ((r.stdout || '') + (r.stderr || '')).split('\n').filter((l) => /FAIL|Error|not ok|✗/i.test(l)).slice(0, 5).join(' | ') }]);
  else findings.push({ check: 'node-test', file: 'dev/' + t, line: 0, level: 'pass', msg: `passed in ${secs}s` });
}

// 3. the game, headless
if (!has('quick')) {
  log('loading the game headless (a few minutes)');
  const out = path.join(here, 'bugbot', 'smoke-result.json');
  try { fs.rmSync(out); } catch (e) {}
  const smoke = arg('only') ? (() => { const f = path.join(here, 'bugbot', '.smoke-only.js'); fs.writeFileSync(f, `window.__bugbotOnly = ${JSON.stringify(arg('only'))};\n` + fs.readFileSync(path.join(here, 'bugbot', 'smoke.js'), 'utf8')); return f; })() : path.join(here, 'bugbot', 'smoke.js');
  const r = spawnSync(process.execPath, [path.join(here, 'peek.mjs'), smoke, '--out', out], { cwd: root, encoding: 'utf8', timeout: 40 * 60 * 1000, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, PEEK_LOG: '[bugbot]' } });
  if (!fs.existsSync(out)) add([{ check: 'game', file: 'index.html', line: 0, level: 'bug', msg: `the game did not load headless (exit ${r.status})` }]);
  else if (/crashed/.test(fs.readFileSync(out, 'utf8'))) add([{ check: 'game', file: 'page', line: 0, level: 'bug', msg: 'the page crashed during the visit (see the [bugbot] lines above for the last place and JS heap)' }]);
  else {
    const res = JSON.parse(fs.readFileSync(out, 'utf8'));
    for (const e of res.pageErrors || []) add([{ check: 'game', file: 'page', line: 0, level: 'bug', msg: 'page error: ' + String(e).slice(0, 300) }]);
    const x = res.result || {};
    if (x.error) add([{ check: 'game', file: 'dev/bugbot/smoke.js', line: 0, level: 'bug', msg: 'smoke run stopped: ' + x.error }]);
    for (const s of x.steps || []) {
      if (s.ok) findings.push({ check: 'game', file: s.what, line: 0, level: 'pass', msg: s.note ? JSON.stringify(s.note).slice(0, 120) : 'ok' });
      else add([{ check: 'game', file: s.what, line: 0, level: 'bug', msg: (s.err || []).join(' | ').slice(0, 600) }]);
    }
  }
}

// 4. overlap check
if (has('overlap')) {
  log('overlap check');
  const r = spawnSync(process.execPath, [path.join(here, 'overlap-check.mjs')], { cwd: root, encoding: 'utf8', timeout: 20 * 60 * 1000 });
  if (r.status === 0) findings.push({ check: 'overlap', file: 'dev/overlap-check.mjs', line: 0, level: 'pass', msg: 'clean' });
  else add([{ check: 'overlap', file: 'dev/overlap-check.mjs', line: 0, level: 'bug', msg: `exit ${r.status}: ` + (r.stdout || '').split('\n').slice(-15).join(' | ').slice(0, 1500) }]);
}

// report
const bugs = findings.filter((f) => f.level === 'bug'), warns = findings.filter((f) => f.level === 'warn'), passes = findings.filter((f) => f.level === 'pass');
const row = (f) => `- **${f.check}** \`${f.file}${f.line ? ':' + f.line : ''}\` ${f.msg}`;
const md = [`# Bug bot report (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC)`, '',
  `${bugs.length} bugs, ${warns.length} warnings, ${passes.length} checks passed.`, '',
  '## Bugs', ...(bugs.length ? bugs.map(row) : ['None.']), '',
  '## Warnings (look at these; not all are wrong)', ...(warns.length ? warns.map(row) : ['None.']), '',
  '## Passed', ...passes.map(row), ''].join('\n');
fs.writeFileSync(path.join(here, 'bugbot', 'report.md'), md);
console.log(md);
process.exit(bugs.length ? 1 : 0);
