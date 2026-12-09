// yards.js — the two special yards.
//
//   Austin Passenger Yard   seven tracks across the inside of the main line's loop
//                           south of Lady Bird Lake. Passenger trains rest and start here.
//   Houston Freight Yard    six long tracks beside the Houston Line where it runs north
//                           up the shore. Freight trains rest and start here.
//
// A yard is a fan of parallel tracks that leave one path (the "base") and come back
// to it. Every yard track is its own track table and covers the whole way through:
// lead-in on the home line, ladder, body, ladder, lead-out on the home line. So a
// train goes onto a yard track at the home line's switch and comes off it at the
// home line's join, exactly like a siding. Up to the ladder all of a yard's tables
// are the same rails, measured the same way — main.js relies on that to keep trains
// on different yard tracks from running into each other in the throat.
//
// This file lays the tracks out and builds what stands around them. Moving trains
// in and out is main.js's job.

import * as THREE from 'three';
import { OpenTrack, TrackTable } from './track.js';
import { wrap, clamp } from './util.js';
import { heightAt } from './world.js';
import { CityBatch } from './gfx/city.js';
import { ROADS } from './route.js';

export const YARD_SPACING = 5.2;       // metres between track centre lines
const CLEAR = 4.4;                     // two tracks this far apart: trains can stand side by side
const FOUL = 3.6;                      // closer than this and a train on one fouls the other
const STEP = 1.5;

const _p = new THREE.Vector3(), _t = new THREE.Vector3();
const ss = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const sAt = (table, s) => (table.open ? clamp(s, 0, table.L) : wrap(s, table.L));

function leftOf(table, s, lat, out) {
  table.posAt(sAt(table, s), out);
  table.tanAt(sAt(table, s), _t);
  const lx = _t.z, lz = -_t.x, ll = Math.hypot(lx, lz) || 1;
  out.x += (lx / ll) * lat;
  out.z += (lz / ll) * lat;
  return out;
}

// how long a smooth sideways shift of `off` metres must be to stay wider than `radius`
const rampFor = (off, radius) => Math.max(42, Math.sqrt(6 * Math.abs(off) * radius) * 1.06);

