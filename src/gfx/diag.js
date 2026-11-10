// gfx/diag.js — track sanity checks, run from the console: TCNM.diag()
// Finds (1) places where the ground pokes up over the rails outside tunnels
// and (2) curves tighter than a train can sensibly take.
import * as THREE from 'three';
import { TrackTable } from '../track.js';
import { heightAt, carvingTracks, boreAt } from '../world.js';
import { TUNNELS } from '../route.js';

function inTunnel(x, z) {
  if (boreAt(x, z)) return true;
  for (const t of TUNNELS) {
    const dx = t.x2 - t.x1, dz = t.z2 - t.z1;
    const L2 = dx * dx + dz * dz || 1;
    const k = Math.max(0, Math.min(1, ((x - t.x1) * dx + (z - t.z1) * dz) / L2));
    if (Math.hypot(x - (t.x1 + dx * k), z - (t.z1 + dz * k)) < t.r * 3 + 6) return true;
  }
  return false;
}

export function trackDiag({ minRadius = 28, lift = 0.35 } = {}) {
  const p = new THREE.Vector3(), t0 = new THREE.Vector3(), t1 = new THREE.Vector3();
  const out = [];
  // rails only (the tables the terrain is shaped around) — not roads or subways
  const rails = carvingTracks() || TrackTable.all;
  rails.forEach((tb, idx) => {
    let minR = 1e9, minAt = null, over = 0, worst = 0, worstAt = null, tight = 0;
    for (let s = 0; s < tb.L; s += 5) {
      tb.posAt(s, p); tb.tanAt(s, t0); tb.tanAt(s + 8, t1);
      const a0 = Math.atan2(t0.x, t0.z), a1 = Math.atan2(t1.x, t1.z);
      let d = Math.abs(a1 - a0); if (d > Math.PI) d = 2 * Math.PI - d;
      const R = d > 1e-4 ? 8 / d : 1e9;
      if (R < minR) { minR = R; minAt = [Math.round(p.x), Math.round(p.z)]; }
      if (R < minRadius) tight++;
      if (p.y < -3 || inTunnel(p.x, p.z)) continue;
      const lx = t0.z, lz = -t0.x;
      let h = -1e9;
      for (const off of [-9, -3, 0, 3, 9]) h = Math.max(h, heightAt(p.x + lx * off, p.z + lz * off));
      const up = h - p.y;
      if (up > lift) { over++; if (up > worst) { worst = up; worstAt = [Math.round(p.x), Math.round(p.y), Math.round(p.z)]; } }
    }
    if (minR < minRadius || over > 0) {
      out.push({ idx, name: tb.name || '', L: Math.round(tb.L), minR: +minR.toFixed(1), minAt, tight, over, worst: +worst.toFixed(1), worstAt });
    }
  });
  return out;
}

// everything a 2-D map needs: every track (sampled), solid buildings, platforms
export async function mapDump(step = 6) {
  const W = await import('../world.js');
  const p = new THREE.Vector3();
  const dump = (tb, open) => {
    const xs = [], ys = [], zs = [];
    for (let s = 0; s <= tb.L; s += step) { tb.posAt(open ? Math.min(s, tb.L - 0.01) : s, p); xs.push(+p.x.toFixed(1)); ys.push(+p.y.toFixed(1)); zs.push(+p.z.toFixed(1)); }
    return { name: tb.name || '', L: +tb.L.toFixed(1), open, xs, ys, zs, bores: (tb.tunnels || []).map((b) => [Math.round(b.s0), Math.round(b.s1)]) };
  };
  return {
    tables: TrackTable.all.map((t) => dump(t, false)),
    opens: TrackTable.allOpen.map((t) => dump(t, true)),
    blockers: W.BLOCKERS.map((b) => [+b.cx.toFixed(1), +b.cz.toFixed(1), +Math.atan2(b.sin, b.cos).toFixed(3), +b.halfW.toFixed(1), +b.halfL.toFixed(1), +(+b.topY).toFixed(1)]),
    walkables: W.WALKABLES.map((b) => [+b.cx.toFixed(1), +b.cz.toFixed(1), +Math.atan2(b.sin, b.cos).toFixed(3), +b.halfW.toFixed(1), +b.halfL.toFixed(1), +(+b.topY).toFixed(1)]),
  };
}

