// gfx/diag.js — track sanity checks, run from the console: TCNM.diag()
// Finds (1) places where the ground pokes up over the rails outside tunnels
// and (2) curves tighter than a train can sensibly take.
import * as THREE from 'three';
import { TrackTable } from '../track.js';
import { heightAt, carvingTracks } from '../world.js';
import { TUNNELS } from '../route.js';

function inTunnel(x, z) {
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
    return { L: +tb.L.toFixed(1), open, xs, ys, zs };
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