// base      the path the tracks fan out from
// s0 … s1   the part of it every yard table covers (s0 is before the switch, s1 after the join)
// sIn/sOut  the switch and the join, measured along base
// sA … sB   where the fan may spread (the straight part)
// offsets   metres to the left of base, one per track (0 = base itself)
function fan({ key, base, s0, s1, sIn, sOut, sA, sB, offsets, radius, flatY }) {
  const span = (a, b) => (base.open ? b - a : wrap(b - a, base.L));
  const total = span(s0, s1), dA = span(s0, sA), dB = span(s0, sB), dIn = span(s0, sIn), dOut = span(s0, sOut);
  const ramps = offsets.map((o) => (o ? rampFor(o, radius) : 0));
  const latAt = (i, d) => {
    const o = offsets[i];
    if (!o || d <= dA || d >= dB) return 0;
    const r = Math.min(ramps[i], (dB - dA) / 2 - 2);
    return o * Math.min(ss((d - dA) / r), ss((dB - d) / r));
  };
  const n = Math.ceil(total / STEP);
  const tracks = offsets.map((off, i) => {
    const x = [], y = [], z = [];
    for (let k = 0; k <= n; k++) {
      const d = Math.min(total, k * STEP);
      leftOf(base, s0 + d, latAt(i, d), _p);
      let py = _p.y;
      if (flatY != null && d > dA && d < dB) {            // level through the fan, on the base's grade at each end
        const w = Math.min(ss((d - dA) / 40), ss((dB - d) / 40));
        py += (flatY - py) * w;
      }
      x.push(_p.x); y.push(py); z.push(_p.z);
    }
    const table = new OpenTrack([[x[0], y[0], z[0]], [x[n], y[n], z[n]]], Math.max(1024, Math.ceil(total / 0.7)), false, { polyline: { x, y, z } });
    table.name = `yard-${key}-${i + 1}`;
    table.__yardFlat = true;
    return { i, off, table };
  });
  // positions along each table: the lead-in is the same rails for all of them, so the
  // distance from the start is shared up to the fan; after the fan the distance to the
  // END is what they share
  for (const t of tracks) {
    const L = t.table.L;
    t.sEntry = dIn;                                   // the home line's switch
    t.joinS = L - (total - dOut);                     // the home line's join
    t.fanIn = dA; t.fanOut = L - (total - dB);
  }
  // where a track is clear of its neighbours (its body) and where pairs of tracks part
  const sideGap = (i, j, d) => Math.abs(latAt(i, d) - latAt(j, d));
  const firstD = (f, lim) => { for (let d = dA; d <= dB; d += 1) if (f(d) >= lim) return d; return dB; };
  const lastD = (f, lim) => { for (let d = dB; d >= dA; d -= 1) if (f(d) >= lim) return d; return dA; };
  const idx = offsets.map((_, i) => i);
  for (const t of tracks) {
    const others = idx.filter((j) => j !== t.i);
    const nearest = (d) => Math.min(...others.map((j) => sideGap(t.i, j, d)));
    const dLo = firstD(nearest, CLEAR) + 5, dHi = lastD(nearest, CLEAR) - 5;
    const L = t.table.L;
    t.lo = dLo + (t.off ? 2 : 0);
    t.hi = L - (total - dHi) - (t.off ? 2 : 0);
    // partIn[j]:  how far from the START this track and track j run on shared rails
    // partOut[j]: how far from the END they are back on shared rails
    t.partIn = {}; t.partOut = {};
    for (const j of others) {
      t.partIn[j] = firstD((d) => sideGap(t.i, j, d), FOUL);
      t.partOut[j] = total - lastD((d) => sideGap(t.i, j, d), FOUL);
    }
    t.shareOut = Math.max(...others.map((j) => t.partOut[j]));   // within this of the end, another track may share the rails
    // what to draw: track 0 is drawn whole; the others only where they are their own rails
    t.drawFrom = t.off ? firstD((d) => Math.abs(latAt(t.i, d)), 0.25) - 2 : dIn;
    t.drawTo = t.off ? L - (total - lastD((d) => Math.abs(latAt(t.i, d)), 0.25)) + 2 : t.joinS;
    t.length = Math.max(0, t.hi - t.lo);
  }
  return { tracks, total, dA, dB };
}

function sharedRun(home, sEnd, len, pts) {
  const first = pts.length;
  for (let d = len; d >= 0; d -= 10) {
    home.posAt(sAt(home, sEnd - d), _p);
    pts.push([_p.x, _p.y, _p.z]);
  }
  return [first, pts.length - 1];
}