// tracks that run through solid buildings (blockers), outside tunnels
export async function blockerDiag(clear = 2.2) {
  const W = await import('../world.js');
  const p = new THREE.Vector3();
  const hits = [];
  const all = [...TrackTable.all.map((t) => [t, false]), ...TrackTable.allOpen.map((t) => [t, true])];
  all.forEach(([tb, open], idx) => {
    let run = null;
    for (let s = 0; s < tb.L - 0.02; s += 3) {
      tb.posAt(s, p);
      let hit = null;
      for (let i = 0; i < W.BLOCKERS.length; i++) {
        const b = W.BLOCKERS[i];
        const dx = p.x - b.cx, dz = p.z - b.cz;
        if (Math.abs(dx) > b.halfW + b.halfL + clear || Math.abs(dz) > b.halfW + b.halfL + clear) continue;
        const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
        if (Math.abs(lx) <= b.halfW + clear && Math.abs(lz) <= b.halfL + clear && b.topY > p.y + 0.4 && b.topY < p.y + 400) { hit = i; break; }
      }
      if (hit != null) {
        if (!run) { run = { idx, open, from: [Math.round(p.x), Math.round(p.y), Math.round(p.z)], n: 0, blocker: hit }; hits.push(run); }
        run.n++;
      } else run = null;
    }
  });
  return hits;
}


