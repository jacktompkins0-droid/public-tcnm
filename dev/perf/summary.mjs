// dev/perf/summary.mjs — print one or more measure.mjs result files as plain tables.
//   node dev/perf/summary.mjs /tmp/ultra.json [more.json …] [--phases] [--scene] [--profile] [--net]
import fs from 'node:fs';
const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
const flag = (f) => process.argv.includes('--' + f);
const MB = (n) => n == null ? '   -' : String(Math.round(n / 1048576)).padStart(5);
const pad = (s, n) => String(s).padStart(n);

for (const f of files) {
  const o = JSON.parse(fs.readFileSync(f, 'utf8'));
  console.log(`\n=== ${f.split('/').pop()}  gfx=${o.opt.gfx}  ${o.opt.width}x${o.opt.height}@${o.opt.dpr}  ${o.opt.url}  mem=${o.opt.mem} profile=${o.opt.profile}`);
  if (o.error) console.log('ERROR', o.error);
  if (o.errors && o.errors.length) console.log('page errors:', o.errors.slice(0, 5));
  if (o.menu) console.log(`menu: ${Math.round(o.menu.menu)} ms after navigation (html done ${Math.round(o.menu.responseEnd)} ms)   requests ${o.networkMenu.requests}, ${Math.round(o.networkMenu.wire / 1024)} KB on the wire`);
  if (o.marks && o.marks.firstFrame) {
    const m = o.marks;
    const build = m.firstFrame - m.mainStart, warm = (o.phases.find(p => /^Warming up/.test(p.msg)) || {}).ms || 0;
    console.log(`click -> main.js starts: ${Math.round(m.mainStart - m.click)} ms   world build: ${Math.round(build - warm)} ms   GPU warm-up: ${warm} ms   click -> first frame: ${Math.round(m.firstFrame - m.click)} ms   (probe overhead ${Math.round(o.probeOverheadMs)} ms)`);
  }
  if (o.network) {
    const n = o.network;
    console.log(`network: ${n.requests} requests, ${Math.round(n.wire / 1024)} KB on the wire, ${Math.round(n.body / 1024)} KB of content, protocols ${n.protocols}, encodings ${JSON.stringify(n.encodings)}, hosts ${JSON.stringify(n.hosts || {})}, by type ${JSON.stringify(Object.fromEntries(Object.entries(n.byType).map(([k, v]) => [k, v.n + ' / ' + Math.round(v.wire / 1024) + ' KB'])))}`);
    if (flag('net')) { console.log('  cache-control seen:', n.cacheControl); for (const r of n.largest) console.log(`  ${pad(Math.round(r.wire / 1024), 6)} KB wire ${pad(Math.round(r.body / 1024), 6)} KB body ${pad(r.ms, 5)} ms  ${r.url}`); }
  }
  if (o.peak) console.log(`peak while loading (RSS): game tab ${MB(o.peak.renderer)} MB, GPU process ${MB(o.peak.gpu)} MB, together ${MB(o.peak.both)} MB`);
  console.log('memory (MB)          JS heap  tab RSS  GPU RSS  tab footprint  GPU footprint  canvases  GL buffers  GL textures  GL targets+rb');
  for (const [k, m] of Object.entries(o.memory || {})) {
    console.log(`  ${k.padEnd(16)} ${MB(m.heapUsed)}    ${MB(m.proc.renderer)}    ${MB(m.proc.gpu)}      ${MB(m.footprint && m.footprint.renderer)}          ${MB(m.footprint && m.footprint.gpu)}       ${MB(m.canvas && m.canvas.bytes)}     ${MB(m.gl && m.gl.bufBytes)}       ${MB(m.gl && m.gl.texBytes)}        ${MB(m.gl && (m.gl.rtBytes + m.gl.rbBytes))}`);
  }
  for (const s of (o.soak || [])) console.log(`  soak ${pad(s.t, 4)} s      ${MB(s.heapUsed)}    ${MB(s.proc.renderer)}    ${MB(s.proc.gpu)}`);
  if (o.scene) {
    const t = o.scene.totals;
    console.log(`scene at first frame: ${t.objects} objects, ${t.meshes} meshes (${t.instanced} instanced, ${t.instances} instances), ${(t.tris / 1e6).toFixed(1)} M triangles in all, ${t.geos} geometries ${MB(t.geoBytes)} MB (+${MB(t.instBytes)} MB instance data), ${t.mats} materials, ${t.texs} textures ${MB(t.texBytes)} MB  by kind ${JSON.stringify(Object.fromEntries(Object.entries(t.texByKind).map(([k, v]) => [k, Math.round(v / 1048576)])))}`);
    console.log(`  renderer.info: ${o.scene.info.geometries} geometries, ${o.scene.info.textures} textures, ${o.scene.info.programs} shader programs; shadow map ${o.scene.shadow}, drawing buffer ${o.scene.drawBuffer}, ${o.scene.trains} trains out, canvases alive ${o.scene.canvas.alive} of ${o.scene.canvas.made} made`);
    if (flag('scene')) {
      if (o.scene.byStep) { console.log('  what each loading step left in the scene (geometry MB, texture MB, thousand triangles, objects):');
        for (const c of o.scene.byStep.slice(0, 30)) console.log(`   ${MB(c.geoBytes)} ${MB(c.texBytes)} ${pad(Math.round(c.tris / 1000), 6)}k ${pad(c.objects, 6)}  ${c.step}`); }
      console.log('  largest scene children (geometry MB, texture MB, triangles, at x,z):');
      for (const c of o.scene.byChild.slice(0, 40)) console.log(`   ${MB(c.geoBytes)} ${MB(c.texBytes)} ${pad(Math.round(c.tris / 1000), 6)}k  #${c.i} ${c.type} ${c.name}  (${c.x}, ${c.z})  ${c.objects} objects  [${c.step || ''}]`);
      if (o.scene.lateAdds && o.scene.lateAdds.length) { console.log('  big things added to the scene (over 30 MB of geometry at any time, or anything sizeable during or after the warm-up):'); for (const a of o.scene.lateAdds.slice(0, 12)) console.log(`   t=${a.t} ms ${a.afterFirstFrame ? '(after first frame)' : ''} ${a.objects} objects ${a.geoMB || 0} MB [${a.step || ''}]: ${a.stack}`); }
      console.log('  largest geometries:');
      for (const g of t.bigGeos.slice(0, 30)) console.log(`   ${MB(g.bytes)} MB ${pad(Math.round(g.tris / 1000), 6)}k tris  (${g.x}, ${g.z}) ${g.inst ? 'x' + g.inst : ''} ${g.name}`);
      console.log('  textures by kind and size:');
      for (const h of t.texHist) console.log(`   ${MB(h.bytes)} MB  ${pad(h.n, 4)} x ${h.k}`);
      console.log('  canvases still alive, by size:');
      for (const c of (o.scene.canvasSizes || [])) console.log(`   ${MB(c.bytes)} MB  ${pad(c.n, 4)} x ${c.size}`);
    }
  }
  if (o.spots) {
    console.log('frames:  spot        FULL: buffer, ms/frame (median, p95), cpu ms, draw calls, triangles   |  FLOOR: buffer, ms/frame, cpu ms, draw calls, triangles');
    for (const s of o.spots) {
      if (s.error) { console.log(`  ${s.id}: ${s.error}`); continue; }
      const f = s.floor;
      console.log(`  ${s.id.padEnd(10)} ${pad(s.buffer.join('x'), 10)} ${pad(s.totMed.toFixed(1), 6)} ${pad(s.totP95.toFixed(1), 6)}  ${pad(s.cpuMed.toFixed(1), 6)}  ${pad(s.calls, 6)}  ${pad((s.tris / 1e6).toFixed(2), 6)} M  |  ` + (f ? `${pad(f.buffer.join('x'), 9)} ${pad(f.totMed.toFixed(1), 6)} ${pad(f.cpuMed.toFixed(1), 6)} ${pad(f.calls, 6)} ${pad((f.tris / 1e6).toFixed(2), 6)} M` : `left alone ${s.fps && s.fps.toFixed(0)} fps`) + `  ${s.mph != null ? s.mph + ' mph' : ''}  cam ${s.camera}`);
    }
    if (flag('profile')) for (const sp of o.spots) if (sp.frameProfile) {
      console.log(`  CPU per frame at ${sp.id} (ms, with everything each function called):`);
      for (const r of sp.frameProfile.byTotalFn.slice(0, 60)) console.log(`   ${pad(r.ms.toFixed(2), 7)}  ${r.k}`);
      console.log('  self time by file:'); for (const r of sp.frameProfile.byFile.slice(0, 14)) console.log(`   ${pad(r.ms.toFixed(2), 7)}  ${r.k}`);
    }
    if (o.watch) for (const w of o.watch) console.log(`  left alone ${pad(w.at, 4)} s: ${pad(w.fps, 5)} fps, resolution ${w.resolution} of ${w.ofMax}, occlusion ${w.occlusion}, buffer ${w.buffer.join('x')}`);
  }
  if (flag('phases') && o.phases) {
    console.log('loading steps (ms, then per-step growth in MB: JS heap, canvases, scene geometry, scene textures; thousand triangles):');
    for (const p of o.phases) console.log(`  ${pad(p.ms, 6)}  ${MB(p.heapDelta)} ${MB(p.canvasDelta)} ${MB(p.geoDelta)} ${MB(p.texDelta)} ${pad(p.trisDelta != null ? Math.round(p.trisDelta / 1000) : '-', 7)}  ${p.msg}`);
  }
  if (flag('profile') && o.profile) {
    console.log(`CPU profile, ${o.profile.totalMs} ms sampled. Self time by file:`);
    for (const r of o.profile.byFile.slice(0, 40)) console.log(`  ${pad(r.ms, 6)}  ${r.k}`);
    console.log(' Called straight from main.js top level (inclusive):');
    for (const r of o.profile.calledFromMain.slice(0, 70)) console.log(`  ${pad(r.ms, 6)}  ${r.k}`);
    console.log(' Hottest functions (self):');
    for (const r of o.profile.bySelfFn.slice(0, 40)) console.log(`  ${pad(r.ms, 6)}  ${r.k}`);
  }
  if (o.trace) { console.log('trace, click to main.js start:'); for (const r of o.trace.byName.slice(0, 25)) console.log(`  ${pad(r.ms, 6)} ms  ${pad(r.n, 6)} x ${r.k}`); for (const r of o.trace.modules.slice(0, 15)) console.log(`     ${pad(r.ms, 7)} ms ${r.name} ${r.url}`); }
}
