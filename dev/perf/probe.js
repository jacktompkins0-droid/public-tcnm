// dev/perf/probe.js — injected into the page by measure.mjs BEFORE any of the game's own scripts run.
// It changes no game file. It listens to things the game already does:
//   • every loading-screen message (window.__loadStatus) gets a time stamp and a memory reading, which
//     splits the world build into the game's own ~60 named steps;
//   • the menu appearing and the loading screen being removed mark "menu" and "first playable frame";
//   • (opts.canvas) every <canvas> made is remembered weakly, to total the pixels still held;
//   • (opts.gl) WebGL allocations are tallied: vertex buffers, textures, render targets, renderbuffers;
//   • (opts.walk) the scene is walked at each loading step to total geometry and texture bytes.
// Results are read back from window.__perf.
(() => {
  const O = window.__PERF_OPTS || {};
  const now = () => performance.now();
  const P = window.__perf = { opts: O, status: [], marks: {}, overhead: 0, canvases: [], canvasMade: 0, scenes: [], errors: [] };
  try { performance.setResourceTimingBufferSize(3000); } catch (e) {}
  window.addEventListener('error', (e) => P.errors.push(String(e.message || e)));
  window.addEventListener('unhandledrejection', (e) => P.errors.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));

  // ---- canvases ---------------------------------------------------------------------------------
  // (opts.canvasWho) which line of the game made each canvas: the first two frames of the stack outside this file
  const who = () => String(new Error().stack).split('\n').slice(3, 5).map(l => (l.match(/\/src\/([^)\s]+?):\d+\)?$/) || l.match(/([^/\s]+:\d+):\d+\)?$/) || [0, l.trim()])[1].replace(/:(\d+)$/, ':$1')).join(' < ');
  if (O.canvas) {
    const ce = Document.prototype.createElement;
    Document.prototype.createElement = function (tag, ...rest) {
      const el = ce.call(this, tag, ...rest);
      if (typeof tag === 'string' && tag.toLowerCase() === 'canvas') { P.canvases.push(new WeakRef(el)); P.canvasMade++; if (O.canvasWho) el.__who = who(); }
      return el;
    };
    if (window.OffscreenCanvas) {
      const OC = window.OffscreenCanvas;
      window.OffscreenCanvas = class extends OC { constructor(w, h) { super(w, h); P.canvases.push(new WeakRef(this)); P.canvasMade++; } };
    }
  }
  const canvasTally = () => {
    let alive = 0, bytes = 0, big = 0;
    for (const r of P.canvases) { const c = r.deref(); if (!c) continue; alive++; const b = c.width * c.height * 4; bytes += b; if (b >= 4 << 20) big++; }
    return { made: P.canvasMade, alive, bytes, big };
  };
  P.canvasTally = canvasTally;
  // bytes of canvas still alive, by the line that made it (needs opts.canvasWho)
  P.canvasBy = () => {
    const m = {};
    for (const r of P.canvases) { const c = r.deref(); if (!c) continue; const k = c.__who || '?'; (m[k] = m[k] || { n: 0, bytes: 0 }); m[k].n++; m[k].bytes += c.width * c.height * 4; }
    return Object.entries(m).map(([k, v]) => ({ who: k, ...v })).sort((a, b) => b.bytes - a.bytes).slice(0, 60);
  };
  P.canvasSizes = () => {
    const m = {};
    for (const r of P.canvases) { const c = r.deref(); if (!c) continue; const k = c.width + 'x' + c.height; (m[k] = m[k] || { n: 0, bytes: 0 }); m[k].n++; m[k].bytes += c.width * c.height * 4; }
    return Object.entries(m).map(([k, v]) => ({ size: k, ...v })).sort((a, b) => b.bytes - a.bytes).slice(0, 25);
  };

  // ---- WebGL allocations ------------------------------------------------------------------------
  const G = P.gl = { bufBytes: 0, bufs: 0, texBytes: 0, texs: 0, rtBytes: 0, rts: 0, rbBytes: 0, rbs: 0 };
  if (O.gl && window.WebGL2RenderingContext) {
    const W = WebGL2RenderingContext.prototype;
    const BPP = {
      0x8058: 4, 0x8C43: 4, 0x1908: 4, 0x8051: 4, 0x1907: 4, 0x8C41: 4, 0x881A: 8, 0x8814: 16, 0x881B: 8, 0x8815: 12,
      0x8229: 1, 0x822B: 2, 0x822D: 2, 0x822E: 4, 0x822F: 4, 0x8230: 8, 0x8C3A: 4, 0x8C3D: 4,
      0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x1902: 4, 0x84F9: 4, 0x1909: 1, 0x190A: 2, 0x1903: 1, 0x1906: 1,
    };
    const bpp = (f) => BPP[f] || 4;
    const st = { buf: {}, unit: 0, tex: {}, rb: null };
    const bufSize = new WeakMap(), texInfo = new WeakMap(), rbSize = new WeakMap();
    const wrap = (name, fn) => { const orig = W[name]; if (!orig) return; W[name] = function (...a) { try { fn.apply(this, a); } catch (e) {} return orig.apply(this, a); }; };
    const texKey = (target) => (target >= 0x8515 && target <= 0x851A) ? 0x8513 : target;
    const curTex = (target) => st.tex[st.unit + ':' + texKey(target)];
    const setTex = (tex, target, bytes, isRT) => {
      if (!tex) return;
      let i = texInfo.get(tex);
      if (!i) { i = { bytes: 0, rt: true, faces: {} }; texInfo.set(tex, i); G.rts++; }
      const cube = target >= 0x8515 && target <= 0x851A;
      const old = i.bytes;
      if (cube) { i.faces[target] = bytes; i.bytes = Object.values(i.faces).reduce((a, b) => a + b, 0); } else i.bytes = bytes;
      if (i.rt) G.rtBytes += i.bytes - old; else G.texBytes += i.bytes - old;
      if (!isRT) markUploaded(tex);
    };
    const markUploaded = (tex) => {
      const i = tex && texInfo.get(tex);
      if (!i || !i.rt) return;
      i.rt = false; G.rts--; G.texs++; G.rtBytes -= i.bytes; G.texBytes += i.bytes;
    };
    wrap('bindBuffer', (t, b) => { st.buf[t] = b; });
    wrap('bufferData', function (t, d) {
      const b = st.buf[t]; if (!b) return;
      const n = typeof d === 'number' ? d : (d && d.byteLength) || 0;
      if (!bufSize.has(b)) G.bufs++;
      G.bufBytes += n - (bufSize.get(b) || 0); bufSize.set(b, n);
    });
    wrap('deleteBuffer', (b) => { if (b && bufSize.has(b)) { G.bufBytes -= bufSize.get(b); G.bufs--; bufSize.delete(b); } });
    wrap('activeTexture', (u) => { st.unit = u; });
    wrap('bindTexture', (t, x) => { st.tex[st.unit + ':' + t] = x; });
    wrap('texImage2D', function (target, level, ifmt, a, b, c, d, e, src) {
      if (level !== 0) return;
      let w, h, s;
      if (arguments.length >= 9) { w = a; h = b; s = src; } else { s = c; w = (s && (s.videoWidth || s.width)) || 0; h = (s && (s.videoHeight || s.height)) || 0; }
      setTex(curTex(target), target, w * h * bpp(ifmt), s == null);
    });
    wrap('texStorage2D', (target, levels, ifmt, w, h) => {
      setTex(curTex(target), target, w * h * bpp(ifmt) * (levels > 1 ? 4 / 3 : 1) * (target === 0x8513 ? 6 : 1), true);
    });
    wrap('texStorage3D', (target, levels, ifmt, w, h, dd) => { setTex(curTex(target), target, w * h * dd * bpp(ifmt) * (levels > 1 ? 4 / 3 : 1), true); });
    wrap('texImage3D', (target, level, ifmt, w, h, dd) => { if (level === 0) setTex(curTex(target), target, w * h * dd * bpp(ifmt), true); });
    wrap('texSubImage2D', (target) => { markUploaded(curTex(target)); });
    wrap('texSubImage3D', (target) => { markUploaded(curTex(target)); });
    wrap('generateMipmap', (target) => {
      const tex = curTex(target), i = tex && texInfo.get(tex);
      if (!i || i.mip) return;
      i.mip = true; const add = i.bytes / 3; i.bytes += add; if (i.rt) G.rtBytes += add; else G.texBytes += add;
    });
    wrap('deleteTexture', (tex) => {
      const i = tex && texInfo.get(tex); if (!i) return;
      if (i.rt) { G.rtBytes -= i.bytes; G.rts--; } else { G.texBytes -= i.bytes; G.texs--; }
      texInfo.delete(tex);
    });
    wrap('bindRenderbuffer', (t, r) => { st.rb = r; });
    const rbSet = (bytes) => { const r = st.rb; if (!r) return; if (!rbSize.has(r)) G.rbs++; G.rbBytes += bytes - (rbSize.get(r) || 0); rbSize.set(r, bytes); };
    wrap('renderbufferStorage', (t, ifmt, w, h) => rbSet(w * h * bpp(ifmt)));
    wrap('renderbufferStorageMultisample', (t, samples, ifmt, w, h) => rbSet(w * h * bpp(ifmt) * Math.max(1, samples)));
    wrap('deleteRenderbuffer', (r) => { if (r && rbSize.has(r)) { G.rbBytes -= rbSize.get(r); G.rbs--; rbSize.delete(r); } });
  }

  // ---- scene walk -------------------------------------------------------------------------------
  const geoBytes = (g) => {
    let n = 0;
    for (const k in g.attributes) { const a = g.attributes[k]; const arr = a.array || (a.data && a.data.array); if (arr) n += arr.byteLength; }
    if (g.index && g.index.array) n += g.index.array.byteLength;
    return n;
  };
  const texBytes = (t) => {
    // (a texture painted only when the card asks for it, src/coachkit.js, says its size here: reading its image would make it paint)
    const late = t.userData && t.userData.late;
    if (late) return { bytes: late.width * late.height * 4 * 4 / 3, kind: 'late', w: late.width, h: late.height };
    const img = t.image; if (!img) return { bytes: 0, kind: 'none' };
    let w = img.videoWidth || img.width || 0, h = img.videoHeight || img.height || 0, kind = 'image', bytes;
    if (Array.isArray(img)) { kind = 'cube'; w = img[0] && img[0].width || 0; h = img[0] && img[0].height || 0; bytes = w * h * 4 * img.length; }
    else if (img.data && img.data.byteLength != null) { kind = 'data'; bytes = img.data.byteLength; }
    else {
      const tag = (img.tagName || img.constructor && img.constructor.name || '').toUpperCase();
      if (tag.includes('CANVAS')) kind = 'canvas'; else if (tag.includes('VIDEO')) kind = 'video';
      bytes = w * h * 4;
    }
    if (t.isRenderTargetTexture) kind = 'target';
    const mip = t.generateMipmaps !== false && t.minFilter !== 1003 && t.minFilter !== 1006 && kind !== 'target';
    return { bytes: mip ? bytes * 4 / 3 : bytes, kind, w, h };
  };
  const matTextures = (m, out) => {
    for (const k in m) { const v = m[k]; if (v && v.isTexture) out.add(v); }
    if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) out.add(v); }
  };
  // totals for one subtree; `seen` lets a caller attribute shared geometry / textures to whoever came first
  function walk(root, seen = { geo: new Set(), src: new Set(), mat: new Set() }, detail = false) {
    const r = { objects: 0, meshes: 0, instanced: 0, instances: 0, tris: 0, geos: 0, geoBytes: 0, instBytes: 0, mats: 0, texs: 0, texBytes: 0, texByKind: {}, hidden: 0 };
    const texs = new Set(), big = [];
    root.traverse((o) => {
      r.objects++;
      if (!o.visible) r.hidden++;
      const g = o.geometry;
      if (g && g.attributes) {
        r.meshes++;
        const idx = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
        const n = o.isInstancedMesh ? o.count : 1;
        r.tris += (idx / 3) * n;
        if (o.isInstancedMesh) { r.instanced++; r.instances += o.count; r.instBytes += o.instanceMatrix.array.byteLength + (o.instanceColor ? o.instanceColor.array.byteLength : 0); }
        if (!seen.geo.has(g)) {
          seen.geo.add(g); const b = geoBytes(g); r.geos++; r.geoBytes += b;
          if (detail && b > 1 << 20) {
            const names = []; for (let p = o; p && names.length < 5; p = p.parent) if (p.name) names.push(p.name);
            const e = o.matrixWorld.elements;
            big.push({ bytes: b, tris: Math.round(idx / 3), name: names.join(' < '), x: Math.round(e[12]), z: Math.round(e[14]), inst: o.isInstancedMesh ? o.count : 0 });
          }
        }
      }
      const m = o.material;
      if (m) for (const mm of (Array.isArray(m) ? m : [m])) if (!seen.mat.has(mm)) { seen.mat.add(mm); r.mats++; matTextures(mm, texs); }
    });
    const texList = [];
    for (const t of texs) {
      const key = t.source || t;
      if (seen.src.has(key)) continue;
      seen.src.add(key);
      const b = texBytes(t); r.texs++; r.texBytes += b.bytes;
      r.texByKind[b.kind] = (r.texByKind[b.kind] || 0) + b.bytes;
      if (detail) texList.push({ bytes: Math.round(b.bytes), kind: b.kind, w: b.w, h: b.h, name: t.name || '' });
    }
    if (detail) { r.bigGeos = big.sort((a, b) => b.bytes - a.bytes).slice(0, 40); r.bigTexs = texList.sort((a, b) => b.bytes - a.bytes).slice(0, 40);
      const hist = {}; for (const t of texList) { const k = t.kind + ' ' + t.w + 'x' + t.h; (hist[k] = hist[k] || { n: 0, bytes: 0 }); hist[k].n++; hist[k].bytes += t.bytes; }
      r.texHist = Object.entries(hist).map(([k, v]) => ({ k, ...v })).sort((a, b) => b.bytes - a.bytes).slice(0, 30); }
    return r;
  }
  P.walk = walk;
  const mainScene = () => (window.TCNM && window.TCNM.scene) || P.scenes.slice().sort((a, b) => b.children.length - a.children.length)[0];
  P.sceneTotals = (detail) => { const s = mainScene(); return s ? walk(s, undefined, detail) : null; };
  // the same totals for each direct child of the scene (shared things go to the first child that uses them)
  P.sceneByChild = () => {
    const s = mainScene(); if (!s) return [];
    const seen = { geo: new Set(), src: new Set(), mat: new Set() };
    return s.children.map((c, i) => {
      const w = walk(c, seen); const e = c.matrixWorld.elements;
      let first = c; while (first.children && first.children.length === 1) first = first.children[0];
      return { i, name: c.name || '', step: builtIn.get(c) || '', type: c.type, x: Math.round(e[12]), z: Math.round(e[14]), objects: w.objects, tris: Math.round(w.tris), geoBytes: w.geoBytes, texBytes: Math.round(w.texBytes), instBytes: w.instBytes };
    });
  };
  const builtIn = new WeakMap();
  P.lateAdds = [];
  let hooking = false;
  function hookThree() {
    if (hooking) return; hooking = true;
    import('/src/gfx/three-shim.js').then((T) => {
      const add = T.Object3D.prototype.add;
      T.Object3D.prototype.add = function (...a) {
        if (this.isScene) {
          if (!P.scenes.includes(this)) P.scenes.push(this);
          // remember which loading step put each thing in the scene, and who added big things after loading
          for (const c of a) if (c && c.isObject3D) {
            builtIn.set(c, P.status.length ? P.status[P.status.length - 1].msg.replace(/\s+\d+%$/, '') : '');
            { let n = 0, gb = 0; c.traverse((o) => { n++; if (o.geometry && o.geometry.attributes) gb += geoBytes(o.geometry); }); if ((P.warm && n > 40) || gb > (30 << 20)) P.lateAdds.push({ t: Math.round(now()), afterFirstFrame: !!P.marks.firstFrame, objects: n, geoMB: Math.round(gb / 1048576), step: builtIn.get(c), stack: String(new Error().stack).split('\n').slice(2, 9).map(l => l.trim().replace(/https?:\/\/[^/]+\//, '')).join(' | ') }); }
          }
        }
        return add.apply(this, a);
      };
    }).catch((e) => P.errors.push('hookThree: ' + e.message));
  }

  // ---- loading-screen messages ------------------------------------------------------------------
  let real = null;
  function wrapped(msg, isErr) {
    const t = now();
    const e = { t, msg: String(msg) };
    if (performance.memory) { e.heap = performance.memory.usedJSHeapSize; e.heapTotal = performance.memory.totalJSHeapSize; }
    if (O.canvas) e.canvas = canvasTally();
    if (O.gl) e.gl = { ...G };
    if (/^Warming up/.test(e.msg)) P.warm = true;
    if (/^Surveying/.test(e.msg)) { P.marks.mainStart = t; if (O.walk) hookThree(); }
    if (O.walk && P.scenes.length) { const w = P.sceneTotals(false); e.scene = { objects: w.objects, meshes: w.meshes, tris: Math.round(w.tris), geoBytes: w.geoBytes, instBytes: w.instBytes, texBytes: Math.round(w.texBytes), texs: w.texs, texByKind: w.texByKind, children: mainScene().children.length }; }
    P.status.push(e);
    P.overhead += now() - t;
    e.overhead = P.overhead;
    return real ? real(msg, isErr) : undefined;
  }
  Object.defineProperty(window, '__loadStatus', { configurable: true, get() { return real ? wrapped : undefined; }, set(fn) { real = fn; } });

  // ---- menu and first frame ---------------------------------------------------------------------
  const obs = new MutationObserver(() => {
    if (!P.marks.menu && document.querySelector('#boot-root .boot-btn')) P.marks.menu = now();
    if (P.marks.click && !P.marks.firstFrame && !document.getElementById('loading')) {
      P.marks.firstFrame = now();
      if (performance.memory) P.marks.firstFrameHeap = performance.memory.usedJSHeapSize;
      obs.disconnect();
    }
  });
  const startObs = () => obs.observe(document.documentElement, { childList: true, subtree: true });
  if (document.documentElement) startObs(); else document.addEventListener('readystatechange', startObs, { once: true });
  P.clickSolo = () => { P.marks.click = now(); document.querySelector('[data-act="solo"]').click(); };

  // ---- frame cost -------------------------------------------------------------------------------
  // Runs n frames by hand (the game's own TCNM.step hook) and waits for the GPU after each one, so the
  // figure is the real cost of a frame, not the 60 Hz the screen caps it at.
  // The game lowers its own resolution (and then switches ambient occlusion off) when frames run slow
  // (govern() in src/gfx/realism.js). To compare like with like, bench() first puts the resolution back to
  // the quality level's full value and holds it there; P.fps() below measures what the game does left alone.
  let realSetRatio = null;
  // mode 'full': the level's own resolution with ambient occlusion on. mode 'noao': the same with occlusion off. mode 'floor': the lowest the governor
  // goes (0.6 of a CSS pixel, occlusion off). What a player actually gets lies between the two.
  P.pin = (on, mode = 'full') => {
    const T = window.TCNM, r = T.renderer;
    if (on) {
      if (!realSetRatio) realSetRatio = r.setPixelRatio.bind(r);
      r.setPixelRatio = () => {};
      realSetRatio(mode === 'floor' ? Math.min(0.6, T.gfx.perf().ofMax) : T.gfx.perf().ofMax);
      window.dispatchEvent(new Event('resize'));
      if (T.gfx.gtao) T.gfx.gtao.enabled = mode === 'full';
    } else if (realSetRatio) { delete r.setPixelRatio; }
  };
  P.bench = (n = 120, warm = 40, mode = 'full') => {
    const T = window.TCNM, r = T.renderer, gl = r.getContext(), px = new Uint8Array(4);
    window.__tcnmFreeze = true; window.__tcnmDt = 1 / 60;
    P.pin(true, mode);
    for (let i = 0; i < warm; i++) T.step();
    gl.finish();
    r.info.autoReset = false;
    const cpu = [], tot = []; let calls = 0, tris = 0;
    for (let i = 0; i < n; i++) {
      if (T.gfx.gtao) T.gfx.gtao.enabled = mode === 'full';
      r.info.reset();
      const a = now(); T.step(); const b = now();
      gl.finish(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const c = now();
      cpu.push(b - a); tot.push(c - a); calls += r.info.render.calls; tris += r.info.render.triangles;
    }
    r.info.autoReset = true;
    const q = (arr, f) => arr.slice().sort((x, y) => x - y)[Math.min(arr.length - 1, Math.floor(arr.length * f))];
    const res = {
      cpuMed: q(cpu, 0.5), cpuP95: q(cpu, 0.95), totMed: q(tot, 0.5), totP95: q(tot, 0.95), totMax: q(tot, 1),
      calls: Math.round(calls / n), tris: Math.round(tris / n),
      programs: r.info.programs.length, geometries: r.info.memory.geometries, textures: r.info.memory.textures,
      buffer: [r.domElement.width, r.domElement.height], occlusion: T.gfx.gtao ? T.gfx.gtao.enabled : false,
      camera: T.camera.position.toArray().map(Math.round),
    };
    P.pin(false);
    return res;
  };
  // leave the game alone for a while and note, at a fixed interval, the frame rate and what the governor chose
  P.watch = (ms = 120000, every = 10000) => new Promise((res) => {
    window.__tcnmFreeze = false; window.__tcnmDt = 0; P.pin(false);
    const T = window.TCNM, r = T.renderer, rows = []; let n = 0, t0 = now(), tStart = t0;
    const tick = () => { const t = now(); n++;
      if (t - t0 >= every) { rows.push({ at: Math.round((t - tStart) / 1000), fps: +(n / ((t - t0) / 1000)).toFixed(1), ...T.gfx.perf(), buffer: [r.domElement.width, r.domElement.height] }); n = 0; t0 = t; }
      if (t - tStart < ms) requestAnimationFrame(tick); else res(rows); };
    requestAnimationFrame(tick);
  });
  // frames per second the game's own loop reaches on screen (capped by the display's refresh rate)
  P.fps = (ms = 3000) => new Promise((res) => {
    window.__tcnmFreeze = false; window.__tcnmDt = 0;
    let n = 0, worst = 0, last = now(); const t0 = last;
    let n3 = 0;
    const tick = () => { const t = now(); n++; if (t - t0 > ms - 3000) n3++; worst = Math.max(worst, t - last); last = t; if (t - t0 < ms) requestAnimationFrame(tick);
      else { const T = window.TCNM, r = T.renderer; res({ fps: n3 / 3, worstMs: worst, governed: T.gfx.perf(), governedBuffer: [r.domElement.width, r.domElement.height] }); } };
    requestAnimationFrame(tick);
  });
})();