// ---- the overlap check ---------------------------------------------------------------------
// Tests every piece of railway against everything it could collide with:
//   ground    — land over the rails anywhere outside a tunnel
//   tracks    — two different tracks sharing the same space (not a switch, not a bridge)
//   buildings — solid buildings standing on the rails
// Run from the console: await TCNM.overlap()
export async function overlapDiag({ step = 3, groundLift = 0.6, gap = 3.2, headroom = 5.5 } = {}) {
  const W = await import('../world.js');
  const rails = carvingTracks() || [];
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  const report = { rails: rails.length, ground: [], tracks: [], buildings: [] };

  // --- every sample of every track, in one grid ---
  const CELL = 8;
  const grid = new Map();
  const S = [];                                  // flat records: ti, s, x, y, z, hx, hz, bore
  rails.forEach((tb, ti) => {
    const open = !!tb.open;
    for (let s = 0; s < tb.L - (open ? 0.05 : 0); s += step) {
      tb.posAt(s, p); tb.tanAt(s, t);
      const il = 1 / (Math.hypot(t.x, t.z) || 1);
      let bore = false;
      if (tb.tunnels) for (const b of tb.tunnels) if (s >= b.s0 && s <= b.s1) { bore = true; break; }
      const id = S.length;
      S.push({ ti, s, x: p.x, y: p.y, z: p.z, hx: t.x * il, hz: t.z * il, bore });
      const k = Math.floor(p.x / CELL) + ':' + Math.floor(p.z / CELL);
      let a = grid.get(k); if (!a) grid.set(k, a = []);
      a.push(id);
    }
  });

  // --- 1. ground over the rails ---
  {
    let run = null;
    const flush = () => { if (run) { report.ground.push(run); run = null; } };
    for (let i = 0; i < S.length; i++) {
      const q = S[i];
      if (i && S[i - 1].ti !== q.ti) flush();
      if (q.bore || q.y < -3 || inTunnel(q.x, q.z)) { flush(); continue; }
      const lx = q.hz, lz = -q.hx;
      let up = -1e9;
      for (const off of [-2.2, 0, 2.2]) up = Math.max(up, W.heightAt(q.x + lx * off, q.z + lz * off) - q.y);
      if (up > groundLift) {
        if (!run) run = { line: rails[q.ti].name || ('#' + q.ti), at: [Math.round(q.x), Math.round(q.y), Math.round(q.z)], metres: 0, worst: 0 };
        run.metres += step; if (up > run.worst) { run.worst = +up.toFixed(1); run.at = [Math.round(q.x), Math.round(q.y), Math.round(q.z)]; }
      } else flush();
    }
    flush();
  }

  // --- 2. two tracks in the same space ---
  {
    // pass 1: where do two tables run on the very same rails (shared stretch / switch)?
    const shared = new Map();                    // "ti|tj" → list of s on ti where they coincide
    const near = (q, fn) => {
      const gx = Math.floor(q.x / CELL), gz = Math.floor(q.z / CELL);
      for (let ax = gx - 1; ax <= gx + 1; ax++) for (let az = gz - 1; az <= gz + 1; az++) {
        const a = grid.get(ax + ':' + az); if (!a) continue;
        for (const id of a) { const o = S[id]; if (o.ti !== q.ti) fn(o); }
      }
    };
    // distance between the two TRACKS at this spot (not between two sample
    // points, which sit at different places along the rails): how far q is
    // from the line through o, for samples that are level with each other
    const sep = (q, o) => {
      const dx = q.x - o.x, dz = q.z - o.z;
      if (Math.abs(dx * o.hx + dz * o.hz) > step * 0.8) return Infinity;
      return Math.abs(dx * o.hz - dz * o.hx);
    };
    for (const q of S) near(q, (o) => {
      if (sep(q, o) < 0.6 && Math.abs(o.y - q.y) < 0.8 && Math.abs(q.hx * o.hx + q.hz * o.hz) > 0.985) {
        const k = q.ti + '|' + o.ti; let a = shared.get(k); if (!a) shared.set(k, a = []);
        a.push(q.s);
      }
    });
    const nearShared = (q, o, reach) => {
      const a = shared.get(q.ti + '|' + o.ti); if (!a) return false;
      const L = rails[q.ti].L, open = !!rails[q.ti].open;
      for (const s of a) { let d = Math.abs(s - q.s); if (!open) d = Math.min(d, L - d); if (d < reach) return true; }
      return false;
    };
    const hits = new Map();
    for (const q of S) near(q, (o) => {
      if (o.ti < q.ti) return;
      const dot = Math.abs(q.hx * o.hx + q.hz * o.hz);
      // nearly parallel: true side-by-side spacing; crossing: plain distance between the points
      const d = dot > 0.94 ? sep(q, o) : Math.hypot(o.x - q.x, o.z - q.z);
      const dy = Math.abs(o.y - q.y);
      if (d >= gap || dy >= headroom) return;
      if (d < 0.6 && dy < 0.8 && dot > 0.985) return;                    // the same rails
      if (nearShared(q, o, 140) || nearShared(o, q, 140)) return;        // a switch: the two are parting or meeting
      const k = q.ti + '|' + o.ti + '|' + Math.round(q.x / 60) + '|' + Math.round(q.z / 60);
      const cur = hits.get(k);
      if (!cur || d < cur.gap) hits.set(k, { a: rails[q.ti].name || ('#' + q.ti), b: rails[o.ti].name || ('#' + o.ti), at: [Math.round(q.x), Math.round(q.y), Math.round(q.z)], gap: +d.toFixed(1), heightApart: +dy.toFixed(1), angle: Math.round(Math.acos(Math.min(1, dot)) * 57.3) });
    });
    report.tracks = [...hits.values()];
  }

  // --- 3. buildings on the rails ---
  {
    const B = W.BLOCKERS;
    const bgrid = new Map();
    B.forEach((b, i) => {
      const r = Math.hypot(b.halfW, b.halfL) + 3;
      for (let gx = Math.floor((b.cx - r) / 32); gx <= Math.floor((b.cx + r) / 32); gx++) for (let gz = Math.floor((b.cz - r) / 32); gz <= Math.floor((b.cz + r) / 32); gz++) {
        const k = gx + ':' + gz; let a = bgrid.get(k); if (!a) bgrid.set(k, a = []); a.push(i);
      }
    });
    const seen = new Set();
    for (const q of S) {
      if (q.bore) continue;
      const a = bgrid.get(Math.floor(q.x / 32) + ':' + Math.floor(q.z / 32)); if (!a) continue;
      for (const i of a) {
        const b = B[i];
        const dx = q.x - b.cx, dz = q.z - b.cz;
        const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
        if (Math.abs(lx) <= b.halfW + 1.9 && Math.abs(lz) <= b.halfL + 1.9 && b.topY > q.y + 0.5 && b.topY < q.y + 400) {
          const k = q.ti + '|' + i;
          if (!seen.has(k)) { seen.add(k); report.buildings.push({ line: rails[q.ti].name || ('#' + q.ti), at: [Math.round(q.x), Math.round(q.y), Math.round(q.z)], building: [Math.round(b.cx), Math.round(b.cz)], size: [+(b.halfW * 2).toFixed(0), +(b.halfL * 2).toFixed(0)] }); }
        }
      }
    }
  }
  report.summary = { groundSpots: report.ground.length, groundMetres: report.ground.reduce((a, r) => a + r.metres, 0), trackClashes: report.tracks.length, buildingsOnRails: report.buildings.length };
  return report;
}
