// cotacircuit.js — everything round the whole lap of the Circuit of the Americas that is not the pit straight:
//   - the catch fences: a concrete wall with a 3.2 m steel mesh fence on top, both sides of the track all the way
//     round (and round the pit lane), and solid to walk into: nobody gets onto the track or into the pit lane;
//   - footbridges over the track (stairs both ends, truss sides), the only way across;
//   - grandstands round the lap (and the main one on the straight) where you can sit down (E) and watch;
//   - the Observation Tower: 77 m, the red steel "veil" of 17 tubes, a lift to the 70 m deck.
// Everything is placed from the track itself (s along it, lat across it: + is the same side as cotalayout's n),
// with a check that nothing comes nearer than the fence to any part of the track.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addWalkable, addBlocker, heightAt, meshHeightAt } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const FENCE = 33;            // metres from the middle of the track to the fence (track 16 + kerb + run-off)
const MESH_H = 3.2, WALL_H = 1.0;

function chainTex() {
  // chain-link: 8 diamonds across a 0.8 m tile (10 cm mesh); far off the mip levels blend to a grey haze, as real mesh does
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(200,205,212,0.95)'; g.lineWidth = 1.6;
  for (let k = -8; k <= 8; k++) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16 + 128, 128); g.stroke(); g.beginPath(); g.moveTo(k * 16 + 128, 0); g.lineTo(k * 16, 128); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function wordsTex(text, bg, fg, w = 1024, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; let size = Math.round(h * 0.62);
  g.font = `bold ${size}px "Segoe UI", Verdana, sans-serif`; while (g.measureText(text).width > w * 0.92 && size > 12) { size -= 2; g.font = `bold ${size}px "Segoe UI", Verdana, sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function sign(group, w, h, text, bg, fg, x, y, z, yaw, px = 1024) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: wordsTex(text, bg, fg, px, Math.max(32, Math.round(px * h / w))), side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = yaw; m.updateMatrix(); m.matrixAutoUpdate = false; group.add(m); return m;
}

// o: { track, pit, A, trackY, YAW, crowdParts, garage: { a0, a1 } }
export function buildCircuitExtras(group, o) {
  const { track, pit, A } = o, L = track.L;
  const _a = new THREE.Vector3(), _t = new THREE.Vector3();
  const wrapS = (s) => ((s % L) + L) % L;
  const dS = (a, b) => { const d = Math.abs(wrapS(a) - wrapS(b)); return Math.min(d, L - d); };
  // ---- the track, sampled every 4 m, and a grid to find the nearest part of it fast ----
  const N = Math.round(L / 4), ds = L / N;
  const X = new Float64Array(N), Y = new Float64Array(N), Z = new Float64Array(N), TX = new Float64Array(N), TZ = new Float64Array(N);
  for (let i = 0; i < N; i++) { track.posAt(i * ds, _a); track.tanAt(i * ds, _t); const l = Math.hypot(_t.x, _t.z) || 1; X[i] = _a.x; Y[i] = _a.y; Z[i] = _a.z; TX[i] = _t.x / l; TZ[i] = _t.z / l; }
  const CELL = 60, grid = new Map(), key = (cx, cz) => cx * 100003 + cz;
  for (let i = 0; i < N; i++) { const k = key(Math.floor(X[i] / CELL), Math.floor(Z[i] / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  // the nearest distance from (x, z) to the middle of the track, leaving out the part within `skip` metres of s
  function nearTrack(x, z, s = null, skip = 0) {
    let best = 1e9; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const list = grid.get(key(cx + dx, cz + dz)); if (!list) continue;
      for (const i of list) { if (s != null && dS(i * ds, s) < skip) continue; const d = Math.hypot(X[i] - x, Z[i] - z); if (d < best) best = d; }
    }
    return best;
  }
  const frame = (s) => { const f = wrapS(s) / ds, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
    const tx = TX[i] + (TX[j] - TX[i]) * t, tz = TZ[i] + (TZ[j] - TZ[i]) * t, l = Math.hypot(tx, tz) || 1;
    return { x: X[i] + (X[j] - X[i]) * t, y: Y[i] + (Y[j] - Y[i]) * t, z: Z[i] + (Z[j] - Z[i]) * t, tx: tx / l, tz: tz / l, nx: tz / l, nz: -tx / l }; };
  const ground = (x, z) => { const h = meshHeightAt(x, z), t = heightAt(x, z); return Number.isFinite(h) ? Math.min(h, t) : t; };   // (the lower of the drawn and the walked ground: nothing starts in the air)
  const inArc = (s, a, b) => { s = wrapS(s); a = wrapS(a); b = wrapS(b); return a <= b ? s >= a && s <= b : s >= a || s <= b; };

  // ---- the fences ----
  // how far out each side's fence stands: 33 m, closer in on the inside of a tight bend (never nearer than 19 m),
  // 22 m in front of the main grandstand, out past the pit lane on the paddock side; none in front of the garages
  // (the garage building is the wall there) and none where it would stand on another part of the track
  const curv = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = (i - 3 + N) % N, b = (i + 3) % N; curv[i] = ((TX[b] - TX[a]) * TZ[i] - (TZ[b] - TZ[a]) * TX[i]) / (6 * ds); }   // + bends toward +lat
  const sA = (a) => wrapS(a);                                         // along the pit straight, s is a (the start line is s = 0)
  const offsets = [-1, 1].map((side) => {
    const raw = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const s = i * ds;
      let d = FENCE;
      let rmin = 1e9; for (let k = -12; k <= 12; k++) { const j = (i + k + N) % N; if (curv[j] * side > 0) rmin = Math.min(rmin, 1 / Math.abs(curv[j])); }
      if (rmin < 1e8) d = Math.min(d, Math.max(19, rmin * 0.72));
      if (side < 0 && inArc(s, sA(-470), sA(60))) d = 22;                                  // the main grandstand
      if (side > 0 && inArc(s, pit.in0 - 40, pit.out1 + 30)) d = 42;                      // round the pit lane
      if (side < 0 && o.pit2 && inArc(s, o.pit2.in0 - 40, o.pit2.out1 + 30)) d = 42;      // round the support pit lane on the back straight (cotasupport.js)
      raw[i] = d;
    }
    const sm = new Float64Array(N);                                     // smoothed (a moving minimum, then an average)
    const mn = new Float64Array(N); for (let i = 0; i < N; i++) { let m = 1e9; for (let k = -5; k <= 5; k++) m = Math.min(m, raw[(i + k + N) % N]); mn[i] = m; }
    for (let i = 0; i < N; i++) { let t = 0; for (let k = -5; k <= 5; k++) t += mn[(i + k + N) % N]; sm[i] = t / 11; }
    return sm;
  });
  const fenceAt = (side, i) => { const d = offsets[side > 0 ? 1 : 0][i]; return [X[i] + TZ[i] * d * side, Z[i] - TX[i] * d * side]; };
  const skipFence = (side, i) => {
    const s = i * ds;
    if (side > 0 && inArc(s, sA(o.garage.a0 + 1), sA(o.garage.a1 - 1))) return true;          // the garages are the wall here
    if (side < 0 && o.garage2 && inArc(s, o.garage2.s0 + 1, o.garage2.s1 - 1)) return true;   // the support garages too
    for (const g of o.fenceGaps || []) if (g.side === side && inArc(s, sA(g.a0), sA(g.a1))) return true;   // a gateway (cotapitwalk.js hangs a gate in it)
    const [x, z] = fenceAt(side, i);
    return nearTrack(x, z, s, 120) < 19;                                // it would stand on (or right by) another part of the track
  };
  const fences = { runs: [], blockers: 0, blk: [] };          // (blk: the fence blockers, for the shuttle bus's lane)
  // (for the marshals' walkway inside the fence, cotasafety.js: how far out the fence is at s, and whether it stands there)
  fences.offAt = (side, s) => offsets[side > 0 ? 1 : 0][Math.floor(wrapS(s) / ds) % N];
  fences.keptAt = (side, s) => !skipFence(side, Math.floor(wrapS(s) / ds) % N);
  fences.ground = ground; fences.frame = frame; fences.nearTrack = nearTrack;
  {
    const tex = chainTex();
    const meshMat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.02, depthWrite: false, side: THREE.DoubleSide, color: 0xd5d9de });
    const wallParts = [], postPos = [];
    const meshV = [], meshUV = [], meshI = [];
    for (const side of [-1, 1]) {
      // runs of fence: consecutive samples that are kept
      const keep = new Uint8Array(N); for (let i = 0; i < N; i++) keep[i] = skipFence(side, i) ? 0 : 1;
      let start = keep.findIndex((k) => !k); if (start < 0) start = 0;
      let run = null;
      const flush = () => { if (run && run.length > 1) fences.runs.push({ side, pts: run }); run = null; };
      for (let k = 1; k <= N; k++) {
        const i = (start + k) % N;
        if (!keep[i]) { flush(); continue; }
        const [x, z] = fenceAt(side, i), y = Math.max(ground(x, z), Y[i] - 0.4);
        (run || (run = [])).push({ x, z, y, i });
      }
      if (run && keep.every((k) => k)) run.push(run[0]);         // a whole loop with no gap: close it
      flush();
    }
    for (const r of fences.runs) {
      const P = r.pts;
      // the mesh: one strip, the wall: boxes between samples, posts every 3rd sample (12 m)
      let u = 0; const v0 = meshV.length / 3;
      P.forEach((p, k) => {
        if (k) u += Math.hypot(p.x - P[k - 1].x, p.z - P[k - 1].z);
        meshV.push(p.x, p.y + WALL_H, p.z, p.x, p.y + WALL_H + MESH_H, p.z); meshUV.push(u / 0.8, 0, u / 0.8, MESH_H / 0.8);
        if (k) { const a = v0 + (k - 1) * 2, b = v0 + k * 2; meshI.push(a, b, a + 1, a + 1, b, b + 1); }
        if (k % 3 === 0) postPos.push(p.x, p.y, p.z);
        if (k) {
          const q = P[k - 1], len = Math.hypot(p.x - q.x, p.z - q.z), yaw = Math.atan2(p.x - q.x, p.z - q.z), lo = Math.min(p.y, q.y) - 1.2;
          for (const hy of [WALL_H + MESH_H, WALL_H + 0.05, WALL_H + MESH_H * 0.5]) wallParts.push({ geo: B(0.07, 0.07, len + 0.05), color: 0x8b9199, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + hy, z: (p.z + q.z) / 2, ry: yaw });
          wallParts.push({ geo: B(0.55, WALL_H + (Math.max(p.y, q.y) - lo), len + 0.3), color: k % 2 ? 0xe6e6e2 : 0xdedfda, x: (p.x + q.x) / 2, y: (lo + Math.max(p.y, q.y) + WALL_H) / 2, z: (p.z + q.z) / 2, ry: yaw });
        }
      });
      // what you walk into: straight-ish lengths of up to 40 m
      let k0 = 0;
      for (let k = 1; k < P.length; k++) {
        const a = P[k0], b = P[k], len = Math.hypot(b.x - a.x, b.z - a.z);
        const h0 = Math.atan2(P[k0 + 1].x - a.x, P[k0 + 1].z - a.z), h1 = Math.atan2(b.x - P[k - 1].x, b.z - P[k - 1].z);
        let dh = Math.abs(h1 - h0); if (dh > Math.PI) dh = Math.PI * 2 - dh;
        if (len > 40 || dh > 0.07 || k === P.length - 1) {
          const e = k === P.length - 1 ? b : P[k - 1 > k0 ? k - 1 : k];
          const l2 = Math.hypot(e.x - a.x, e.z - a.z);
          if (l2 > 0.5) { fences.blk.push(addBlocker((a.x + e.x) / 2, (a.z + e.z) / 2, Math.atan2(e.x - a.x, e.z - a.z), 0.45, l2 / 2 + 0.6, Math.max(a.y, e.y) + WALL_H + MESH_H)); fences.blockers++; }
          k0 = e === b ? k : k - 1;
        }
      }
    }
    const wall = new THREE.Mesh(mergeParts(wallParts), PART_MAT); wall.receiveShadow = true; wall.matrixAutoUpdate = false; group.add(wall);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(meshV, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(meshUV, 2)); g.setIndex(meshI); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, meshMat); mesh.matrixAutoUpdate = false; group.add(mesh);
    const postGeo = new THREE.CylinderGeometry(0.07, 0.08, WALL_H + MESH_H + 0.2, 8); postGeo.translate(0, (WALL_H + MESH_H + 0.2) / 2, 0);
    const posts = new THREE.InstancedMesh(postGeo, new THREE.MeshLambertMaterial({ color: 0x8b9199 }), postPos.length / 3);
    const m4 = new THREE.Matrix4();
    for (let k = 0; k < postPos.length / 3; k++) { m4.makeTranslation(postPos[k * 3], postPos[k * 3 + 1], postPos[k * 3 + 2]); posts.setMatrixAt(k, m4); }
    posts.matrixAutoUpdate = false; group.add(posts);
    // where the fence meets the garage building's ends, close the gap
    for (const a of [o.garage.a0, o.garage.a1]) { const [x, z] = A(a, 42.5); addBlocker(x, z, o.YAW, 2.6, 0.5, o.trackY(a) + WALL_H + MESH_H); fences.blockers++; }
    // the gateways: where the fence stops each side of the gap (the gate is hung between these two points)
    fences.gaps = (o.fenceGaps || []).map((g) => {
      const i0 = Math.floor(sA(g.a0) / ds) % N, i1 = Math.ceil(sA(g.a1) / ds) % N;
      const end = (i) => { const [x, z] = fenceAt(g.side, i); return { x, z, y: Math.max(ground(x, z), Y[i] - 0.4) }; };
      return { ...g, from: end(i0), to: end(i1), wallH: WALL_H, meshH: MESH_H };
    });
    if (o.garage2) for (const s of [o.garage2.s0, o.garage2.s1]) { const f = frame(s); addBlocker(f.x - f.nx * 42.5, f.z - f.nz * 42.5, Math.atan2(f.tx, f.tz), 2.6, 0.5, f.y + WALL_H + MESH_H); fences.blockers++; }
  }

  const footprints = [];          // [x, z, radius] of what stands beside the track, for the check
  const amenities = [];           // E prompts (lifts, seats): { x, y?, z, r, label, use(ctx) }

  // ---- footbridges ----
  // A bridge across the track at s, deck from lat -l0 to +l1, 7.2 m clear over the asphalt, stairs at both ends
  // down to the ground beyond the fence. Truss sides, a banner facing each way. The deck, the steps and the side
  // rails are walkable and solid; under it you walk free.
  const bridges = [];
  function footbridge(s, l0, l1, banner = 'CIRCUIT OF THE AMERICAS') {
    const f = frame(s), H = f.y + 7.4, W = 1.7, parts = [], yawN = Math.atan2(f.nx, f.nz), yawT = Math.atan2(f.tx, f.tz);
    const P = (lat, along = 0) => [f.x + f.nx * lat + f.tx * along, f.z + f.nz * lat + f.tz * along];
    const len = l0 + l1, mid = (l1 - l0) / 2;
    { const [x, z] = P(mid); parts.push({ geo: B(W * 2, 0.35, len), color: 0x8f949c, x, y: H - 0.18, z, ry: yawN }); addWalkable(x, z, yawN, W, len / 2, H); }
    // trusses: top and bottom chords, posts and diagonals, a mesh panel; the rails are what you cannot walk through
    for (const sd of [-1, 1]) {
      const [x, z] = P(mid, sd * W);
      parts.push({ geo: B(0.22, 0.22, len), color: 0xc8102e, x, y: H + 1.5, z, ry: yawN }, { geo: B(0.22, 0.3, len), color: 0xc8102e, x, y: H - 0.1, z, ry: yawN });
      for (let k = 0; k <= Math.round(len / 3); k++) {
        const l = -l0 + k * len / Math.round(len / 3), [px, pz] = P(l, sd * W);
        parts.push({ geo: B(0.14, 1.5, 0.14), color: 0xc8102e, x: px, y: H + 0.75, z: pz, ry: yawN });
        if (k) { const [dx, dz] = P(l - len / Math.round(len / 3) / 2, sd * W); parts.push({ geo: B(0.1, Math.hypot(1.5, len / Math.round(len / 3)), 0.1).rotateX((k % 2 ? 1 : -1) * Math.atan2(len / Math.round(len / 3), 1.5)), color: 0xa50d26, x: dx, y: H + 0.75, z: dz, ry: yawN }); }
      }
      parts.push({ geo: B(0.04, 1.2, len), color: 0x9aa3ad, x, y: H + 0.7, z, ry: yawN });
      addBlocker(x, z, yawN, 0.2, len / 2, H + 1.6, H - 0.6);
    }
    // piers just outside the fences, and stairs from each end down to the ground
    const ends = [];
    for (const [lat, dir] of [[-l0, -1], [l1, 1]]) {
      for (const sd of [-1, 1]) { const [x, z] = P(lat - dir * 1.2, sd * (W - 0.2)), g = ground(x, z); parts.push({ geo: B(0.6, H - g + 0.5, 0.6), color: 0x9aa0a8, x, y: (H + g) / 2 - 0.25, z, ry: yawN }); }
      const [ex, ez] = P(lat); let gEnd = ground(ex, ez);
      // steps 0.28 m high, 0.36 m deep, straight on out
      const rise = Math.max(0.5, H - gEnd), n = Math.ceil(rise / 0.28);
      for (let k = 0; k < n; k++) {
        const y = H - (k + 1) * (rise / n), l = lat + dir * (k + 0.5) * 0.36, [x, z] = P(l);
        const gg = ground(x, z);
        parts.push({ geo: B(W * 2, Math.max(0.3, y - gg + 0.3), 0.37), color: 0x8f949c, x, y: (y + gg - 0.3) / 2 + 0.0, z, ry: yawN });
        addWalkable(x, z, yawN, W, 0.19, y);
      }
      const lEnd = lat + dir * n * 0.36;
      for (const sd of [-1, 1]) { const [x, z] = P(lat + dir * n * 0.18, sd * W); const run = n * 0.36, sl = Math.hypot(run, rise); parts.push({ geo: B(0.08, 0.08, sl).rotateX(dir * Math.atan2(rise, run)), color: 0x5a5f66, x, y: H - rise / 2 + 1.0, z, ry: yawN }); for (let q = 0; q <= n; q += 4) { const [qx, qz] = P(lat + dir * q * 0.36, sd * W); parts.push({ geo: B(0.07, 1.0, 0.07), color: 0x5a5f66, x: qx, y: H - q * (rise / n) + 0.5, z: qz }); } addBlocker(x, z, yawN, 0.15, n * 0.18, H + 1.2, gEnd - 0.5); }
      ends.push(P(lEnd));
      footprints.push([...P((lat + lEnd) / 2), Math.abs(lEnd - lat) / 2 + 2, 'bridge stairs']);
    }
    group.add(Object.assign(new THREE.Mesh(mergeParts(parts), PART_MAT), { castShadow: true, receiveShadow: true }));
    for (const sd of [-1, 1]) { const [x, z] = P(0, sd * (W + 0.15)); sign(group, Math.min(26, len * 0.5), 1.4, banner, '#c8102e', '#ffffff', x, H - 1.0, z, yawT + (sd > 0 ? 0 : Math.PI)); }
    bridges.push({ s, ends, H });
  }

  // ---- grandstands round the lap ----
  // A stand is straight, on the outside of the track at s, set back so its front row is 6 m behind the fence
  // and clear of every part of the track. Rows of seats rise 0.5 m every 0.85 m, on a solid concrete bowl down to
  // the ground (nothing hangs in the air); a roof on columns over the top rows; a crowd in the seats. E sits you down.
  const stands = [];
  const rngC = mulberry32(1906);
  function grandstand(name, s, side, len, rows, opts = {}) {
    if (!side) { const i = Math.round(wrapS(s) / ds); let c = 0; for (let k = -15; k <= 15; k++) c += curv[(i + k + N) % N]; side = c > 0 ? -1 : 1; }   // the outside of the bend
    const f = frame(s), out = [f.nx * side, f.nz * side], al = [f.tx, f.tz];
    const RD = 0.85, RH = 0.5, depth = rows * RD;
    const pt = (u, w, d0) => [f.x + al[0] * u + out[0] * (d0 + w), f.z + al[1] * u + out[1] * (d0 + w)];
    // how far out: every corner and edge point at least 40 m from any part of the track (6 m behind the fence)
    let d0 = opts.d0 ?? 40;
    for (let tries = 0; tries < 60; tries++) {
      let ok = true;
      for (let k = 0; k <= 8 && ok; k++) for (const w of [0, depth + 3]) { const [x, z] = pt(-len / 2 + len * k / 8, w, d0); if (nearTrack(x, z) < 40) ok = false; }
      if (ok) break; d0 += 2;
    }
    let gMin = 1e9, gMax = -1e9;
    for (let k = 0; k <= 8; k++) for (const w of [-4, 0, depth / 2, depth + 3]) { const [x, z] = pt(-len / 2 + len * k / 8, w, d0); const g = ground(x, z); gMin = Math.min(gMin, g); gMax = Math.max(gMax, g); }
    const y0 = gMax + 0.3, yaw = Math.atan2(-out[0], -out[1]), yawAl = Math.atan2(al[0], al[1]), yawX = yawAl + Math.PI / 2;   // yawX: a box's width (x) runs along the stand   // yaw: facing the track
    const parts = [], spots = [], rowsOut = [];
    const P = (u, w) => pt(u, w, d0);
    // the front walkway and steps up from the ground in front, if the ground falls away
    { const [x, z] = P(0, -2); parts.push({ geo: B(len + 4, y0 - gMin + 1.0, 4), color: 0xbfc2c4, x, y: (y0 + gMin - 1) / 2, z, ry: yawX }); addWalkable(x, z, yawX, len / 2 + 2, 2, y0); }
    const gFront = Math.min(...[-len / 2, 0, len / 2].map((u) => ground(...P(u, -4.5))));
    for (let k = 1, h = y0 - 0.3; h > gFront + 0.3; k++, h -= 0.3) { const [x, z] = P(0, -4 - k * 0.36 + 0.18); parts.push({ geo: B(10, h - gFront + 0.6, 0.37), color: 0xbfc2c4, x, y: (h + gFront - 0.6) / 2, z, ry: yawX }); addWalkable(x, z, yawX, 5, 0.19, h - 0.3); if (k > 40) break; }
    for (let r = 0; r < rows; r++) {
      const w = (r + 0.5) * RD, top = y0 + (r + 1) * RH, [x, z] = P(0, w);
      parts.push({ geo: B(len, top - gMin + 1, RD), color: r % 2 ? 0x9a9fa6 : 0x8d939a, x, y: (top + gMin - 1) / 2, z, ry: yawX });
      parts.push({ geo: B(len - 0.4, 0.42, 0.12), color: opts.seat ?? [0xc8102e, 0xf4f4f4, 0x1b2a6b][r % 3], ...(([sx, sz]) => ({ x: sx, z: sz }))(P(0, w + 0.32)), y: top + 0.21, ry: yawX });
      addWalkable(x, z, yawX, len / 2, RD / 2, top);
      rowsOut.push({ w, top });
      for (let u = -len / 2 + 1; u < len / 2 - 1; u += 0.62) { if (rngC() < (opts.full ?? 0.55)) { const [px, pz] = P(u, w + 0.05); spots.push([px, top + 0.02, pz, yaw]); } }
    }
    // the aisles: a lighter strip every 24 m
    for (let u = -len / 2 + 12; u < len / 2 - 6; u += 24) for (let r = 0; r < rows; r++) { const [x, z] = P(u, (r + 0.5) * RD); parts.push({ geo: B(1.2, 0.04, RD), color: 0xd8d8d4, x, y: y0 + (r + 1) * RH + 0.02, z, ry: yawX }); }
    // back wall, side walls, roof
    const topY = y0 + rows * RH;
    { const [x, z] = P(0, depth + 0.2); parts.push({ geo: B(len + 0.6, topY + 3.2 - gMin, 0.4), color: 0x5a5f66, x, y: (topY + 3.2 + gMin) / 2, z, ry: yawX }); addBlocker(x, z, yawX, len / 2 + 0.3, 0.3, topY + 3.2); }
    for (const sd of [-1, 1]) addBlocker(...P(sd * (len / 2 + 0.25), depth / 2), Math.atan2(out[0], out[1]), 0.25, depth / 2, topY + 1);   // the ends: no walking off a row, no walking into the stand
    if (opts.roof !== false) {
      const rw = Math.min(depth * 0.75, 14), [rx, rz] = P(0, depth - rw / 2 + 0.6);
      parts.push({ geo: B(len + 4, 0.45, rw + 1.5), color: 0xeef0f2, x: rx, y: topY + 5.6, z: rz, ry: yawX });
      for (let u = -len / 2; u <= len / 2 + 0.1; u += len / Math.max(1, Math.round(len / 24))) { const [cx, cz] = P(u, depth + 0.1); parts.push({ geo: B(0.5, topY + 5.6 - gMin, 0.5), color: 0xbfc3c8, x: cx, y: (topY + 5.6 + gMin) / 2, z: cz, ry: yawX }); }
    }
    parts.push(...o.crowdParts(spots, rngC, true));
    group.add(Object.assign(new THREE.Mesh(mergeParts(parts), PART_MAT), { castShadow: true, receiveShadow: true, matrixAutoUpdate: true }));
    { const [x, z] = P(0, depth + 0.45); sign(group, Math.min(len - 4, name.length * 1.5 + 4), 2.0, name, '#c8102e', '#ffffff', x, topY + 4.0, z, yaw + Math.PI); }
    { const [x, z] = P(0, -0.05); sign(group, Math.min(len - 4, name.length * 0.9 + 3), 0.6, name, '#1b2a6b', '#ffffff', x, y0 + 0.25, z, yaw); }
    const st = { name, x0: f.x + out[0] * d0, z0: f.z + out[1] * d0, al, out, len, rows: rowsOut, yaw, frontY: y0 };
    stands.push(st);
    for (let k = 0; k <= 4; k++) for (const w of [0, depth]) footprints.push([...P(-len / 2 + len * k / 4, w), 1, name]);
    return st;
  }
  // the main grandstand on the pit straight (built in cota.js): its rows, so you can sit in it too
  if (o.mainStand) { const m = o.mainStand; stands.push({ name: 'MAIN GRANDSTAND', x0: m.x0, z0: m.z0, al: m.al, out: m.out, len: m.len, rows: m.rows, yaw: m.yaw, frontY: m.rows[0].top - 0.5 }); }

  // ---- the Observation Tower ----
  // 77 m: a concrete core with the lift, the deck at 70 m behind glass, a roof, and the veil: 17 red steel tubes from
  // the roof's edge sweeping down and out to the ground on the side facing the circuit.
  const tower = {};
  {
    const [cx, cz] = A(o.tower.a, o.tower.n), gy = o.trackY(o.tower.a) - 0.06, face = o.YAW + Math.PI / 2 + (o.tower.turn ?? 0);   // face: where the veil opens to (toward the track)
    const DECK = 70, R8 = 9.2, parts = [], glassParts = [];
    const ro = Math.PI / 8;                                             // the deck is an octagon
    parts.push({ geo: new THREE.CylinderGeometry(3.4, 4.2, DECK + 1, 32), color: 0xd9dbdc, x: cx, y: gy + (DECK + 1) / 2, z: cz });
    for (let k = 0; k < 4; k++) parts.push({ geo: B(0.5, DECK - 6, 0.12), color: 0x6c7a88, x: cx + Math.sin(face + k * Math.PI / 2) * 3.75, y: gy + DECK / 2, z: cz + Math.cos(face + k * Math.PI / 2) * 3.75, ry: face + k * Math.PI / 2 });
    parts.push({ geo: new THREE.CylinderGeometry(R8 + 0.6, 5.0, 3.0, 8), color: 0xbfc3c8, x: cx, y: gy + DECK - 1.6, z: cz, ry: ro });     // the deck's underside
    parts.push({ geo: new THREE.CylinderGeometry(R8 + 0.6, R8 + 0.6, 0.35, 8), color: 0x9a9da2, x: cx, y: gy + DECK - 0.17, z: cz, ry: ro });
    parts.push({ geo: new THREE.CylinderGeometry(R8 + 1.6, R8 + 0.8, 0.7, 8), color: 0x2b2d31, x: cx, y: gy + DECK + 4.6, z: cz, ry: ro });   // roof
    parts.push({ geo: new THREE.CylinderGeometry(3.4, 3.4, 4.3, 24), color: 0xd9dbdc, x: cx, y: gy + DECK + 2.2, z: cz });               // the lift shaft through the deck
    parts.push({ geo: new THREE.CylinderGeometry(0.25, 0.4, 7, 8), color: 0xdddddd, x: cx, y: gy + DECK + 8.4, z: cz });
    for (let k = 0; k < 8; k++) { const a = ro + k * Math.PI / 4, r = R8 + 0.35; parts.push({ geo: B(0.25, 4.3, 0.25), color: 0x2b2d31, x: cx + Math.sin(a + Math.PI / 8) * r * 1.0, y: gy + DECK + 2.2, z: cz + Math.cos(a + Math.PI / 8) * r * 1.0 }); }
    glassParts.push({ geo: new THREE.CylinderGeometry(R8 + 0.3, R8 + 0.3, 4.1, 8, 1, true), color: 0x9fc6e8, x: cx, y: gy + DECK + 2.1, z: cz, ry: ro });
    parts.push({ geo: new THREE.CylinderGeometry(R8 + 0.1, R8 + 0.1, 1.1, 8, 1, true), color: 0x3a3d42, x: cx, y: gy + DECK + 0.55, z: cz, ry: ro });   // the rail
    // the veil
    const veil = [];
    for (let k = 0; k < 17; k++) {
      const t = k / 16 - 0.5, aTop = face + t * 3.0, aBot = face + t * 2.3;
      const top = new THREE.Vector3(cx + Math.sin(aTop) * (R8 + 1.4), gy + DECK + 4.9, cz + Math.cos(aTop) * (R8 + 1.4));
      const rb = 26 + 8 * Math.cos(t * Math.PI);
      const bot = new THREE.Vector3(cx + Math.sin(aBot) * rb, gy, cz + Math.cos(aBot) * rb);
      const c1 = new THREE.Vector3(cx + Math.sin(aTop) * 21, gy + DECK + 3, cz + Math.cos(aTop) * 21);
      const c2 = new THREE.Vector3(cx + Math.sin(aBot) * rb * 0.62, gy + DECK * 0.18, cz + Math.cos(aBot) * rb * 0.62);
      const curve = new THREE.CubicBezierCurve3(top, c1, c2, bot);
      veil.push({ geo: new THREE.TubeGeometry(curve, 72, 0.42, 10, false), color: 0xc41230, x: 0, y: 0, z: 0 });
      parts.push({ geo: new THREE.CylinderGeometry(0.9, 1.1, 0.6, 12), color: 0x8a8d93, x: bot.x, y: gy + 0.3, z: bot.z });
      footprints.push([bot.x, bot.z, 1.2, 'tower veil']);
    }
    // the base: a round plaza, a glass lobby round the core
    parts.push({ geo: new THREE.CylinderGeometry(38, 38, 0.12, 48), color: 0xc9c4b8, x: cx, y: gy + 0.06, z: cz });
    parts.push({ geo: new THREE.CylinderGeometry(7.5, 7.5, 0.3, 32), color: 0x9a9da2, x: cx, y: gy + 0.15, z: cz });
    glassParts.push({ geo: new THREE.CylinderGeometry(7, 7, 4.2, 24, 1, true), color: 0x9fc6e8, x: cx, y: gy + 2.4, z: cz });
    parts.push({ geo: new THREE.CylinderGeometry(7.8, 7.8, 0.5, 32), color: 0x2b2d31, x: cx, y: gy + 4.7, z: cz });
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
    const vm = new THREE.Mesh(mergeParts(veil), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 })); vm.castShadow = true; vm.matrixAutoUpdate = false; group.add(vm);
    const gm = new THREE.Mesh(mergeParts(glassParts), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })); gm.matrixAutoUpdate = false; group.add(gm);
    for (const m2 of [m, vm, gm]) m2.traverse((q) => { q.userData.noCull = true; });       // seen from miles away
    { const [sx, sz] = [cx + Math.sin(face) * 7.9, cz + Math.cos(face) * 7.9]; sign(group, 9, 0.9, 'OBSERVATION TOWER', '#16181c', '#ffffff', sx, gy + 4.0, sz, face); }
    // the lobby is a room you walk into (door toward the plaza), the deck a floor you walk round, the rail what stops you
    addBlocker(cx, cz, 0, 3.6, 3.6, gy + DECK + 4.5);                     // the core (the lift is inside it)
    for (let k = 0; k < 8; k++) {
      const a = face + Math.PI / 8 + k * Math.PI / 4;
      if (k === 7 || k === 0) continue;                                    // the doorway into the lobby, facing the track
      addBlocker(cx + Math.sin(a) * 7.1, cz + Math.cos(a) * 7.1, a, 3.0, 0.25, gy + 4.5);
    }
    const deckY = gy + DECK + 0.02;
    // (the deck's octagon has its flat sides facing k * 45 degrees)
    for (let k = 0; k < 4; k++) addWalkable(cx, cz, k * Math.PI / 4, 3.4, 8.1, deckY);
    addWalkable(cx, cz, 0, 5.8, 5.8, deckY);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = 8.35; addBlocker(cx + Math.sin(a) * r, cz + Math.cos(a) * r, a, 3.6, 0.2, deckY + 1.25, deckY - 1); }
    const doorA = face, [bx, bz] = [cx + Math.sin(doorA) * 4.6, cz + Math.cos(doorA) * 4.6], [ux, uz] = [cx + Math.sin(doorA) * 4.6, cz + Math.cos(doorA) * 4.6];
    amenities.push({ x: bx, z: bz, y: gy, r: 3.5, label: '🛗 Press E — take the lift up the Observation Tower (70 m)', use: (ctx) => { ctx.moveTo(ux, deckY, uz); ctx.toast('🗼 70 metres up! The whole circuit is below you. The lift down is by the door in the middle.', 6000); } });
    amenities.push({ x: ux, z: uz, y: deckY, r: 3.2, label: '🛗 Press E — take the lift back down', use: (ctx) => { ctx.moveTo(bx + Math.sin(doorA) * 2.5, gy + 0.1, bz + Math.cos(doorA) * 2.5); } });
    Object.assign(tower, { x: cx, z: cz, y: gy, deckY, top: gy + DECK + 12, face });
    footprints.push([cx, cz, 9, 'tower']);
  }

  // ---- the seats: E in a grandstand sits you on the row nearest you, facing the track ----
  const seatMount = new THREE.Object3D(); group.add(seatMount);
  const seatRide = { name: 'grandstand seat', emoji: '🏟', mounts: [seatMount], seat: { x: 0, y: 0, z: 0 }, board: { x: 0, y: 0, z: 0 }, camDist: 7, eye: { x: 0, y: 1.45, z: 0.05 } };
  function seatFor(st, px, pz) {
    const dx = px - st.x0, dz = pz - st.z0, u = dx * st.al[0] + dz * st.al[1], w = dx * st.out[0] + dz * st.out[1];
    if (Math.abs(u) > st.len / 2 + 1 || w < -5 || w > st.rows[st.rows.length - 1].w + 2) return null;
    let r = 0, bd = 1e9; st.rows.forEach((row, k) => { const d = Math.abs(row.w - w); if (d < bd) { bd = d; r = k; } });
    const row = st.rows[r], uu = Math.max(-st.len / 2 + 0.8, Math.min(st.len / 2 - 0.8, u));
    return { x: st.x0 + st.al[0] * uu + st.out[0] * (row.w - 0.1), z: st.z0 + st.al[1] * uu + st.out[1] * (row.w - 0.1), y: row.top, r: r + 1 };
  }
  // the E prompts near (px, pz): the lifts, and a seat if you are in a grandstand
  function near(px, pz, py) {
    const list = [];
    for (const a of amenities) if (Math.abs(a.x - px) < 8 && Math.abs(a.z - pz) < 8) list.push(a);
    for (const st of stands) {
      const seat = seatFor(st, px, pz); if (!seat) continue;
      if (py != null && Math.abs(py - seat.y) > 3.5 && py > st.frontY - 2) continue;
      list.push({ x: px, z: pz, r: 1, label: `🏟 Press E — sit down in the ${st.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())} (row ${seat.r}) and watch`, use: (ctx) => {
        seatMount.position.set(seat.x, seat.y, seat.z); seatMount.rotation.set(0, st.yaw, 0); seatMount.updateMatrixWorld(true);
        seatRide.board = { x: seat.x, y: seat.y + 0.05, z: seat.z - 2 };
        seatRide.name = st.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) + ', row ' + seat.r;
        ctx.boardRide(seatRide);
      } });
      break;
    }
    return list;
  }

  return { ground, nearTrack, frame, footbridge, grandstand, fences, bridges, stands, tower, amenities, near, footprints, seatRide,
    // nothing may stand within the fence of any part of the track
    check() { const bad = []; for (const [x, z, r, what] of footprints) { const d = nearTrack(x, z) - r; if (d < 22) bad.push({ what, x: Math.round(x), z: Math.round(z), d: +d.toFixed(1) }); } return bad; } };
}
