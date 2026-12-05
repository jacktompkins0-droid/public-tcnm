// gfx/tubetunnel.js — the inside of a bored single-track tunnel, drawn for riding through at the front window:
// precast segment rings with their joints and bolt pockets, a lit LED fitting every 12 m on both walls, a cable tray,
// an escape walkway with a handrail, a concrete track slab with real sleepers and rails. Where the line runs under
// the sea it becomes a steel-ribbed glass tube, with the water room round it: light coming down from above, a sandy
// bottom with sea grass and rocks, and schools of fish and a few sea turtles swimming past (no snakes, no eels).
//
//   buildTubeTunnel({ P, railY, s0, s1, wet, floorAt, style, R })
//     P(s, off) -> [x, z]   the line's centre (off: metres to the right)     railY(s) the rail height
//     s0, s1                where the tube starts and ends along the line    wet(s): is this stretch under the sea?
//     floorAt(s) -> y       the sea bed above that stretch (keeps the water room under it)
//     ceilAt(s) -> y        the highest the lining may reach (under the roof of a ramp house near the ends)
//     style                 'concrete' (default) or 'gold' (dark lining, gold rings: the Jack Line)
//   -> { group, update(dt, viewer) }   update moves the fish while a viewer is near the wet part
// All of it is a handful of meshes: the lining in runs, the fittings, sleepers and ribs instanced.
import * as THREE from 'three';
import { mulberry32 } from '../util.js';