// --- Austin Passenger Yard ------------------------------------------------------------
// The main line makes a wide U south of the lake: down the west side, round through
// Gulf Junction, back up the east side. The yard is a chord across the inside of that
// U. Trains turn in off the southbound track, stand facing east, and leave north
// up the east side.
export function layoutAustinYard(home) {
  const sIn = home.closestS(1620, 858), sOut = home.closestS(2060, 858);
  const P = new THREE.Vector3(), T = new THREE.Vector3(), Q = new THREE.Vector3(), U = new THREE.Vector3();
  home.posAt(sIn, P); home.tanAt(sIn, T); home.posAt(sOut, Q); home.tanAt(sOut, U);
  const unit = (v) => { const l = Math.hypot(v.x, v.z) || 1; return [v.x / l, v.z / l]; };
  const [tx, tz] = unit(T), [ux, uz] = unit(U);
  const R = 64, flatY = (P.y + Q.y) / 2 - 0.25;
  const pts = [];
  const fixed = [sharedRun(home, sIn, 60, pts)];
  // quarter turn to the left off the main (left of travel = (tz, -tx))
  const lx = tz, lz = -tx, c1x = P.x + lx * R, c1z = P.z + lz * R;
  for (const deg of [22.5, 45, 67.5, 90]) {
    const a = deg * Math.PI / 180;
    pts.push([c1x - lx * R * Math.cos(a) + tx * R * Math.sin(a), P.y + (flatY - P.y) * (deg / 90), c1z - lz * R * Math.cos(a) + tz * R * Math.sin(a)]);
  }
  const A = pts[pts.length - 1];
  // …and a quarter turn to the left onto the main at the far end (worked back from the join)
  const mx = uz, mz = -ux, c2x = Q.x + mx * R, c2z = Q.z + mz * R;      // centre of that turn
  const back = [];
  for (const deg of [90, 67.5, 45, 22.5]) {
    const a = deg * Math.PI / 180;
    back.push([c2x - mx * R * Math.cos(a) - ux * R * Math.sin(a), Q.y + (flatY - Q.y) * (deg / 90), c2z - mz * R * Math.cos(a) - uz * R * Math.sin(a)]);
  }
  const B = back[0];
  for (const f of [0.25, 0.5, 0.75]) pts.push([A[0] + (B[0] - A[0]) * f, flatY, A[2] + (B[2] - A[2]) * f]);
  for (const q of back) pts.push(q);
  const tail0 = pts.length;
  for (let d = 0; d <= 90; d += 10) { home.posAt(sAt(home, sOut + d), _p); pts.push([_p.x, _p.y, _p.z]); }
  fixed.push([tail0, pts.length - 1]);
  const base = new OpenTrack(pts, 2048, false, { minRadius: 58, fixed });
  const bIn = base.closestS(P.x, P.z);
  const bOut = base.closestSAfter(base.L * 0.6, Q.x, Q.z);
  const sA = base.closestS(A[0], A[2]) + 6, sB = base.closestSAfter(base.L * 0.4, B[0], B[2]) - 6;
  const S = YARD_SPACING;
  const f = fan({ key: 'austin', base, s0: 0, s1: base.L, sIn: bIn, sOut: bOut, sA, sB, offsets: [0, S, -S, 2 * S, -2 * S, 3 * S, -3 * S], radius: 58, flatY });
  // the lead was only a ruler for laying the fan out; track 1 (offset 0) is the real thing
  const k = TrackTable.allOpen.indexOf(base);
  if (k >= 0) TrackTable.allOpen.splice(k, 1);
  return finish({
    key: 'austin-passenger', name: 'Austin Passenger Yard', label: 'Passenger yard (Austin)', kind: 'passenger',
    home, homeIn: sIn, homeOut: sOut, base, ...f, flatY,
  });
}

// --- Houston Freight Yard -------------------------------------------------------------
// Beside the Houston Line where it runs dead straight north up the shore, on the
// inland (west) side. Trains come in from Houston, stand facing north, and leave
// straight for the main line.
export function layoutHoustonYard(home) {
  const sIn = home.closestS(2652, 992), sOut = home.closestS(2642, 498);
  home.posAt(sIn, _p);
  const flatY = _p.y;
  const S = YARD_SPACING;
  const f = fan({
    key: 'houston', base: home, s0: sAt(home, sIn - 60), s1: sAt(home, sOut + 90), sIn, sOut,
    sA: sAt(home, sIn + 5), sB: sAt(home, sOut - 5), offsets: [S, 2 * S, 3 * S, 4 * S, 5 * S, 6 * S], radius: 58, flatY: null,
  });
  return finish({
    key: 'houston-freight', name: 'Houston Freight Yard', label: 'Freight yard (Houston)', kind: 'freight',
    home, homeIn: sIn, homeOut: sOut, base: home, ...f, flatY,
  });
}

function finish(y) {
  // the yard's own middle and outline, for signs, lights and the map
  const box = new THREE.Box3();
  for (const t of y.tracks) {
    for (let s = t.lo; s <= t.hi; s += 12) { t.table.posAt(s, _p); box.expandByPoint(_p); }
    t.table.__yardBody = { lo: t.lo, hi: t.hi };
    t.yard = y;
  }
  y.x = (box.min.x + box.max.x) / 2; y.z = (box.min.z + box.max.z) / 2;
  y.box = box;
  y.capacity = y.tracks.reduce((a, t) => a + t.length, 0);
  y.tables = y.tracks.map((t) => t.table);
  return y;
}

// --- what stands around the tracks ----------------------------------------------------
// Built with the same batch the cities use (gfx/city.js), so the whole yard is a
// handful of meshes, the office has real brick and windows, and the lamps and
// windows light up at night with everything else.
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const DISC = new THREE.CylinderGeometry(1, 1, 1, 16);

