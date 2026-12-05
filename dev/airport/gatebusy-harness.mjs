// usage: node harness.mjs <script.js> [out.json]   — loads the game, runs the page script (async fn body, T = TCNM), prints result
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
const script = fs.readFileSync(process.argv[2], 'utf8');
const args = process.argv.slice(3);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + (e.stack || e.message).slice(0, 500)));
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); if (m.text().startsWith('##')) console.log(m.text()); });
await p.route('https://www.gstatic.com/**', (r) => {
  const u = r.request().url();
  const body = u.includes('firebase-app') ? 'export const initializeApp=()=>({});'
    : 'const f=()=>({});export const getDatabase=f,ref=f,set=async()=>{},update=async()=>{},remove=async()=>{},onValue=f,onChildAdded=f,onChildChanged=f,onChildRemoved=f,onDisconnect=()=>({remove(){},set(){},update(){}}),get=async()=>({exists:()=>false,val:()=>null}),push=f,child=f,serverTimestamp=f,off=f,runTransaction=async()=>({committed:false}),query=f,orderByChild=f,limitToLast=f,onChildMoved=f,goOffline=f,goOnline=f;';
  r.fulfill({ contentType: 'application/javascript', body });
});
const t0 = Date.now();
await p.goto('http://127.0.0.1:8931/?gfx=low&fresh', { waitUntil: 'domcontentloaded' });
await p.waitForSelector('[data-act=solo]', { timeout: 120000 });
await p.click('[data-act=solo]');
await p.waitForFunction(() => !document.getElementById('loading') && !!window.TCNM, null, { timeout: 600000, polling: 1000 });
console.error('loaded in', ((Date.now() - t0) / 1000).toFixed(0), 's');
p.setDefaultTimeout(0);
const res = await p.evaluate(`(async (ARGS) => { const T = window.TCNM; ${script} })(${JSON.stringify(args)})`);
if (res && res.pngs) { for (const [n, d] of Object.entries(res.pngs)) fs.writeFileSync(n, Buffer.from(d.split(',')[1], 'base64')); delete res.pngs; }
if (res && res.save) { fs.writeFileSync(res.save, JSON.stringify(res, null, 1)); }
console.log(typeof res === 'string' ? res : JSON.stringify(res, null, 1).slice(0, 6000));
if (errs.length) console.log('ERRORS', [...new Set(errs)].slice(0, 20));
await b.close();