const STYLES = {
  concrete: { base: '#55585c', joint: '#2a2c2f', hi: '#787b7f', stain: 'rgba(60,50,40,0.10)', lamp: 0xfff1d0, rail: 0xb9c0c6, slab: '#6a6c6e', walk: 0x9a9b99, rib: 0x9aa3ab },
  gold: { base: '#1b1b20', joint: '#c9a03a', hi: '#2c2c33', stain: 'rgba(0,0,0,0.12)', lamp: 0xffe2a8, rail: 0xd4a83a, slab: '#141418', walk: 0x2a2a31, rib: 0xd4a83a },
};
const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(key, t);
  return t;
}
// the lining: u goes round the tube (0 at the floor), v along it; one picture = one 1.5 m ring
function liningTex(st, key) {
  return canvasTex('lining-' + key, 1024, 128, (g, w, h) => {
    const sh = g.createLinearGradient(0, 0, w, 0);                        // baked light: brighter on the walls where the lamps are
    sh.addColorStop(0, '#000'); sh.addColorStop(0.2, st.base); sh.addColorStop(0.32, st.hi); sh.addColorStop(0.5, st.base);
    sh.addColorStop(0.68, st.hi); sh.addColorStop(0.8, st.base); sh.addColorStop(1, '#000');
    g.fillStyle = sh; g.fillRect(0, 0, w, h);
    let s = 3; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 3000; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.05 * r()})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.fillStyle = st.joint; g.fillRect(0, 0, w, 4);                                                   // the ring joint
    for (let k = 0; k < 7; k++) { const x = (k + 0.5) * w / 7; g.fillRect(x, 0, 3, h); }             // segment joints (staggered each ring by the UV offset)
    for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect((k + 0.25) * w / 14, 10, 8, 6); }   // bolt pockets
    for (let k = 0; k < 4; k++) { g.fillStyle = st.stain; g.fillRect(r() * w, 0, 18 + r() * 40, h); }
  });
}
// the water room: u round, v along (one picture every 24 m)
function waterTex() {
  return canvasTex('water', 512, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);                        // floor (sand) · deep blue · light at the top · deep blue · sand
    gr.addColorStop(0, '#b8a77c'); gr.addColorStop(0.1, '#7d8e7c'); gr.addColorStop(0.17, '#0f4c66'); gr.addColorStop(0.32, '#1a7aa0');
    gr.addColorStop(0.5, '#4cc0de'); gr.addColorStop(0.68, '#1a7aa0'); gr.addColorStop(0.83, '#0f4c66'); gr.addColorStop(0.9, '#7d8e7c'); gr.addColorStop(1, '#b8a77c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const rnd = mulberry32(41);
    for (let i = 0; i < 18; i++) {                                         // shafts of light coming down
      const x = w * (0.3 + rnd() * 0.4), y = rnd() * h, lw = 10 + rnd() * 40;
      const lg = g.createLinearGradient(x - lw, 0, x + lw, 0); lg.addColorStop(0, 'rgba(210,250,255,0)'); lg.addColorStop(0.5, `rgba(210,250,255,${0.06 + rnd() * 0.08})`); lg.addColorStop(1, 'rgba(210,250,255,0)');
      g.fillStyle = lg; g.fillRect(x - lw, y - 200, lw * 2, 400);
    }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(230,250,255,${0.05 + rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }   // drifting specks
    for (const side of [0, 1]) for (let i = 0; i < 40; i++) {             // sea grass and rocks on the bottom
      const x0 = side ? w * (0.9 + rnd() * 0.07) : w * (0.03 + rnd() * 0.07), y = rnd() * h;
      if (i % 4 === 0) { g.fillStyle = ['#5b5a52', '#6d6a5e', '#4a4c48'][i % 3]; g.beginPath(); g.ellipse(x0, y, 8 + rnd() * 10, 14 + rnd() * 18, 0, 0, 7); g.fill(); continue; }
      g.strokeStyle = ['#3f6b3c', '#557f42', '#2f5a3a'][i % 3]; g.lineWidth = 2 + rnd() * 2;
      for (let b = 0; b < 4; b++) { g.beginPath(); g.moveTo(x0, y + b * 6); g.quadraticCurveTo(x0 + (side ? -1 : 1) * (10 + rnd() * 16), y + b * 6 + 8, x0 + (side ? -1 : 1) * (20 + rnd() * 30), y + b * 6 + (rnd() - 0.5) * 20); g.stroke(); }
    }
    const fade = g.createLinearGradient(0, 0, w, 0);                       // haze toward the far water
    fade.addColorStop(0.17, 'rgba(10,60,80,0.35)'); fade.addColorStop(0.5, 'rgba(10,60,80,0)'); fade.addColorStop(0.83, 'rgba(10,60,80,0.35)');
    g.fillStyle = fade; g.fillRect(0, 0, w, h);
  });
}
function slabTex(st, key) {
  return canvasTex('slab-' + key, 256, 256, (g, w, h) => {
    g.fillStyle = st.slab; g.fillRect(0, 0, w, h);
    let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 2500; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.07 * r()})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);              // the drains each side
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, 2);
  });
}