function signTexture(lines, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(14, 14, 996, 228);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 92px "Segoe UI", Arial, sans-serif';
  g.fillText(lines[0], 512, lines[1] ? 100 : 128);
  if (lines[1]) { g.font = '600 50px "Segoe UI", Arial, sans-serif'; g.fillText(lines[1], 512, 190); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A ribbon of ground beside (or under) a track, following it.
function ribbon(table, s0, s1, latA, latB, dy) {
  const pos = [], idx = [];
  let k = 0;
  for (let s = s0; ; s += 6) {
    const sc = Math.min(s, s1);
    leftOf(table, sc, latA, _p); pos.push(_p.x, _p.y + dy, _p.z);
    leftOf(table, sc, latB, _p); pos.push(_p.x, _p.y + dy, _p.z);
    if (k) { const b = (k - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    k++;
    if (sc >= s1) break;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildYardScenery(scene, yard) {
  const B = new CityBatch();
  const pass = yard.kind === 'passenger';
  const RAIL_DROP = 0.62;                                        // ground level below the railheads
  // everything is placed beside one reference track: "lat" metres to its left
  const sorted = yard.tracks.slice().sort((a, b) => a.off - b.off);
  const ref = yard.tracks.find((t) => t.off === 0) || sorted[0];
  const latLo = sorted[0].off - ref.off, latHi = sorted[sorted.length - 1].off - ref.off;
  const twoSided = sorted[0].off < 0;                            // tracks on both sides of the base (Austin)
  const at = (s, lat, out = _p) => leftOf(ref.table, clamp(s, 2, ref.table.L - 2), lat, out);
  const yawAt = (s) => { ref.table.tanAt(clamp(s, 2, ref.table.L - 2), _t); return Math.atan2(_t.x, _t.z); };
  const ground = (x, z) => heightAt(x, z);
  const cyl = (kind, r, h, x, y, z, color, o = {}) => B.geo(kind, CYL, x, y + h / 2, z, { color, sx: r, sy: h, sz: r, ...o });

  // gravel under every track; in the passenger yard, paved service walkways between pairs of tracks
  for (const t of yard.tracks) {
    B.geo('gravel', ribbon(t.table, t.drawFrom, t.drawTo, -YARD_SPACING / 2 - 0.3, YARD_SPACING / 2 + 0.3, -RAIL_DROP + 0.03), 0, 0, 0, { color: 0xa39c90 });
  }
  const walks = [];
  if (pass) {
    for (let i = 0; i + 1 < sorted.length; i += 2) {
      const t = sorted[i], a = t.lo + 6, b = t.hi - 6;
      if (b - a < 30) continue;
      B.geo('paving', ribbon(t.table, a, b, YARD_SPACING / 2 - 0.8, YARD_SPACING / 2 + 0.8, -RAIL_DROP + 0.2), 0, 0, 0);
      walks.push({ t, a, b });
    }
    // a low lamp and a water stand every so often along each walkway
    for (const w of walks) {
      for (let s = w.a + 8; s < w.b - 4; s += 24) {
        leftOf(w.t.table, s, YARD_SPACING / 2, _p);
        const y = _p.y - RAIL_DROP + 0.2;
        cyl('metal', 0.05, 3.2, _p.x, y, _p.z, 0x3b4047);
        B.box('glow', 0.34, 0.12, 0.34, _p.x, y + 3.25, _p.z, { color: 0xffffff });
        leftOf(w.t.table, s + 11, YARD_SPACING / 2, _p);
        B.box('matte', 0.3, 0.9, 0.3, _p.x, y + 0.45, _p.z, { color: 0x2e5fa8 });
      }
    }
  }

  // a switch stand where each track leaves the lead, at both ends
  for (const t of yard.tracks) {
    if (!t.off) continue;
    for (const s of [t.drawFrom + 4, t.drawTo - 4]) {
      leftOf(t.table, s, t.off > 0 ? 2.3 : -2.3, _p);
      const y = _p.y - RAIL_DROP + 0.05;
      B.box('matte', 0.5, 0.25, 0.5, _p.x, y + 0.12, _p.z, { color: 0x2b2b2e });
      cyl('metal', 0.035, 1.3, _p.x, y + 0.2, _p.z, 0x2b2b2e);
      B.geo('matte', DISC, _p.x, y + 1.45, _p.z, { color: 0xd8282a, sx: 0.22, sy: 0.04, sz: 0.22, rx: Math.PI / 2, yaw: yawAt(s) + Math.PI / 2 });
    }
  }

  // floodlight masts along the open edges
  const edges = twoSided ? [latLo - 4.8, latHi + 4.8] : [latHi + 4.8];
  let n = 0;
  for (let s = ref.lo - 34; s <= ref.hi + 34; s += 58) {
    for (const lat of edges) {
      at(s + (n++ % 2) * 14, lat);
      const x = _p.x, z = _p.z, y = ground(x, z), yaw = yawAt(s);
      B.box('matte', 1.1, 0.5, 1.1, x, y + 0.25, z, { color: 0x9a9a96, yaw });
      cyl('metal', 0.17, 18, x, y, z, 0x8d949c);
      B.box('metal', 3.0, 0.2, 0.5, x, y + 18.0, z, { color: 0x6d737a, yaw });
      for (const k of [-1.1, 0, 1.1]) {
        const hx = x + Math.cos(yaw) * k, hz = z - Math.sin(yaw) * k;
        B.box('metal', 0.7, 0.36, 0.56, hx, y + 17.7, hz, { color: 0x3b4047, yaw });
        B.box('glow', 0.56, 0.06, 0.44, hx, y + 17.49, hz, { color: 0xffffff, yaw });
      }
    }
  }

  // the yard office: two storeys of brick with a glassed lookout on top, a door with
  // a canopy and steps, and plant on the roof
  // (Dec 2026) not under a road bridge: the Houston yard's office stood beneath the Airport Boulevard's deck once the
  // boulevard became a four-lane highway, so it moves along the yard to the first place clear of every bridge
  const underBridge = (x, z) => ROADS.some((r) => (r.over || []).some((o) => {
    const [ux, uz] = o.dir || [1, 0], dx = x - o.x, dz = z - o.z, al = dx * ux + dz * uz, ac = -dx * uz + dz * ux;
    return Math.abs(ac) < (o.width || 17.6) / 2 + 12 && Math.abs(al) < o.half + Math.max(o.ramp, o.rampB ?? 0) * 0.5;
  }));
  const latOff = latHi + 14;
  let sOff = ref.lo + 36;
  for (const d of [36, 66, 96, 126, 156]) { at(ref.lo + d, latOff); if (!underBridge(_p.x, _p.z)) { sOff = ref.lo + d; break; } }
  at(sOff, latOff);
  const ox = _p.x, oz = _p.z, oy = ground(ox, oz), yaw = yawAt(sOff);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);                  // along the tracks
  const sx = Math.cos(yaw), sz = -Math.sin(yaw);                 // across them (+ = away from the tracks… or toward: see sign)
  const side = (latOff >= 0 ? -1 : 1);                           // which way the tracks are, across
  const trim = pass ? 0x2e4f7c : 0x8a3a24;
  B.facade(pass ? 'office' : 'brick', pass ? 1 : 2, 8, 7.2, 16, ox, oy, oz, { yaw, tint: pass ? 0xe9eef2 : 0xd9b8a0, roof: 0x4a4d52 });
  B.box('matte', 8.5, 0.35, 16.5, ox, oy + 7.2, oz, { yaw, color: trim });
  B.facade('glass', 0, 5.2, 3.0, 5.2, ox + fx * 4.6, oy + 7.35, oz + fz * 4.6, { yaw, tint: 0xbcd8ee, roof: null });
  B.box('matte', 6.0, 0.3, 6.0, ox + fx * 4.6, oy + 10.4, oz + fz * 4.6, { yaw, color: trim });
  B.box('metal', 1.8, 1.1, 1.3, ox - fx * 4.2, oy + 7.95, oz - fz * 4.2, { yaw, color: 0x9aa1a8 });
  cyl('metal', 0.05, 3.4, ox + fx * 6.6, oy + 10.5, oz + fz * 6.6, 0x6d737a);
  // door, canopy and steps on the track side
  const dx = ox + sx * side * 4.05, dz = oz + sz * side * 4.05;
  B.box('matte', 0.12, 2.3, 1.2, dx, oy + 1.35, dz, { yaw, color: 0x2a3340 });
  B.box('matte', 1.6, 0.14, 2.6, dx + sx * side * 0.7, oy + 2.75, dz + sz * side * 0.7, { yaw, color: trim });
  B.box('matte', 1.3, 0.2, 2.2, dx + sx * side * 0.6, oy + 0.1, dz + sz * side * 0.6, { yaw, color: 0xa8a8a2 });
  B.box('glow', 0.5, 0.08, 0.5, dx + sx * side * 0.7, oy + 2.66, dz + sz * side * 0.7, { yaw, color: 0xffffff });

  if (pass) {
    // a train wash over the middle track: two frames of brushes and a spray arch
    const wt = ref, ws = wt.lo + 18;
    for (const d of [0, 7]) {
      for (const lat of [-2.2, 2.2]) {
        leftOf(wt.table, ws + d, lat, _p);
        const y = _p.y - RAIL_DROP;
        B.box('metal', 0.5, 5.6, 0.5, _p.x, y + 2.8, _p.z, { color: 0x2e5fa8, yaw: yawAt(ws) });
        if (!d) cyl('matte', 0.42, 4.2, _p.x + (lat > 0 ? -0.5 : 0.5) * Math.cos(yawAt(ws)), y + 0.7, _p.z - (lat > 0 ? -0.5 : 0.5) * Math.sin(yawAt(ws)), 0x3f9ad8);
      }
      leftOf(wt.table, ws + d, 0, _p);
      B.box('metal', 5.0, 0.45, 0.5, _p.x, _p.y - RAIL_DROP + 5.8, _p.z, { color: 0x2e5fa8, yaw: yawAt(ws) });
    }
  } else {
    // containers stacked two rows deep along the inland edge, with door ends…
    const colors = [0x2d6dbb, 0xb5261e, 0xf07818, 0x3f7d3a, 0xc9cdd4, 0x1f5d46, 0x7a3b2e, 0xe4d6a8, 0x245a8a, 0x8a2f24];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const long = sorted.reduce((a, t) => (t.length > a.length ? t : a), sorted[0]);
    const rows = [latHi + 11, latHi + 14.1];
    const s0 = long.lo + 100, s1 = long.hi - 6;
    for (let s = s0; s < s1; s += 13.2) {
      if (rnd() < 0.2) continue;
      for (const lat of rows) {
        const stack = 1 + Math.floor(rnd() * 3);
        at(s, lat);
        const x = _p.x, z = _p.z, gy = ground(x, z), cyaw = yawAt(s);
        const ax = Math.sin(cyaw), az = Math.cos(cyaw);
        for (let h = 0; h < stack; h++) {
          const color = colors[Math.floor(rnd() * colors.length)], y = gy + 1.3 + h * 2.6;
          B.box('matte', 2.44, 2.6, 12.2, x, y, z, { color, yaw: cyaw });
          for (const e of [-1, 1]) {                           // darker door frame and two lock bars at each end
            B.box('matte', 2.3, 2.44, 0.06, x + ax * e * 6.1, y, z + az * e * 6.1, { color: 0x1c1f24, yaw: cyaw });
            B.box('matte', 2.16, 2.3, 0.08, x + ax * e * 6.12, y, z + az * e * 6.12, { color, yaw: cyaw });
            for (const k of [-0.45, 0.45]) B.box('metal', 0.05, 2.3, 0.1, x + ax * e * 6.17 + Math.cos(cyaw) * k, y, z + az * e * 6.17 - Math.sin(cyaw) * k, { color: 0xb8bcc4, yaw: cyaw });
          }
          // corrugated sides: slim ribs a shade darker than the paint
          const shade = ((((color >> 16) & 255) * 0.8) << 16) | ((((color >> 8) & 255) * 0.8) << 8) | ((color & 255) * 0.8);
          for (let r = -8; r <= 8; r++) {
            for (const e of [-1, 1]) B.box('matte', 0.04, 2.34, 0.2, x + Math.cos(cyaw) * e * 1.228 + ax * r * 0.7, y, z - Math.sin(cyaw) * e * 1.228 + az * r * 0.7, { color: shade, yaw: cyaw });
          }
        }
      }
    }
    // …and a gantry crane on wheels standing over them
    at(s0 + 60, (rows[0] + rows[1]) / 2);
    const cx = _p.x, cz = _p.z, cy = ground(cx, cz), cyaw = yawAt(s0 + 60);
    const ax = Math.sin(cyaw), az = Math.cos(cyaw), bx = Math.cos(cyaw), bz = -Math.sin(cyaw);
    const Y = 0xf2b211, span = 5.6, H = 15.5, len = 7;
    for (const e of [-1, 1]) {
      for (const f of [-1, 1]) {
        const lx = cx + bx * e * span + ax * f * len, lz = cz + bz * e * span + az * f * len;
        B.box('metal', 0.7, H, 0.7, lx, cy + H / 2 + 0.9, lz, { color: Y, yaw: cyaw });
        B.box('matte', 1.0, 0.9, 1.9, lx, cy + 0.55, lz, { color: 0x1c1f24, yaw: cyaw });       // wheel bogie
      }
      B.box('metal', 0.6, 0.6, len * 2 + 0.7, cx + bx * e * span, cy + 1.6, cz + bz * e * span, { color: Y, yaw: cyaw });
      B.box('metal', 0.6, 0.8, len * 2 + 0.7, cx + bx * e * span, cy + H + 0.9, cz + bz * e * span, { color: Y, yaw: cyaw });
    }
    for (const f of [-1, 1]) B.box('metal', span * 2 + 0.7, 1.1, 0.8, cx + ax * f * 2.2, cy + H + 1.7, cz + az * f * 2.2, { color: Y, yaw: cyaw });
    B.box('metal', 3.0, 1.4, 5.2, cx + bx * 1.2, cy + H + 2.7, cz + bz * 1.2, { color: 0xd9dde2, yaw: cyaw });          // trolley
    B.facade('glass', 0, 1.6, 1.7, 1.8, cx + bx * 1.2 + ax * 3.2, cy + H - 0.5, cz + bz * 1.2 + az * 3.2, { yaw: cyaw, roof: 0x3b4047 });   // driver's cab
    B.box('metal', 2.5, 0.35, 12.3, cx + bx * 1.2, cy + 9.2, cz + bz * 1.2, { color: 0xc8281e, yaw: cyaw });           // spreader
    for (const e of [-1, 1]) for (const f of [-1, 1]) cyl('metal', 0.03, H - 7.2, cx + bx * (1.2 + e * 1.0) + ax * f * 2.2, cy + 9.3, cz + bz * (1.2 + e * 1.0) + az * f * 2.2, 0x2b2b2e);
  }

  const group = B.build();
  group.name = yard.key;
  for (const m of group.children) m.userData.noCull = true;

  // the name board on two posts beside the office, readable from both sides
  at(sOff + 24, latOff);
  const bxp = _p.x, bzp = _p.z, byp = ground(bxp, bzp);
  // (two faces back to back, so the words are never mirror writing)
  const boardMat = new THREE.MeshBasicMaterial({
    map: signTexture([yard.name.toUpperCase(), pass ? 'passenger trains rest and start here' : 'freight trains rest and start here'], pass ? '#1d3f8f' : '#7a2e1c', '#ffffff'),
  });
  const boardGeo = new THREE.PlaneGeometry(13, 3.25);
  const board = new THREE.Group();
  for (const e of [1, -1]) {
    const face = new THREE.Mesh(boardGeo, boardMat);
    face.position.z = 0.08 * e;
    face.rotation.y = e > 0 ? 0 : Math.PI;
    face.userData.cullNear = 1400;
    board.add(face);
  }
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6d737a, roughness: 0.6, metalness: 0.5 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(13.3, 3.55, 0.12), postMat);
  board.add(slab);
  board.position.set(bxp, byp + 5.6, bzp);
  board.rotation.y = yaw + Math.PI / 2;                           // its faces look across the tracks
  const posts = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.8, 0.28), postMat);
  const post2 = posts.clone();
  posts.position.set(bxp + fx * 5.6, byp + 2.9, bzp + fz * 5.6);
  post2.position.set(bxp - fx * 5.6, byp + 2.9, bzp - fz * 5.6);
  group.add(board, posts, post2);
  scene.add(group);
  return { group };
}
