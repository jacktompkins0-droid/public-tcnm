// dev/perf/cdp.mjs — a very small Chrome DevTools Protocol client (node 22+, no packages to install).
// Used by measure.mjs. It starts its own Chrome with its own throwaway profile, so it never touches
// the browser you play in.
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export async function launchChrome({ width = 1440, height = 900, headless = true, debugPort = 9333 } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tcnm-perf-'));
  const args = [
    `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    '--enable-precise-memory-info', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist',
    `--window-size=${width},${height}`, '--js-flags=--expose-gc',
  ];
  if (headless) args.push('--headless=new');
  args.push('about:blank');
  const proc = spawn(CHROME, args, { stdio: 'ignore', detached: false });
  let version = null;
  for (let i = 0; i < 100 && !version; i++) {
    await sleep(150);
    try { version = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json(); } catch (e) {}
  }
  if (!version) throw new Error('Chrome did not start');
  const browser = await connect(version.webSocketDebuggerUrl);
  return {
    proc, profile, debugPort, version, browser,
    async newPage() {
      const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      const t = list.find(x => x.id === targetId);
      const page = await connect(t.webSocketDebuggerUrl);
      page.targetId = targetId;
      return page;
    },
    // resident memory of this Chrome's processes, by type (KB -> bytes). macOS `ps` RSS leaves out
    // compressed pages and most GPU-owned memory, so treat it as a floor; see footprint() below.
    memory() {
      const out = execSync('ps -axo pid=,rss=,command=', { maxBuffer: 1 << 26 }).toString().split('\n');
      const r = { renderer: 0, gpu: 0, browser: 0, other: 0, pids: {} };
      for (const line of out) {
        if (!line.includes(profile)) continue;
        const m = line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/);
        if (!m) continue;
        const type = (m[3].match(/--type=([\w-]+)/) || [])[1] || 'browser';
        const key = type === 'renderer' ? 'renderer' : type === 'gpu-process' ? 'gpu' : type === 'browser' ? 'browser' : 'other';
        // several idle helper renderers exist beside the game's tab: report the game's (the largest) on its own
        if (key === 'renderer') r.renderer = Math.max(r.renderer, +m[2] * 1024); else r[key] += +m[2] * 1024;
        if (key === 'renderer' || key === 'gpu') (r.pids[key] = r.pids[key] || []).push({ pid: +m[1], rss: +m[2] * 1024 });
      }
      return r;
    },
    // macOS "physical footprint" (what Activity Monitor's Memory column shows) for the biggest renderer and the GPU process
    footprint() {
      const mem = this.memory(), res = {};
      for (const key of ['renderer', 'gpu']) {
        const top = (mem.pids[key] || []).sort((a, b) => b.rss - a.rss)[0];
        if (!top) continue;
        try {
          const txt = execSync(`footprint ${top.pid} 2>/dev/null | head -40`).toString();
          const m = txt.match(/phys_footprint:\s*([\d.]+)\s*(KB|MB|GB)/) || txt.match(/Footprint:\s*([\d.]+)\s*(KB|MB|GB)/i);
          const peak = txt.match(/phys_footprint_peak:\s*([\d.]+)\s*(KB|MB|GB)/);
          const mult = { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 };
          if (m) res[key] = Math.round(+m[1] * mult[m[2]]);
          if (peak) res[key + 'Peak'] = Math.round(+peak[1] * mult[peak[2]]);
        } catch (e) {}
      }
      return res;
    },
    async close() {
      try { await browser.send('Browser.close'); } catch (e) {}
      await sleep(500);
      try { proc.kill('SIGKILL'); } catch (e) {}
      try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
    },
  };
}

export function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pending = new Map(), handlers = new Map();
    const api = {
      send(method, params = {}) {
        return new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej, method }); ws.send(JSON.stringify({ id: i, method, params })); });
      },
      on(event, fn) { (handlers.get(event) || handlers.set(event, []).get(event)).push(fn); },
      // run an expression in the page and hand back its value (promises are awaited)
      async eval(expression, { timeout = 60000 } = {}) {
        const r = await api.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout });
        if (r.exceptionDetails) throw new Error('page error: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
        return r.result.value;
      },
      close() { ws.close(); },
    };
    ws.onopen = () => resolve(api);
    ws.onerror = (e) => reject(new Error('websocket: ' + (e.message || e.type)));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id) {
        const p = pending.get(msg.id); pending.delete(msg.id);
        if (!p) return;
        if (msg.error) p.rej(new Error(p.method + ': ' + msg.error.message)); else p.res(msg.result);
      } else {
        // a crashed page (often out of memory) never answers: fail every waiting call instead of hanging for ever
        if (msg.method === 'Inspector.targetCrashed') { for (const p of pending.values()) p.rej(new Error(p.method + ': the page crashed (out of memory?)')); pending.clear(); }
        if (handlers.has(msg.method)) for (const fn of handlers.get(msg.method)) fn(msg.params);
      }
    };
  });
}

export const sleep = (ms) => new Promise(r => setTimeout(r, ms));
