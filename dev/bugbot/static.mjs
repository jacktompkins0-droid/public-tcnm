// dev/bugbot/static.mjs — the bug bot's code scans: no browser, a few seconds.
// Each check returns a list of { check, file, line, msg, level } where level is 'bug' (fails the run) or 'warn'.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.(m?js)$/.test(e.name)) out.push(p);
  }
  return out;
}

const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;
// blank out comments and string/template contents so regexes only see code (keeps line numbers)
export function codeOnly(src) {
  let out = '', i = 0, n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') { out += ' '; i++; } continue; }
    if (c === '/' && d === '*') { while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; } out += '  '; i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      const q = c; out += q; i++;
      while (i < n && src[i] !== q) {
        if (src[i] === '\\') { out += '  '; i += 2; continue; }
        if (q === '`' && src[i] === '$' && src[i + 1] === '{') { // keep template expressions as code
          let depth = 1; out += '${'; i += 2;
          while (i < n && depth) { if (src[i] === '{') depth++; else if (src[i] === '}') depth--; out += depth ? src[i] : '}'; i++; }
          continue;
        }
        out += src[i] === '\n' ? '\n' : ' '; i++;
      }
      out += q; i++; continue;
    }
    out += c; i++;
  }
  return out;
}

function exportsOf(src) {
  const names = new Set(); let star = [];
  const code = src;
  for (const m of code.matchAll(/export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of code.matchAll(/export\s+(?:const|let|var)\s*\{([^}]*)\}\s*=/g)) for (const p of m[1].split(',')) { const n = p.split(':').pop().split('=')[0].trim(); if (n) names.add(n); }
  // export const a = 1, b = 2, c = f(x, y);  -> a, b, c (commas at bracket depth 0 only)
  for (const m of code.matchAll(/export\s+(?:const|let|var)\s+(?=[A-Za-z_$])/g)) {
    let i = m.index + m[0].length, depth = 0, start = i;
    const parts = [];
    for (; i < code.length; i++) {
      const c = code[i];
      if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) depth--;
      else if (depth === 0 && (c === ',' || c === ';' || (c === '\n' && !/[=,(\[{+\-*/?:&|]\s*$/.test(code.slice(start, i))))) { parts.push(code.slice(start, i)); start = i + 1; if (c !== ',') break; }
    }
    for (const p of parts) { const n = p.trim().match(/^([A-Za-z_$][\w$]*)\s*=/); if (n) names.add(n[1]); }
  }
  for (const m of code.matchAll(/export\s*\{([^}]*)\}(\s*from\s*['"]([^'"]+)['"])?/g)) for (const p of m[1].split(',')) { const n = p.trim().split(/\s+as\s+/).pop().trim(); if (n) names.add(n); }
  for (const m of code.matchAll(/export\s+default\b/g)) names.add('default');
  for (const m of code.matchAll(/export\s+\*\s+from\s*['"]([^'"]+)['"]/g)) star.push(m[1]);
  return { names, star };
}

// Every relative import points at a file that exists, and every named import is exported by it.
export function checkImports(root, files) {
  const out = [], cache = new Map();
  const exp = (f) => {
    if (cache.has(f)) return cache.get(f);
    const r = { names: new Set(), star: [] }; cache.set(f, r);
    if (!fs.existsSync(f)) return r;
    const e = exportsOf(codeOnlyKeepStrings(fs.readFileSync(f, 'utf8')));
    for (const n of e.names) r.names.add(n);
    for (const s of e.star) { const t = path.resolve(path.dirname(f), s); for (const n of exp(t).names) r.names.add(n); }
    return r;
  };
  for (const f of files) {
    const src = codeOnlyKeepStrings(fs.readFileSync(f, 'utf8'));
    for (const m of src.matchAll(/import\s+([^;'"`]*?)\s+from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const target = path.resolve(path.dirname(f), m[2]);
      const ln = lineOf(src, m.index), rel = path.relative(root, f);
      if (!fs.existsSync(target)) { out.push({ check: 'imports', file: rel, line: ln, level: 'bug', msg: `imports ${m[2]}, which does not exist` }); continue; }
      const br = m[1].match(/\{([\s\S]*)\}/);
      if (!br) continue;
      const have = exp(target).names;
      for (const p of br[1].split(',')) {
        const n = p.trim().split(/\s+as\s+/)[0].trim();
        if (n && !have.has(n)) out.push({ check: 'imports', file: rel, line: ln, level: 'bug', msg: `imports { ${n} } from ${m[2]}, which does not export it` });
      }
    }
  }
  return out;
}
// comments blanked, strings kept (import paths are strings)
function codeOnlyKeepStrings(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, (s) => s.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (s, a) => a + ' '.repeat(s.length - a.length));
}

export function checkSyntax(root, files) {
  const out = [];
  for (const f of files) {
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (r.status !== 0) out.push({ check: 'syntax', file: path.relative(root, f), line: 0, level: 'bug', msg: (r.stderr || '').split('\n').filter(Boolean).slice(0, 4).join(' | ') });
  }
  return out;
}

// Owner's rule: seeded random only. Files may opt a line out with a comment containing "bugbot-ok: random".
export function checkRandom(root, files, allow = []) {
  const out = [];
  for (const f of files) {
    const rel = path.relative(root, f);
    if (allow.some((a) => rel.startsWith(a))) continue;
    const raw = fs.readFileSync(f, 'utf8'), code = codeOnly(raw), rawLines = raw.split('\n');
    code.split('\n').forEach((l, i) => {
      if (/Math\.random\b/.test(l) && !/bugbot-ok:\s*random/.test(rawLines[i])) out.push({ check: 'random', file: rel, line: i + 1, level: 'warn', msg: 'Math.random() (use a seeded random: mulberry32 / fxRand in util.js)' });
    });
  }
  return out;
}

// Owner's rule: no snakes anywhere in the game. (The station Rattlesnake Flats keeps its name: Michael's call, 5 Dec 2026.)
export function checkSnakes(root, files) {
  const out = [];
  for (const f of files) {
    const raw = fs.readFileSync(f, 'utf8');
    raw.split('\n').forEach((l, i) => {
      if (/\b(snakes?|rattlesnakes?|serpents?|cobras?|pythons?|vipers?)\b/i.test(l) && !/no snakes?|never a snake|Rattlesnake Flats|bugbot-ok:\s*snake/i.test(l)) out.push({ check: 'snakes', file: path.relative(root, f), line: i + 1, level: 'warn', msg: 'mentions a snake: ' + l.trim().slice(0, 100) });
    });
  }
  return out;
}

// The same name declared twice at the top of one module (a merge leftover; the browser refuses the whole file).
export function checkDupTopLevel(root, files) {
  const out = [];
  for (const f of files) {
    const code = codeOnly(fs.readFileSync(f, 'utf8'));
    const seen = new Map();
    code.split('\n').forEach((l, i) => {
      const m = l.match(/^(?:export\s+)?(?:async\s+)?(?:function\*?|class|const|let)\s+([A-Za-z_$][\w$]*)/);
      if (!m) return;
      if (seen.has(m[1])) out.push({ check: 'duplicate', file: path.relative(root, f), line: i + 1, level: 'bug', msg: `${m[1]} is declared again (first on line ${seen.get(m[1])})` });
      else seen.set(m[1], i + 1);
    });
  }
  return out;
}

// Keys: which plain letter keys are read by keydown handlers in more than one file. Not always a bug
// (a key can mean different things in different places), so these are warnings, listed for a person to read.
export function checkKeys(root, files) {
  const by = new Map();
  for (const f of files) {
    const raw = fs.readFileSync(f, 'utf8'), rel = path.relative(root, f);
    for (const m of raw.matchAll(/(?:e|ev|event|k)\.(?:key|code)(?:\.toLowerCase\(\))?\s*===?\s*['"](Key[A-Z]|[a-zA-Z])['"]/g)) {
      const k = m[1].replace(/^Key/, '').toUpperCase();
      if (!by.has(k)) by.set(k, new Set());
      by.get(k).add(rel);
    }
  }
  const out = [];
  for (const [k, s] of [...by].sort()) if (s.size > 1) out.push({ check: 'keys', file: [...s].join(', '), line: 0, level: 'warn', msg: `key ${k} is read in ${s.size} files` });
  return out;
}

// Saves: localStorage keys that are read but never written anywhere (a save that can never load), or written and
// never read (a save nobody loads back).
export function checkSaves(root, files) {
  const reads = new Map(), writes = new Map(), dyn = [];
  for (const f of files) {
    const raw = fs.readFileSync(f, 'utf8'), rel = path.relative(root, f);
    for (const m of raw.matchAll(/localStorage\.(getItem|setItem|removeItem)\(\s*(['"`])([^'"`]+)\2/g)) {
      if (m[2] === '`' && m[3].includes('${')) { dyn.push(m[3]); continue; }
      const map = m[1] === 'getItem' ? reads : m[1] === 'setItem' ? writes : null;
      if (!map) continue;
      if (!map.has(m[3])) map.set(m[3], new Set());
      map.get(m[3]).add(`${rel}:${lineOf(raw, m.index)}`);
    }
    // const KEY = 'tcnm_x' style: count a constant used with get/setItem as both
    for (const m of raw.matchAll(/(?:const|let)\s+([A-Z_a-z][\w]*)\s*=\s*['"](tcnm[\w.-]*)['"]/g)) {
      const name = m[1], key = m[2];
      if (new RegExp(`getItem\\(\\s*${name}\\b`).test(raw)) { if (!reads.has(key)) reads.set(key, new Set()); reads.get(key).add(rel); }
      if (new RegExp(`setItem\\(\\s*${name}\\b`).test(raw)) { if (!writes.has(key)) writes.set(key, new Set()); writes.get(key).add(rel); }
    }
  }
  const out = [], dynHit = (k) => dyn.some((d) => k.startsWith(d.split('${')[0]));
  const allSrc = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  for (const [k, s] of reads) if (!writes.has(k) && !dynHit(k)) {
    // written through a helper (e.g. save('key', …)) if the key string appears elsewhere as a bare string
    const uses = allSrc.split(`'${k}'`).length + allSrc.split(`"${k}"`).length - 2;
    if (uses <= s.size) out.push({ check: 'saves', file: [...s][0], line: 0, level: 'warn', msg: `localStorage '${k}' is read but never written` });
  }
  for (const [k, s] of writes) if (!reads.has(k) && !dynHit(k)) {
    const uses = allSrc.split(`'${k}'`).length + allSrc.split(`"${k}"`).length - 2;
    if (uses <= s.size) out.push({ check: 'saves', file: [...s][0], line: 0, level: 'warn', msg: `localStorage '${k}' is written but never read back` });
  }
  return out;
}

// Element ids made twice by different files (two features fighting over one HTML element).
export function checkDomIds(root, files) {
  const by = new Map();
  for (const f of files) {
    const raw = fs.readFileSync(f, 'utf8'), rel = path.relative(root, f);
    for (const m of raw.matchAll(/\.id\s*=\s*['"]([\w-]+)['"]/g)) { if (!by.has(m[1])) by.set(m[1], new Set()); by.get(m[1]).add(rel); }
    for (const m of raw.matchAll(/<[a-z]+[^>]*\sid=["']([\w-]+)["']/g)) { if (!by.has(m[1])) by.set(m[1], new Set()); by.get(m[1]).add(rel); }
  }
  const out = [];
  for (const [id, s] of by) if (s.size > 1) out.push({ check: 'dom-ids', file: [...s].join(', '), line: 0, level: 'warn', msg: `element id "${id}" is created in ${s.size} files` });
  return out;
}