// a fish about 0.3 m long (scaled per instance), nose +z: a smooth body of revolution flattened sideways, a tail and a fin
function fishGeometry() {
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(Math.max(0.002, 0.055 * Math.sin(Math.PI * Math.pow(t, 0.8))), (t - 0.45) * 0.3)); }
  const body = new THREE.LatheGeometry(pts, 8); body.rotateX(Math.PI / 2); body.scale(0.55, 1, 1);
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.13, 0, 0.07, -0.2, 0, -0.07, -0.2, 0, 0.05, 0.0, 0, 0.09, -0.06, 0, 0.04, -0.08], 3));
  tail.computeVertexNormals();
  const g = mergeSimple([body, tail]);
  return g;
}
// a sea turtle about 1 m long: a domed shell, a head and four flippers
function turtleGeometry() {
  const shell = new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); shell.scale(0.8, 0.32, 1);
  const belly = new THREE.CircleGeometry(0.5, 16); belly.rotateX(Math.PI / 2); belly.scale(0.8, 1, 1);
  const head = new THREE.SphereGeometry(0.12, 10, 8); head.scale(0.9, 0.8, 1.2); head.translate(0, 0.03, 0.58);
  const parts = [shell, belly, head];
  for (const s of [-1, 1]) {
    const f = new THREE.SphereGeometry(0.3, 8, 6); f.scale(0.9, 0.08, 0.32); f.rotateY(s * 0.6); f.translate(s * 0.5, 0, 0.22); parts.push(f);
    const b = new THREE.SphereGeometry(0.14, 8, 6); b.scale(1, 0.1, 0.6); b.translate(s * 0.32, 0, -0.42); parts.push(b);
  }
  return mergeSimple(parts);
}
function mergeSimple(geos) {                                               // position + normal only
  const pos = [], nor = [];
  for (const g0 of geos) { const g = g0.index ? g0.toNonIndexed() : g0; if (!g.attributes.normal) g.computeVertexNormals(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

export function buildTubeTunnel({ P, railY, s0, s1, wet = () => false, floorAt = () => 1e9, ceilAt = () => 1e9, style = 'concrete', R = 3.1, walkSide = 1 }) {
  const st = STYLES[style] || STYLES.concrete;
  const group = new THREE.Group(); group.name = 'tube-tunnel';
  const STEP = 1.5, n = Math.max(1, Math.floor((s1 - s0) / STEP)), SIDES = 32, CY = 1.75;
  const at = (s) => { const [x, z] = P(s); return { x, z, y: railY(s) }; };
  // the line's own axes at s: along (ax, az), right (rx, rz)
  const [ax0, az0] = P(s0), [ax1, az1] = P(s0 + 1); const AX = ax1 - ax0, AZ = az1 - az0, RX = AZ, RZ = -AX;
  const noCull = (m) => { m.frustumCulled = false; m.userData.noCull = true; m.__noCull = true; group.add(m); return m; };

  // ---- lining runs: concrete (or gold) where dry, glass with the water room outside where wet ----
  const runs = []; { let cur = null; for (let i = 0; i <= n; i++) { const w = !!wet(s0 + i * STEP); if (!cur || cur.w !== w) { if (cur) cur.i1 = i; cur = { w, i0: i, i1: n }; runs.push(cur); } } }
  const lin = new THREE.MeshBasicMaterial({ map: liningTex(st, style), side: THREE.DoubleSide });
  const waterMat = new THREE.MeshBasicMaterial({ map: waterTex(), side: THREE.DoubleSide, fog: false });
  const tube = (i0, i1, radius, mat, vScale, roomFor) => {
    const pos = [], uv = [], idx = [];
    for (let i = i0; i <= i1; i++) {
      const s = s0 + i * STEP, p = at(s), cy = p.y + CY, row = i - i0;
      const rr = roomFor ? Math.max(R + 2, Math.min(radius, floorAt(s) - cy - 1.2)) : radius;
      const top = roomFor ? 1e9 : ceilAt(s);                          // (flattened under a building's roof near the ends: cut and cover)
      for (let k = 0; k <= SIDES; k++) { const a = (k / SIDES) * Math.PI * 2; pos.push(p.x + RX * Math.sin(a) * rr, Math.min(top, cy - Math.cos(a) * rr), p.z + RZ * Math.sin(a) * rr); uv.push(k / SIDES, s / vScale); }
      if (row) for (let k = 0; k < SIDES; k++) { const a0 = (row - 1) * (SIDES + 1) + k, b0 = row * (SIDES + 1) + k; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return noCull(new THREE.Mesh(g, mat));
  };
  const wetRuns = [];
  for (const run of runs) {
    if (!run.w) { tube(run.i0, run.i1, R, lin, 1.5, false); continue; }
    tube(run.i0, run.i1, 14, waterMat, 24, true);
    wetRuns.push(run);
  }
  const RX_ = RX, RZ_ = RZ;
  const dummy = new THREE.Object3D();
  const yawOf = Math.atan2(AX, AZ);
  // ---- steel ribs of the glass tube (a ring every 3 m) and the glazing bars along it ----
  if (wetRuns.length) {
    const ribs = []; for (const run of wetRuns) for (let i = run.i0; i <= run.i1; i += 2) ribs.push(s0 + i * STEP);
    const ring = new THREE.TorusGeometry(R, 0.07, 6, 40); ring.scale(1, 1, 1.6);
    const im = new THREE.InstancedMesh(ring, new THREE.MeshStandardMaterial({ color: st.rib, metalness: 0.8, roughness: 0.35, emissive: 0x223038, emissiveIntensity: 0.6 }), ribs.length);
    ribs.forEach((s, k) => { const p = at(s); dummy.position.set(p.x, p.y + CY, p.z); dummy.rotation.set(0, yawOf, 0); dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix); });
    noCull(im);
    // the glass itself: a faint sheen, and glazing bars every 45° along the whole wet stretch
    for (const run of wetRuns) {
      const ga = run.i0, gb = run.i1, pos = [], idx = [];
      for (let i = ga; i <= gb; i++) { const s = s0 + i * STEP, p = at(s), cy = p.y + CY; for (let k = 0; k <= SIDES; k++) { const a = (k / SIDES) * Math.PI * 2; pos.push(p.x + RX_ * Math.sin(a) * (R + 0.02), cy - Math.cos(a) * (R + 0.02), p.z + RZ_ * Math.sin(a) * (R + 0.02)); } if (i > ga) for (let k = 0; k < SIDES; k++) { const a0 = (i - 1 - ga) * (SIDES + 1) + k, b0 = (i - ga) * (SIDES + 1) + k; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      const gm = noCull(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xbfe8f5, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide })));
      gm.renderOrder = 3;
      const bars = [];
      for (const a of [0.75, 1.25, 1.75, 2.25, 2.75, 3.25, 3.75, 4.25, 4.75, 5.25].map((t) => t * Math.PI / 3)) {
        const bp = [], bi = []; const r2 = R - 0.03, tw = 0.035;
        for (let i = ga; i <= gb; i++) { const s = s0 + i * STEP, p = at(s), cy = p.y + CY; for (const d of [-tw, tw]) { const aa = a + d / R; bp.push(p.x + RX_ * Math.sin(aa) * r2, cy - Math.cos(aa) * r2, p.z + RZ_ * Math.sin(aa) * r2); } if (i > ga) { const o = (i - 1 - ga) * 2; bi.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
        const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setIndex(bi); bars.push(bg);
      }
      for (const bg of bars) noCull(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0x6f7b84, side: THREE.DoubleSide })));
    }
  }

  // ---- the track slab, the walkway, the cable tray (ribbons along the line) ----
  const ribbon = (offA, yA, offB, yB, mat, vScale = 3) => {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const s = s0 + i * STEP, y = railY(s);
      const [xa, za] = P(s, offA), [xb, zb] = P(s, offB);
      pos.push(xa, y + yA, za, xb, y + yB, zb); uv.push(0, s / vScale, 1, s / vScale);
      if (i) { const a0 = (i - 1) * 2; idx.push(a0, a0 + 2, a0 + 1, a0 + 1, a0 + 2, a0 + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return noCull(new THREE.Mesh(g, mat));
  };
  const slabMat = new THREE.MeshBasicMaterial({ map: slabTex(st, style), side: THREE.DoubleSide });
  ribbon(walkSide > 0 ? -1.95 : -1.65, -0.2, walkSide > 0 ? 1.65 : 1.95, -0.2, slabMat, 4);
  const W = walkSide, walkMat = new THREE.MeshBasicMaterial({ color: st.walk, side: THREE.DoubleSide }), edgeMat = new THREE.MeshBasicMaterial({ color: 0xe4b51c, side: THREE.DoubleSide });
  ribbon(W * 1.65, -0.2, W * 1.65, 0.72, new THREE.MeshBasicMaterial({ color: 0x55585c, side: THREE.DoubleSide }));   // the walkway's face
  ribbon(W * 1.65, 0.72, W * 2.62, 0.72, walkMat);                                                                     // its top
  ribbon(W * 1.65, 0.721, W * 1.8, 0.721, edgeMat);                                                                    // yellow edge line
  for (const yy of [1.62, 1.17]) ribbon(W * 2.55, yy, W * 2.55, yy + 0.04, new THREE.MeshBasicMaterial({ color: 0xd8dce0, side: THREE.DoubleSide }));   // handrail
  ribbon(-W * 2.7, 2.55, -W * 2.4, 2.55, new THREE.MeshBasicMaterial({ color: 0x3a3d40, side: THREE.DoubleSide }));   // cable tray on the far wall
  ribbon(-W * 2.7, 2.6, -W * 2.7, 2.5, new THREE.MeshBasicMaterial({ color: 0x1a1c1e, side: THREE.DoubleSide }));

  // ---- rails: head, two sides of the web (a real section, 1.435 m gauge) ----
  const railMat = new THREE.MeshStandardMaterial({ color: st.rail, metalness: 0.85, roughness: 0.3 });
  const railWeb = new THREE.MeshBasicMaterial({ color: 0x3a3632, side: THREE.DoubleSide });
  for (const o of [-0.7175, 0.7175]) {
    ribbon(o - 0.036, 0, o + 0.036, 0, railMat);
    ribbon(o - 0.036, 0, o - 0.036, -0.16, railWeb); ribbon(o + 0.036, 0, o + 0.036, -0.16, railWeb);
  }
  // ---- sleepers (instanced, every 0.65 m) ----
  {
    const ns = Math.floor((s1 - s0) / 0.65), geo = new THREE.BoxGeometry(2.4, 0.14, 0.24);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: style === 'gold' ? 0x26262c : 0x8a8781 }), ns);
    for (let k = 0; k < ns; k++) { const s = s0 + 0.3 + k * 0.65, p = at(s); dummy.position.set(p.x, p.y - 0.2 + 0.05, p.z); dummy.rotation.set(0, yawOf, 0); dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix); }
    noCull(im);
  }
  // ---- LED fittings on both walls every 12 m where the tunnel is dry; low blue up-lights in the glass tube ----
  {
    const spots = [];
    for (let s = s0 + 6; s < s1 - 2; s += 12) for (const side of [-1, 1]) spots.push([s, side, !!wet(s)]);
    const geo = new THREE.BoxGeometry(0.16, 0.1, 1.4);
    const dry = spots.filter((p) => !p[2]), wetS = spots.filter((p) => p[2]);
    const put = (list, mat, h, off) => {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      list.forEach(([s, side], k) => { const p = at(s), [x, z] = P(s, side * off); dummy.position.set(x, p.y + h, z); dummy.rotation.set(0, yawOf, 0); dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix); });
      im.count = list.length; noCull(im);
    };
    put(dry, new THREE.MeshBasicMaterial({ color: st.lamp, toneMapped: false }), 3.2, 2.72);
    put(wetS, new THREE.MeshBasicMaterial({ color: 0x9fe6ff, toneMapped: false }), 0.85, 2.48);
  }

  // ---- fish and turtles in the water room ----
  let update = () => {};
  if (wetRuns.length) {
    const rnd = mulberry32(2027);
    const wetLen = wetRuns.map((r) => [s0 + r.i0 * STEP, s0 + r.i1 * STEP]);
    const pick = () => { const r = wetLen[Math.floor(rnd() * wetLen.length)]; return r[0] + rnd() * (r[1] - r[0]); };
    const fishMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.5 });
    const SCHOOLS = 44, PER = 12, nf = SCHOOLS * PER;
    const fish = new THREE.InstancedMesh(fishGeometry(), fishMat, nf);
    const turtles = new THREE.InstancedMesh(turtleGeometry(), new THREE.MeshStandardMaterial({ color: 0x6b7a4a, roughness: 0.7 }), 8);
    const COLS = [0xc9d2d8, 0xd9c36a, 0x8fb8d0, 0xe0a04a, 0xb8c4cc, 0xd07a6a];
    const schools = [];
    for (let k = 0; k < SCHOOLS; k++) {
      const s = pick(), side = rnd() < 0.5 ? -1 : 1, col = new THREE.Color(COLS[k % COLS.length]);
      const sc = { s, side, off: R + 1.0 + rnd() * 3.5, h: -1.2 + rnd() * 4.5, dir: rnd() < 0.5 ? 1 : -1, v: 0.6 + rnd() * 1.2, size: 1.4 + rnd() * 1.6, m: [] };
      for (let j = 0; j < PER; j++) { sc.m.push({ dx: (rnd() - 0.5) * 2.5, dy: (rnd() - 0.5) * 1.4, dz: (rnd() - 0.5) * 4, ph: rnd() * 6.28 }); fish.setColorAt(k * PER + j, col.clone().multiplyScalar(0.85 + rnd() * 0.3)); }
      schools.push(sc);
    }
    const tl = []; for (let k = 0; k < 8; k++) tl.push({ s: pick(), side: rnd() < 0.5 ? -1 : 1, off: R + 2.5 + rnd() * 4, h: -0.5 + rnd() * 4, dir: rnd() < 0.5 ? 1 : -1, ph: rnd() * 6.28 });
    noCull(fish); noCull(turtles);
    const span = wetLen.reduce((a, r) => a + r[1] - r[0], 0);
    const wrapS = (s) => { for (const r of wetLen) if (s >= r[0] && s <= r[1]) return s; const r = wetLen[0]; return s < r[0] ? wetLen[wetLen.length - 1][1] : r[0]; };
    let t = 0;
    const place = () => {
      for (let k = 0; k < SCHOOLS; k++) {
        const sc = schools[k];
        for (let j = 0; j < PER; j++) {
          const f = sc.m[j], s = sc.s + f.dz, p = at(s), off = sc.side * (sc.off + f.dx + 0.3 * Math.sin(t * 0.7 + f.ph));
          const [x, z] = P(s, off);
          const room = Math.max(R + 2, Math.min(14, floorAt(s) - p.y - CY - 1.2)) - 0.6;
          const yy = Math.min(p.y + CY + sc.h + f.dy + 0.2 * Math.sin(t * 1.3 + f.ph), p.y + CY + room * 0.8);
          dummy.position.set(x, yy, z);
          dummy.rotation.set(0, yawOf + (sc.dir > 0 ? 0 : Math.PI) + 0.25 * Math.sin(t * 6 + f.ph), 0);
          dummy.scale.setScalar(sc.size); dummy.updateMatrix(); fish.setMatrixAt(k * PER + j, dummy.matrix);
        }
      }
      tl.forEach((u, k) => {
        const p = at(u.s), [x, z] = P(u.s, u.side * u.off);
        dummy.position.set(x, p.y + CY + u.h + 0.3 * Math.sin(t * 0.4 + u.ph), z);
        dummy.rotation.set(0.15 * Math.sin(t * 0.5 + u.ph), yawOf + (u.dir > 0 ? 0 : Math.PI), 0.1 * Math.sin(t * 0.8 + u.ph));
        dummy.scale.setScalar(1); dummy.updateMatrix(); turtles.setMatrixAt(k, dummy.matrix);
      });
      fish.instanceMatrix.needsUpdate = true; turtles.instanceMatrix.needsUpdate = true;
    };
    if (fish.instanceColor) fish.instanceColor.needsUpdate = true;
    place(); fish.visible = turtles.visible = false;
    // centre of the wet part, to know when someone is near enough to see it
    const mid = at((wetLen[0][0] + wetLen[wetLen.length - 1][1]) / 2), reachR = span / 2 + 60;
    update = (dt, viewer) => {
      const near = !viewer || Math.hypot(viewer.x - mid.x, viewer.z - mid.z) <= reachR;
      fish.visible = turtles.visible = near;                               // (about 70k triangles: drawn only near the tube)
      if (!near) return;
      t += dt;
      for (const sc of schools) { sc.s += sc.dir * sc.v * dt; const w = wrapS(sc.s); if (w !== sc.s) sc.s = w; }
      for (const u of tl) { u.s += u.dir * 0.45 * dt; const w = wrapS(u.s); if (w !== u.s) u.s = w; }
      place();
    };
  }
  return { group, update };
}
