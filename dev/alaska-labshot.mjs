// dev/alaska-labshot.mjs — pictures of models in the lab pages (dev/lab.html, dev/alaska-lab.html), headless.
//
//   python3 -m http.server 8926 --bind 127.0.0.1          (in the repo root)
//   node dev/alaska-labshot.mjs --url http://127.0.0.1:8926/ --out /tmp/pics name=<lab page and query> [name=…]
//   e.g. 01-sd70mac='dev/lab.html?m=train&mod=alaska-stock&k=buildARRSD70MAC&stats=1'
// Waits for window.__labReady, saves <name>.png, prints what the page reports (triangle counts) and any page
// errors (exit code 1 if there were any).
import fs from 'node:fs';
import path from 'node:path';
import { launchChrome, sleep } from './perf/cdp.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1]; };
const base = arg('url', 'http://127.0.0.1:8926/'), out = arg('out', '.'), W = +arg('width', 1440), H = +arg('height', 810);
const shots = process.argv.slice(2).filter((a) => /^[\w.-]+=/.test(a)).map((a) => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; });
fs.mkdirSync(out, { recursive: true });
const chrome = await launchChrome({ width: W, height: H, debugPort: +arg('debug-port', 9486) });
const errors = [];
try {
  for (const [name, q] of shots) {
    const page = await chrome.newPage();
    await page.send('Page.enable'); await page.send('Runtime.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    page.on('Runtime.exceptionThrown', (p) => errors.push(name + ': ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text)));
    page.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error' || p.type === 'warning') errors.push(name + ': console.' + p.type + ': ' + p.args.map((a) => a.value ?? a.description ?? '').join(' ')); });
    await page.send('Page.navigate', { url: base + q });
    let ready = false;
    for (let i = 0; i < 300 && !ready; i++) { await sleep(200); ready = await page.eval('!!window.__labReady').catch(() => false); }
    if (!ready) errors.push(name + ': the lab page never became ready');
    await sleep(700);
    const info = await page.eval('JSON.stringify((window.LAB && window.LAB.tris) || window.LABSTATS || null)').catch(() => null);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(data, 'base64'));
    console.error('saved', name + '.png', info || '');
    await chrome.browser.send('Target.closeTarget', { targetId: page.targetId }).catch(() => {});
  }
} catch (e) { errors.push(String(e && e.stack || e)); }
finally { await chrome.close(); }
if (errors.length) { console.error('PAGE ERRORS (' + errors.length + '):'); for (const e of [...new Set(errors)].slice(0, 30)) console.error('  ' + String(e).slice(0, 500)); process.exit(1); }
console.error('no page errors');
