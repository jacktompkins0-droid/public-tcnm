// jackwork.js — the work room in Jack's Mansion: what is on its walls.
//   the red wall      ten screens, each a real second camera looking at a place on the railway right now
//                     (Austin, Houston, the two big yards, Bandera, Durango, Silverton, Telluride, Eagle Pass, Lamy)
//   the end wall      the Durango & Silverton map with every one of its trains on it, and the map of all the lines
//   the inside wall   the radio log, the schedule, and what stands on which yard track and siding
// Everything is drawn only while someone is in the room. The cameras take turns: one new picture about every
// third of a second, so the game does not slow down.
import * as THREE from 'three';
import * as ROUTE from './route.js';
import { setCullBypass } from './gfx/cull.js';
import { JACK_HOUSE } from './jackmansion.js';
import { BLOCKERS, railsNear } from './world.js';

const canvasTex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g: c.getContext('2d'), t }; };
const INK = '#f6f6f2', REDC = '#ff3b47', BLUEC = '#7fd0f5', BG = '#10151c', DIM = '#8fa0b3';

export function buildJackWorkroom(scene, cfg) {
  const { renderer, heightAt, floorY: FY } = cfg;
  const HX = JACK_HOUSE.x, HZ = JACK_HOUSE.z, X0 = HX - 25, XE = HX - 9;
  const room = { x: HX - 17, z: HZ + 6.5 };
  const root = new THREE.Group(); root.name = 'jack-workroom'; scene.add(root);
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x0e0f11 });
  const panel = (w, h, x, y, z, ry, tex) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noCull = true; root.add(m);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.16, h + 0.16), frameMat); f.position.set(x - Math.sin(ry) * 0.012, y, z - Math.cos(ry) * 0.012); f.rotation.y = ry; f.userData.noCull = true; root.add(f); return m; };

  // ============================== the live cameras ==============================
  const dr = cfg.dsRail, dpl = dr.at(dr.platS.mid), sil = dr.silAt(0);
  const yard = (k) => { const y = cfg.yards && cfg.yards[k]; return y ? [y.x, y.z] : null; };
  const SITES = [
    { name: 'AUSTIN', at: [1624, 400], yaw: 0.6 }, { name: 'HOUSTON', at: [2297, 1298], yaw: 2.2 },
    { name: 'AUSTIN YARD', at: yard(0) || [1837, 915], yaw: 1.2 }, { name: 'HOUSTON YARD', at: yard(1) || [2631, 747], yaw: 4.0 },
    { name: 'BANDERA', at: [1649, -146], yaw: 5.2 }, { name: 'DURANGO', at: [dpl[0], dpl[2]], yaw: 0.9 },
    { name: 'SILVERTON', at: [sil[0], sil[2]], yaw: 2.6 }, { name: 'TELLURIDE', at: [-3551, -1206], yaw: 3.6 },
    { name: 'EAGLE PASS', at: [-1879, 136], yaw: 1.8 }, { name: 'LAMY', at: [460, -242], yaw: 0.3 },
  ];
  // a camera down at a road crossing in Austin (the nearest crossing to downtown), and one at Jack's Station
  { const AX = 1750, AZ = 500; let best = null, bd = 1e9; for (const c of (cfg.crossings ? cfg.crossings() : [])) { const d = Math.hypot(c.x - AX, c.z - AZ); if (d < bd) { bd = d; best = c; } }
    if (best && bd < 1500) SITES.push({ name: 'AUSTIN CROSSING', at: [best.x, best.z], yaw: (best.roadYaw || 0) + 0.45, dist: 24, up: 7, road: true });
    const js = dr.at(dr.jackS); SITES.push({ name: "JACK'S STATION", at: [js[0], js[2]], yaw: 2.4, dist: 46, up: 16 }); }
  const cam = new THREE.PerspectiveCamera(52, 2, 1, 420);       // (a short view: everything a camera sees has to be sent to the graphics card, and a whole far-off city is a lot)
  const screens = cfg.screens.slice(0, SITES.length).map((p, i) => {
    const site = SITES[i];
    const rt = new THREE.WebGLRenderTarget(384, 192, { depthBuffer: true });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshBasicMaterial({ map: rt.texture, color: 0x202428 })); m.position.set(p.x, p.y, p.z + 0.02); m.userData.noCull = true; root.add(m);
    const lab = canvasTex(256, 32); lab.g.fillStyle = 'rgba(8,10,14,0.85)'; lab.g.fillRect(0, 0, 256, 32); lab.g.fillStyle = REDC; lab.g.beginPath(); lab.g.arc(16, 16, 6, 0, 7); lab.g.fill(); lab.g.fillStyle = INK; lab.g.font = 'bold 19px Arial'; lab.g.textBaseline = 'middle'; lab.g.fillText('LIVE  ' + site.name, 30, 17); lab.t.needsUpdate = true;
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.125), new THREE.MeshBasicMaterial({ map: lab.t, transparent: true })); lm.position.set(p.x - 0.58, p.y - 0.47, p.z + 0.03); lm.userData.noCull = true; root.add(lm);
    return { site, rt, m, ground: null, drawn: false };
  });
  // the ground far from the player is not kept in memory, so each place has a plain stand-in for the camera to see:
  // the true shape of the land, coarsely, shown only while that camera's picture is being taken
  function standIn(site) {
    const v = [], col = [], idx = [], [cx, cz] = site.aim ? [site.aim[0], site.aim[2]] : site.at, FINE = 170;
    // two sheets: a fine one (5 m) round the track, so a narrow cutting or shelf keeps its true shape and the rails
    // are not buried, and a coarse one (27 m) for the country beyond it
    const sheet = (N, SIZE, skipInside) => { const base = v.length / 3, hs = [];
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = cx + (i / N - 0.5) * SIZE, z = cz + (j / N - 0.5) * SIZE, y = heightAt(x, z); hs.push(y); v.push(x, y - 0.45, z); }
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const k = j * (N + 1) + i, a = hs[Math.min(hs.length - 1, k + 1)], b = hs[Math.min(hs.length - 1, k + N + 1)], slope = Math.min(1, (Math.abs(a - hs[k]) + Math.abs(b - hs[k])) / (SIZE / N) * 1.3), n = ((i * 7 + j * 13) % 5) * 0.012;
        col.push(0.33 + slope * 0.2 + n, 0.46 - slope * 0.05 + n, 0.27 + slope * 0.14 + n); }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (skipInside) { const x = (i + 0.5) / N - 0.5, z = (j + 0.5) / N - 0.5; if (Math.abs(x * SIZE) < FINE && Math.abs(z * SIZE) < FINE) continue; } const a = base + j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } };
    sheet(68, FINE * 2 + 54, false); sheet(44, 1200, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.frustumCulled = false; m.userData.noCull = true;
    const grp = new THREE.Group(); grp.visible = false; grp.add(m); scene.add(grp);
    // The game only lays rails and ties near the player (far track is a plain brown bed), so the camera's own rails
    // are laid here: two rails and the ties on every track within 190 m, as instanced boxes. Found by asking which
    // tracks pass near a coarse grid of points, then walking each one both ways.
    try {
      const seen = new Map(), P = new THREE.Vector3(), T = new THREE.Vector3(), steps = [], RANGE = 190, STEP = 3;
      for (let gx = -RANGE; gx <= RANGE; gx += 14) for (let gz = -RANGE; gz <= RANGE; gz += 14) for (const q of railsNear(cx + gx, cz + gz, 10)) { if (!q.t || !q.t.posAt || !q.t.tanAt) continue; if (!seen.has(q.t)) seen.set(q.t, new Set()); seen.get(q.t).add(Math.round(q.s / STEP)); }
      for (const [t, set] of seen) { const done = new Set();
        for (const k0 of set) for (const dir of [1, -1]) for (let k = k0; ; k += dir) { if (done.has(k) && k !== k0) break; const sv = k * STEP; if (t.L && (sv < 0 || sv > t.L)) break; t.posAt(sv, P); if (Math.hypot(P.x - cx, P.z - cz) > RANGE) break; if (!done.has(k)) { done.add(k); t.tanAt(sv, T); steps.push([P.x, P.y, P.z, Math.atan2(T.x, T.z), Math.atan2(T.y, Math.hypot(T.x, T.z) || 1)]); } if (steps.length > 2600) break; }
        if (steps.length > 2600) break; }
      if (steps.length) {
        const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.16, STEP + 0.05), new THREE.MeshLambertMaterial({ color: 0xaab0b8 }), steps.length * 2);
        const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.14, 0.24), new THREE.MeshLambertMaterial({ color: 0x3a2c22 }), steps.length * 5);
        const bed = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 0.3, STEP + 0.05), new THREE.MeshLambertMaterial({ color: 0x7d7468 }), steps.length);
        const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
        steps.forEach(([x, y, z, yaw, pitch], i) => { E.set(-pitch, yaw, 0); Q.setFromEuler(E); const rxv = Math.cos(yaw), rzv = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
          V.set(x, y - 0.12, z); M4.compose(V, Q, ONE); bed.setMatrixAt(i, M4);
          for (let r = 0; r < 2; r++) { const o = r ? 0.72 : -0.72; V.set(x + rxv * o, y + 0.2, z + rzv * o); M4.compose(V, Q, ONE); rails.setMatrixAt(i * 2 + r, M4); }
          for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.6; V.set(x + fx * a, y + 0.07, z + fz * a); M4.compose(V, Q, ONE); ties.setMatrixAt(i * 5 + k, M4); } });
        for (const im of [bed, ties, rails]) { im.frustumCulled = false; im.userData.noCull = true; grp.add(im); }
        site.railSteps = steps.length;
      }
    } catch (err) { console.warn('jackwork: camera rails not laid at', site.name, err); }
    return grp;
  }
  const _shown = [], _col = new THREE.Color();
  function shoot(s) {
    const site = s.site;
    // every camera is aimed at the rails themselves: the nearest track to the named spot, seen from close by and not too high
    if (!site.aim) {
      let best = null; for (const q of railsNear(site.at[0], site.at[1], 280)) if (!best || q.d < best.d) best = q;
      site.aim = best ? [best.x, best.y, best.z] : [site.at[0], heightAt(site.at[0], site.at[1]), site.at[1]];
      // stand a little to one side of the track and look along it (whichever side and way has the clearest ground)
      site.eye = null;
      if (best && best.t && best.t.tanAt && !site.road) { try { const tv = new THREE.Vector3(); best.t.tanAt(best.s, tv); const l = Math.hypot(tv.x, tv.z) || 1, ax = tv.x / l, az = tv.z / l, dist = site.dist || 46;
        let pick = null; for (const along of [1, -1]) for (const sd of [1, -1]) { const x = best.x + ax * along * dist * 0.88 + az * sd * dist * 0.42, z = best.z + az * along * dist * 0.88 - ax * sd * dist * 0.42, rise = heightAt(x, z) - best.y; if (!pick || rise < pick.rise) pick = { x, z, rise }; }
        site.eye = pick; } catch (e) { site.eye = null; } }
    }
    if (!s.ground) s.ground = standIn(site);
    const [tx, ty, tz] = site.aim, dist = site.dist || 46, up = site.up || 13;
    const cx = site.eye ? site.eye.x : tx + Math.sin(site.yaw) * dist, cz = site.eye ? site.eye.z : tz + Math.cos(site.yaw) * dist;
    cam.position.set(cx, Math.max(ty + up, heightAt(cx, cz) + 6), cz); cam.lookAt(tx, ty + 2, tz); cam.updateMatrixWorld();
    // trains kept hidden because they are far from the player are shown for this picture
    _shown.length = 0;
    for (const e of cfg.trains()) { if (e._vis !== false || !e.train || !e.train.cars[0]) continue; const p = e.train.cars[0].group.position; if ((p.x - tx) ** 2 + (p.z - tz) ** 2 < 1000 * 1000) for (const c of e.train.cars) { c.group.visible = true; _shown.push(c.group); } }
    const sm = renderer.shadowMap.autoUpdate, oldBg = scene.background, oldTarget = renderer.getRenderTarget();
    renderer.getClearColor(_col); const oldA = renderer.getClearAlpha();
    renderer.shadowMap.autoUpdate = false; s.ground.visible = true; setCullBypass(true);
    root.visible = false;                                         // (a screen must not be in its own picture: the room's walls are left out)
    const day = cfg.dayness ? cfg.dayness() : 1;
    renderer.setClearColor(new THREE.Color().setRGB(0.05 + 0.4 * day, 0.07 + 0.55 * day, 0.12 + 0.68 * day), 1);
    scene.background = null;
    try { renderer.setRenderTarget(s.rt); renderer.clear(); renderer.render(scene, cam); }
    finally {
      renderer.setRenderTarget(oldTarget); scene.background = oldBg; renderer.setClearColor(_col, oldA);
      setCullBypass(false); s.ground.visible = false; renderer.shadowMap.autoUpdate = sm; root.visible = true;
      for (const g of _shown) g.visible = false;
    }
    if (!s.drawn) { s.drawn = true; s.m.material.color.setHex(0xffffff); }
  }

  // ============================== the maps ==============================
  // every line, drawn once
  const lines = [];
  for (const [k, v] of Object.entries(ROUTE)) if (/_POINTS$/.test(k) && !/RIVER/.test(k) && Array.isArray(v) && v.length > 3 && Array.isArray(v[0])) lines.push({ k, pts: v.map((p) => [p[0], p.length >= 3 ? p[2] : p[1]]) });
  function fit(ptsList, w, h, pad) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const pts of ptsList) for (const p of pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }
    const k = Math.min((w - pad * 2) / (b - a), (h - pad * 2 - 40) / (d - c)), ox = (w - (b - a) * k) / 2, oy = 40 + (h - 40 - (d - c) * k) / 2; return (x, z) => [ox + (x - a) * k, oy + (z - c) * k]; }
  const poly = (g, P, pts) => { g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); };
  const title = (g, text, sub) => { g.fillStyle = REDC; g.font = 'bold 26px Arial'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText(text, 22, 34); if (sub) { g.fillStyle = DIM; g.font = '18px Arial'; g.textAlign = 'right'; g.fillText(sub, g.canvas.width - 22, 34); g.textAlign = 'left'; } };
  // -- the D&S --
  const dsMap = canvasTex(1280, 640), dsBase = document.createElement('canvas'); dsBase.width = 1280; dsBase.height = 640;
  const dsPts = ROUTE.DS_POINTS.map((p) => [p[0], p[2]]), dsP = fit([dsPts], 1280, 640, 70);
  { const g = dsBase.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, 1280, 640); g.strokeStyle = '#5c6b7c'; g.lineWidth = 9; g.lineJoin = 'round'; poly(g, dsP, dsPts); g.strokeStyle = INK; g.lineWidth = 3; poly(g, dsP, dsPts);
    const js = dr.at(dr.jackS), places = [[dpl[0], dpl[2], 'Durango', INK], [js[0], js[2], "Jack's Station", REDC], ...dr.HALTS.map((h) => { const p = dr.at(h.s); return [p[0], p[2], h.name, INK]; }), [sil[0], sil[2], 'Silverton', INK]];
    g.font = 'bold 20px Arial';
    places.forEach(([x, z, name, colr], i) => { const [X, Y] = dsP(x, z); g.fillStyle = colr; g.beginPath(); g.arc(X, Y, 8, 0, 7); g.fill(); g.fillStyle = BG; g.beginPath(); g.arc(X, Y, 4, 0, 7); g.fill(); g.fillStyle = colr; g.textAlign = 'center'; g.fillText(name, X, Y + (i % 2 ? -18 : 32)); }); g.textAlign = 'left'; }
  function drawDs() {
    const g = dsMap.g; g.drawImage(dsBase, 0, 0); const ds = cfg.ds(); title(g, 'DURANGO & SILVERTON — WHERE EVERY TRAIN IS', ds ? 'day ' + ds.ops.dayNo : '');
    if (!ds) return;
    g.font = 'bold 17px Arial'; let k = 0;
    for (const u of ds.ops.units) { const tr = u.train; if (!tr || !tr.cars || !tr.cars[0]) continue; const eng = u.blocks.some((b) => b.kind === 'engine' || b.engine || /^(E|D)\d/.test(b.id)); if (!eng) continue;
      const p = tr.cars[0].group.position, [X, Y] = dsP(p.x, p.z), moving = Math.abs(tr.v) > 0.3;
      g.fillStyle = moving ? REDC : BLUEC; g.beginPath(); g.arc(X, Y, 7, 0, 7); g.fill(); g.strokeStyle = BG; g.lineWidth = 2; g.stroke();
      if (moving || Math.hypot(p.x - dpl[0], p.z - dpl[2]) > 500) { const up = k++ % 2; g.fillStyle = INK; g.fillText((tr.name || '').slice(0, 30), Math.min(X + 10, 1280 - 250), Y + (up ? -12 : 22)); } }
    g.fillStyle = REDC; g.beginPath(); g.arc(30, 612, 7, 0, 7); g.fill(); g.fillStyle = DIM; g.font = '17px Arial'; g.fillText('moving', 44, 618); g.fillStyle = BLUEC; g.beginPath(); g.arc(130, 612, 7, 0, 7); g.fill(); g.fillStyle = DIM; g.fillText('standing', 144, 618);
    dsMap.t.needsUpdate = true;
  }
  // -- all the lines --
  const allMap = canvasTex(1280, 640), allBase = document.createElement('canvas'); allBase.width = 1280; allBase.height = 640;
  const allP = fit(lines.map((l) => l.pts), 1280, 640, 30);
  { const g = allBase.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, 1280, 640); g.lineJoin = 'round';
    const hues = ['#f6f6f2', '#7fd0f5', '#f2c64b', '#8be28b', '#ff9a6b', '#c7a6ff', '#ff7fb0', '#9ad6c8'];
    lines.forEach((l, i) => { g.strokeStyle = l.k === 'DS_POINTS' ? REDC : hues[i % hues.length]; g.globalAlpha = l.k === 'DS_POINTS' ? 1 : 0.8; g.lineWidth = l.k === 'ROUTE_POINTS' || l.k === 'DS_POINTS' ? 3 : 1.6; poly(g, allP, l.pts); });
    g.globalAlpha = 1; g.font = '14px Arial'; g.fillStyle = DIM;
    for (const [n, x, z] of [['Austin', 1624, 400], ['Houston', 2297, 1298], ['Bandera', 1649, -146], ['San Antonio', 419, 1286], ['Telluride', -3551, -1206], ['Durango', -4346, -781], ['Silverton', sil[0], sil[2]], ['Eagle Pass', -1879, 136], ['San Francisco', -14099, -1746], ['Los Angeles', -12849, 2696], ['Las Vegas', -10552, 1717], ['Billings', 7600, 3996], ['Cheyenne', 5198, 3397], ['Reno', -10649, -2096]]) { const [X, Y] = allP(x, z); g.fillStyle = INK; g.beginPath(); g.arc(X, Y, 3, 0, 7); g.fill(); g.fillStyle = DIM; g.fillText(n, X + 6, Y - 5); } }
  function drawAll(px, pz) {
    const g = allMap.g; g.drawImage(allBase, 0, 0); const list = cfg.trains(); title(g, 'EVERY LINE — EVERY TRAIN', list.length + ' trains running');
    for (const e of list) { const c0 = e.train && e.train.cars[0]; if (!c0) continue; const p = c0.group.position, [X, Y] = allP(p.x, p.z); g.fillStyle = e.dsAi ? REDC : Math.abs(e.train.v) > 0.3 ? '#f2c64b' : BLUEC; g.fillRect(X - 2.5, Y - 2.5, 5, 5); }
    const [X, Y] = allP(px, pz); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, 9, 0, 7); g.stroke(); g.fillStyle = INK; g.font = 'bold 15px Arial'; g.fillText('YOU', X + 12, Y + 5);
    g.font = '16px Arial'; g.fillStyle = '#f2c64b'; g.fillRect(24, 606, 8, 8); g.fillStyle = DIM; g.fillText('moving', 40, 615); g.fillStyle = BLUEC; g.fillRect(118, 606, 8, 8); g.fillStyle = DIM; g.fillText('standing', 134, 615); g.fillStyle = REDC; g.fillRect(226, 606, 8, 8); g.fillStyle = DIM; g.fillText('Durango & Silverton', 242, 615);
    allMap.t.needsUpdate = true;
  }

  // ============================== the radio, the schedule, the tracks ==============================
  const wrap = (g, text, x, y, maxW, lh, maxLines = 3) => { const words = String(text).split(' '); let line = '', n = 0; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; if (++n >= maxLines - 1) { break; } } else line = t; } if (line) { g.fillText(line, x, y); y += lh; } return y; };
  const radio = canvasTex(1024, 608), sched = canvasTex(640, 720), tracks = canvasTex(640, 720);
  const clock = (ops, t) => { const m = Math.max(0, Math.round((ops.now - t) / 60)); return m < 1 ? 'now' : m + ' min'; };
  function drawRadio() {
    const g = radio.g, ds = cfg.ds(); g.fillStyle = BG; g.fillRect(0, 0, 1024, 608); title(g, 'RADIO — EVERY MESSAGE ON THE LINE', 'newest first');
    if (!ds) return; let y = 74; const list = ds.ops.radio.slice().reverse();
    for (const l of list) { if (y > 590) break; g.font = 'bold 19px Arial'; g.fillStyle = BLUEC; g.fillText(String(l.who).slice(0, 22), 22, y); g.fillStyle = DIM; g.font = '16px Arial'; g.textAlign = 'right'; g.fillText(clock(ds.ops, l.t), 1002, y); g.textAlign = 'left'; g.fillStyle = INK; g.font = '19px Arial'; y = wrap(g, l.text, 250, y, 690, 24, 2) + 8; }
    if (!list.length) { g.fillStyle = DIM; g.font = '20px Arial'; g.fillText('The radio is quiet.', 22, 80); }
    radio.t.needsUpdate = true;
  }
  function drawSched() {
    const g = sched.g, ds = cfg.ds(); g.fillStyle = BG; g.fillRect(0, 0, 640, 720); title(g, 'SCHEDULE', ''); if (!ds) return;
    const r = ds.rows(); g.fillStyle = DIM; g.font = '18px Arial'; g.fillText('Day ' + r.day + '  ·  ' + String(r.phase || ''), 22, 62);
    let y = 100; for (const t of r.trains) { g.fillStyle = BLUEC; g.font = 'bold 20px Arial'; g.fillText(t.name, 22, y); y += 25; g.fillStyle = INK; g.font = '18px Arial'; y = wrap(g, t.text, 22, y, 596, 23, 3) + 12; if (y > 600) break; }
    g.fillStyle = REDC; g.font = 'bold 19px Arial'; g.fillText('YARDMASTER', 22, Math.min(y + 8, 640)); g.fillStyle = INK; g.font = '18px Arial'; wrap(g, r.yardNow || 'Nothing to do just now.', 22, Math.min(y + 34, 666), 596, 23, 2);
    sched.t.needsUpdate = true;
  }
  function drawTracks() {
    const g = tracks.g, ds = cfg.ds(); g.fillStyle = BG; g.fillRect(0, 0, 640, 720); title(g, 'YARD TRACKS AND SIDINGS', ''); if (!ds) return;
    const r = ds.rows(); let y = 74;
    const block = (head, rows) => { g.fillStyle = REDC; g.font = 'bold 19px Arial'; g.fillText(head, 22, y); y += 26; for (const t of rows) { g.fillStyle = BLUEC; g.font = 'bold 16px Arial'; g.fillText(t.name, 22, y); g.fillStyle = t.has ? INK : '#5c6b7c'; g.font = '16px Arial'; y = wrap(g, t.has || 'empty', 232, y, 390, 20, 2) + 4; } y += 10; };
    block('DURANGO', r.durango); block('THE HALTS', r.halts); block('SILVERTON', r.silverton);
    tracks.t.needsUpdate = true;
  }

  // on the walls
  panel(6.1, 3.05, X0 + 0.17, FY + 2.3, HZ + 3.4, Math.PI / 2, dsMap.t);
  panel(6.1, 3.05, X0 + 0.17, FY + 2.3, HZ + 9.7, Math.PI / 2, allMap.t);
  panel(4.5, 2.67, XE - 0.17, FY + 2.25, HZ + 2.55, -Math.PI / 2, radio.t);
  panel(2.25, 2.53, XE - 0.17, FY + 2.25, HZ + 9.25, -Math.PI / 2, sched.t);
  panel(2.25, 2.53, XE - 0.17, FY + 2.25, HZ + 11.7, -Math.PI / 2, tracks.t);

  // ============================== the hologram table: a little piece of Austin, with its trains ==============================
  // A round table in the middle of the room. Over it, in light: the blocks of downtown Austin (every building's
  // real footprint and height), the rails, and every train that is really there right now, moving as it moves.
  const HOLO = { cx: 1750, cz: 500, half: 330, R: 1.55, x: room.x, z: HZ + 3.3, y: FY + 1.02 };
  const holo = new THREE.Group(); holo.position.set(HOLO.x, HOLO.y, HOLO.z); root.add(holo);
  const KS = HOLO.R / HOLO.half;                                  // metres on the table per metre of Austin
  {
    const base = new THREE.Group(); base.position.set(HOLO.x, FY, HOLO.z); root.add(base);
    const mk = (geo, color, y) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })); m.position.y = y; m.userData.noCull = true; base.add(m); return m; };
    mk(new THREE.CylinderGeometry(1.2, 1.45, 0.86, 40), 0x16181c, 0.43); mk(new THREE.CylinderGeometry(1.78, 1.78, 0.1, 48), 0x202328, 0.92);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.035, 8, 64), new THREE.MeshBasicMaterial({ color: 0x7fd0f5 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.985; ring.userData.noCull = true; base.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.03, 8, 64), new THREE.MeshBasicMaterial({ color: 0xd3101c })); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.9; ring2.userData.noCull = true; base.add(ring2);
    if (cfg.addBlocker) cfg.addBlocker(HOLO.x, HOLO.z, 0, 1.5, 1.5, FY + 1.0);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(HOLO.R * 1.08, 48), new THREE.MeshBasicMaterial({ color: 0x0c2a3a, transparent: true, opacity: 0.55, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; floor.userData.noCull = true; holo.add(floor);
  }
  const holoMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  let holoBuilt = false, holoCars = null, holoG0 = 0;
  const _hm = new THREE.Matrix4(), _hq = new THREE.Quaternion(), _hp = new THREE.Vector3(), _hs = new THREE.Vector3(), _he = new THREE.Euler();
  function buildHolo() {
    holoBuilt = true; holoG0 = heightAt(HOLO.cx, HOLO.cz);
    const inside = (x, z) => Math.hypot(x - HOLO.cx, z - HOLO.cz) < HOLO.half;
    // buildings: every solid footprint in the circle that stands at least 4 m tall
    const list = [];
    for (const b of BLOCKERS) { if (!inside(b.cx, b.cz) || !Number.isFinite(b.topY)) continue; const h = b.topY - heightAt(b.cx, b.cz); if (h < 4 || h > 400 || b.halfW < 2 || b.halfL < 2 || b.halfW > 120 || b.halfL > 120) continue; list.push({ b, h }); }
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), holoMat(0x4fb8ee, 0.34), Math.max(1, list.length)); bm.userData.noCull = true; bm.frustumCulled = false;
    const edge = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), holoMat(0xbfeaff, 0.5), Math.max(1, list.length)); edge.userData.noCull = true; edge.frustumCulled = false;
    list.forEach(({ b, h }, i) => { const yaw = Math.atan2(b.sin, b.cos); _he.set(0, yaw, 0); _hq.setFromEuler(_he);
      _hp.set((b.cx - HOLO.cx) * KS, h * KS / 2, (b.cz - HOLO.cz) * KS); _hs.set(b.halfW * 2 * KS, h * KS, b.halfL * 2 * KS); _hm.compose(_hp, _hq, _hs); bm.setMatrixAt(i, _hm);
      _hp.y = h * KS; _hs.y = 0.004; _hm.compose(_hp, _hq, _hs); edge.setMatrixAt(i, _hm); });            // a bright roof line on each
    bm.count = edge.count = list.length; holo.add(bm, edge);
    // rails: a dot of light wherever there is track
    const pts = []; const STEPG = 7;
    for (let x = HOLO.cx - HOLO.half; x <= HOLO.cx + HOLO.half; x += STEPG) for (let z = HOLO.cz - HOLO.half; z <= HOLO.cz + HOLO.half; z += STEPG) { if (!inside(x, z)) continue; const q = railsNear(x, z, STEPG * 0.75); for (const e of q) pts.push((e.x - HOLO.cx) * KS, Math.max(0.004, (e.y - holoG0) * KS + 0.004), (e.z - HOLO.cz) * KS); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const pm = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffe9a8, size: 0.022, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })); pm.userData.noCull = true; pm.frustumCulled = false; holo.add(pm);
    // the trains: one bar of light for every car
    holoCars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xff4455, transparent: true, opacity: 0.95, depthWrite: false }), 400); holoCars.userData.noCull = true; holoCars.frustumCulled = false; holoCars.count = 0; holo.add(holoCars);
    return { buildings: list.length, railDots: pts.length / 3 };
  }
  function updateHolo() {
    if (!holoBuilt) buildHolo();
    let n = 0;
    for (const e of cfg.trains()) { const tr = e.train; if (!tr || !tr.cars || !tr.cars[0]) continue; const p0 = tr.cars[0].group.position; if (Math.hypot(p0.x - HOLO.cx, p0.z - HOLO.cz) > HOLO.half + 250) continue;
      for (const c of tr.cars) { const p = c.group.position; if (n >= 400 || Math.hypot(p.x - HOLO.cx, p.z - HOLO.cz) > HOLO.half) continue;
        _he.set(0, c.group.rotation.y, 0); _hq.setFromEuler(_he); _hp.set((p.x - HOLO.cx) * KS, Math.max(0.012, (p.y - holoG0) * KS + 0.014), (p.z - HOLO.cz) * KS); _hs.set(0.02, 0.022, Math.max(0.03, (c.length || 18) * KS * 0.92)); _hm.compose(_hp, _hq, _hs); holoCars.setMatrixAt(n++, _hm); } }
    holoCars.count = n; holoCars.instanceMatrix.needsUpdate = true;
    return n;
  }

  let camT = 0, camK = 0, infoT = 0, infoK = 0, primed = false, pinsOn = false;
  const drawers = [() => drawDs(), null, () => drawRadio(), () => drawSched(), () => drawTracks()];
  function update(dt, px, pz) {
    const inRoom = px > X0 - 1 && px < XE + 1.5 && pz > HZ - 1 && pz < HZ + 14;
    const nearby = Math.hypot(px - room.x, pz - room.z) < 26;
    if (!nearby) return;
    if (!primed) { primed = true; drawDs(); drawAll(px, pz); drawRadio(); drawSched(); drawTracks(); }
    infoT -= dt; if (infoT <= 0) { infoT = inRoom ? 0.3 : 1.2; const k = infoK++ % 5; if (k === 1) drawAll(px, pz); else drawers[k](); }
    if (inRoom || Math.hypot(px - HOLO.x, pz - HOLO.z) < 14) updateHolo();
    camT -= dt; if (camT <= 0) { camT = inRoom ? 0.33 : 2.5; shoot(screens[camK++ % screens.length]); }
  }
  return { update, screens, shoot, sites: SITES, buildHolo, updateHolo, holo: HOLO, draw: () => { drawDs(); drawAll(room.x, room.z); drawRadio(); drawSched(); drawTracks(); } };
}
